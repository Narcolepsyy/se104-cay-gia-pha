import { prisma } from '../db/prisma.js';
import { nextCode } from '../utils/codeGen.js';
import { AppError } from '../utils/errors.js';
import { solarIsoToLunar, solarDateForLunarInYear } from '../utils/lunar.js';
import { spouseRelationIds } from '../utils/relations.js';
import { normalizeBirthDateTime, parseComparableTimestamp } from './member.rules.js';
// Comparable timestamps encode wall time as UTC; interpret it in Vietnam (UTC+7).
export function isFutureVietnamWallTime(wallTime: number, now = Date.now()): boolean { return wallTime > now + 7 * 60 * 60 * 1000; }

export type DeathInput = { maThanhVien: string; ngayGioMat: string; maNguyenNhan: string; maDiaDiem: string; maNguoiChuTri: string; diaDiemCung: string };

export async function listDeaths(treeId: string) {
    const tree = await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
    if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' });
    return prisma.ketThuc.findMany({ where: { thanhVien: { maCayGiaPha: treeId } }, include: { suKien: true }, orderBy: { ngayGioMat: 'desc' } });
}
export async function listDeathCatalogs() { const [nguyenNhanMat, diaDiemMaiTang] = await Promise.all([prisma.nguyenNhanMat.findMany({ orderBy: { tenNguyenNhan: 'asc' } }), prisma.diaDiemMaiTang.findMany({ orderBy: { tenDiaDiem: 'asc' } })]); return { nguyenNhanMat, diaDiemMaiTang }; }

export async function createDeath(treeId: string, input: DeathInput) {
    return prisma.$transaction(async (tx) => {
        const tree = await tx.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
        if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' });
        const member = await tx.thanhVien.findFirst({ where: { maThanhVien: input.maThanhVien, maCayGiaPha: treeId } });
        if (!member) throw new AppError('Thành viên không thuộc cây gia phả.', 404, { code: 'MEMBER_NOT_FOUND' });
        const existing = await tx.ketThuc.findUnique({ where: { maThanhVien: member.maThanhVien } });
        if (existing || member.trangThai === 'Đã mất') throw new AppError('Thành viên đã có hồ sơ kết thúc.', 409, { code: 'DEATH_EXISTS' });
        const date = normalizeBirthDateTime(input.ngayGioMat);
        if (!date) throw new AppError('Ngày giờ mất không hợp lệ.', 400, { code: 'INVALID_DATE' });
        const deathTime = parseComparableTimestamp(date);
        const birthTime = parseComparableTimestamp(member.ngayGioSinh);
        if (deathTime === null || birthTime === null || deathTime < birthTime || isFutureVietnamWallTime(deathTime)) throw new AppError('Ngày giờ mất phải từ ngày sinh đến hiện tại.', 400, { code: 'INVALID_DATE' });
        const lunar = solarIsoToLunar(date);
        if (!lunar) throw new AppError('Không thể chuyển đổi ngày âm lịch.', 400, { code: 'INVALID_DATE' });
        const reason = await tx.nguyenNhanMat.findUnique({ where: { maNguyenNhan: input.maNguyenNhan } });
        const place = await tx.diaDiemMaiTang.findUnique({ where: { maDiaDiem: input.maDiaDiem } });
        const host = await tx.thanhVien.findFirst({ where: { maThanhVien: input.maNguoiChuTri, maCayGiaPha: treeId } });
        if (!reason || !place || !host) throw new AppError('Nguyên nhân, địa điểm hoặc người chủ trì không hợp lệ.', 400, { code: 'INVALID_REFERENCE' });
        if (host.maThanhVien === member.maThanhVien || host.trangThai !== 'Còn sống') {
            const otherLiving = await tx.thanhVien.count({ where: { maCayGiaPha: treeId, trangThai: 'Còn sống', maThanhVien: { not: member.maThanhVien } } });
            if (otherLiving > 0) throw new AppError('Người chủ trì lễ giỗ phải là thành viên còn sống khác người đã mất.', 400, { code: 'INVALID_HOST' });
        }
        const deathDay = date.slice(0, 10);
        const relations = await tx.loaiQuanHe.findMany();
        const spouses = await tx.thanhVien.findMany({ where: { maCayGiaPha: treeId, maLoaiQuanHe: { in: [...spouseRelationIds(relations)] }, OR: [{ maThanhVien: member.maThanhVien }, { maThanhVienCu: member.maThanhVien }] }, select: { ngayPhatSinh: true } });
        if (spouses.some((s) => s.ngayPhatSinh.slice(0, 10) > deathDay)) throw new AppError('Ngày mất không được trước ngày kết hôn đã ghi nhận.', 400, { code: 'INVALID_DATE' });
        const deaths = await tx.ketThuc.findMany({ select: { maKetThuc: true } });
        const events = await tx.suKien.findMany({ select: { maSuKien: true } });
        const deathId = nextCode('KT', deaths.map((d) => d.maKetThuc));
        const eventId = nextCode('SK', events.map((e) => e.maSuKien));
        const death = await tx.ketThuc.create({ data: { maKetThuc: deathId, maThanhVien: member.maThanhVien, ngayGioMat: date, maNguyenNhan: input.maNguyenNhan, maDiaDiem: input.maDiaDiem } });
        const updated = await tx.thanhVien.update({ where: { maThanhVien: member.maThanhVien }, data: { trangThai: 'Đã mất' } });
        const event = await tx.suKien.create({ data: { maSuKien: eventId, maCayGiaPha: treeId, maNhanVatChinh: member.maThanhVien, maNguoiChuTri: host.maThanhVien, maKetThuc: deathId, tenSuKien: 'Lễ giỗ ' + member.hoTen, loaiSuKien: 'Giỗ', ngayDienRa: solarDateForLunarInYear(lunar.day, lunar.month, new Date().getFullYear()), ngayAmLich: lunar.day, thangAmLich: lunar.month, diaDiem: input.diaDiemCung.trim() || 'Từ đường dòng họ', ghiChu: 'Tạo tự động từ hồ sơ kết thúc ' + deathId } });
        return { death, event, member: updated };
    });
}