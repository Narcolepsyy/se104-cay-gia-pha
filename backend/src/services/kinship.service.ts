import { prisma } from '../db/prisma.js';
import { AppError } from '../utils/errors.js';
import { analyzeKinship } from '../utils/kinship.js';

export async function resolveKinship(treeId: string, memberAId: string, memberBId: string) {
  const tree = await prisma.cayGiaPha.findUnique({ where: { maCayGiaPha: treeId } });
  if (!tree) {
    throw new AppError(`Không tìm thấy cây gia phả "${treeId}".`, 404);
  }

  if (memberAId === memberBId) {
    throw new AppError(
      'Vui lòng chọn hai thành viên khác nhau để phân tích quan hệ họ hàng và cách xưng hô.',
      400
    );
  }

  const [memberA, memberB] = await Promise.all([
    prisma.thanhVien.findUnique({ where: { maThanhVien: memberAId } }),
    prisma.thanhVien.findUnique({ where: { maThanhVien: memberBId } }),
  ]);

  if (!memberA || !memberB) {
    throw new AppError('Không tìm thấy thành viên cần tra cứu.', 404);
  }

  if (
    memberA.maCayGiaPha !== treeId ||
    memberB.maCayGiaPha !== treeId ||
    memberA.maCayGiaPha !== memberB.maCayGiaPha
  ) {
    throw new AppError(
      'Hai thành viên không thuộc cùng cây gia phả, không thể xác định quan hệ huyết thống.',
      400,
      {
        code: 'DIFFERENT_TREE',
        treeId,
        memberATreeId: memberA.maCayGiaPha,
        memberBTreeId: memberB.maCayGiaPha,
      }
    );
  }

  const [treeMembers, rules, relations] = await Promise.all([
    prisma.thanhVien.findMany({ where: { maCayGiaPha: treeId } }),
    prisma.quyTacXungHo.findMany({ orderBy: { maQuyTac: 'asc' } }),
    prisma.loaiQuanHe.findMany(),
  ]);

  const result = analyzeKinship(memberA, memberB, treeMembers, rules, relations);
  if (!result) {
    throw new AppError('Không thể phân tích quan hệ xưng hô cho cặp thành viên này.', 400);
  }

  return result;
}

export async function listKinshipRules() {
  return prisma.quyTacXungHo.findMany({ orderBy: { maQuyTac: 'asc' } });
}
