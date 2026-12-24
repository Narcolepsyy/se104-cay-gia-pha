import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { getVietnamTodayIso } from '../utils/codeGen.js';
import { AppError } from '../utils/errors.js';
import { normalizeBirthDateTime } from './member.rules.js';

export type AchievementInput = { maThanhVien: string; maLoaiThanhTich: string; ngayPhatSinh: string; noiDungThanhTich: string };
type Db = Prisma.TransactionClient;
const included = { loaiThanhTich: true } as const;
async function requireTree(db: Db, treeId: string) { const tree = await db.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } }); if (!tree) throw new AppError('Không tìm thấy cây gia phả.', 404, { code: 'TREE_NOT_FOUND' }); }
async function validateInput(db: Db, treeId: string, input: AchievementInput) {
    const member = await db.thanhVien.findFirst({ where: { maThanhVien: input.maThanhVien, maCayGiaPha: treeId } });
    if (!member) throw new AppError('Thành viên không thuộc cây gia phả.', 404, { code: 'MEMBER_NOT_FOUND' });
    const type = await db.loaiThanhTich.findUnique({ where: { maLoaiThanhTich: input.maLoaiThanhTich } });
    if (!type) throw new AppError('Loại thành tích không hợp lệ.', 400, { code: 'INVALID_TYPE' });
    const date = normalizeBirthDateTime(input.ngayPhatSinh);
    const birth = normalizeBirthDateTime(member.ngayGioSinh);
    if (!date || !birth || date.slice(0, 10) < birth.slice(0, 10)) throw new AppError('Ngày phát sinh phải từ ngày sinh của thành viên.', 400, { code: 'INVALID_DATE' });
    if (date.slice(0, 10) > getVietnamTodayIso()) throw new AppError('Ngày phát sinh thành tích không được ở tương lai.', 400, { code: 'INVALID_DATE' });
    return { ...input, ngayPhatSinh: date.slice(0, 10) };

}
export async function listAchievementTypes() { return prisma.loaiThanhTich.findMany({ orderBy: { tenLoaiThanhTich: 'asc' } }); }
export async function listAchievements(treeId: string) {
    await requireTree(prisma, treeId);
    return prisma.ghiNhanThanhTich.findMany({ where: { thanhVien: { maCayGiaPha: treeId } }, include: included, orderBy: { ngayPhatSinh: 'desc' } });

}
export async function createAchievement(treeId: string, input: AchievementInput) {
    return prisma.$transaction(async (tx) => {
        await requireTree(tx, treeId);
        const data = await validateInput(tx, treeId, input);
        return tx.ghiNhanThanhTich.create({ data: { maGhiNhan: `GN-${randomUUID()}`, ...data }, include: included });

    })
}
export async function updateAchievement(treeId: string, id: string, input: AchievementInput) {
    return prisma.$transaction(async (tx) => {
        await requireTree(tx, treeId);
        const existing = await tx.ghiNhanThanhTich.findFirst({ where: { maGhiNhan: id, thanhVien: { maCayGiaPha: treeId } } });
        if (!existing) throw new AppError('Không tìm thấy thành tích trong cây gia phả.', 404, { code: 'ACHIEVEMENT_NOT_FOUND' });
        const data = await validateInput(tx, treeId, input);
        return tx.ghiNhanThanhTich.update({ where: { maGhiNhan: id }, data, include: included });

    })
}
export async function deleteAchievement(treeId: string, id: string) {
    return prisma.$transaction(async (tx) => {
        await requireTree(tx, treeId);
        const existing = await tx.ghiNhanThanhTich.findFirst({ where: { maGhiNhan: id, thanhVien: { maCayGiaPha: treeId } } });
        if (!existing) throw new AppError('Không tìm thấy thành tích trong cây gia phả.', 404, { code: 'ACHIEVEMENT_NOT_FOUND' });
        return tx.ghiNhanThanhTich.delete({ where: { maGhiNhan: id } });

    })
}