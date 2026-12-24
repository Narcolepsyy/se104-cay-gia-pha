import { addMonths, ageOn, formatDateVn } from '../utils/dates.js';
import { AppError, fieldError } from '../utils/errors.js';
import { isChildRelation, isSpouseRelation } from '../utils/relations.js';

export { isChildRelation, isSpouseRelation };

export type GioiTinh = 'Nam' | 'Nữ';
export type TrangThaiThanhVien = 'Còn sống' | 'Đã mất';

export interface MemberRecord {
  maThanhVien: string;
  maCayGiaPha: string;
  maThanhVienCu: string | null;
  maLoaiQuanHe: string | null;
  maCha: string | null;
  maMe: string | null;
  ngayPhatSinh: string;
  hoTen: string;
  gioiTinh: string;
  ngayGioSinh: string;
  maQueQuan: string;
  maNgheNghiep: string;
  diaChi: string;
  doi: number;
  trangThai: string;
}

export interface LoaiQuanHeRecord {
  maLoaiQuanHe: string;
  tenLoaiQuanHe: string;
}

export interface MemberCatalogs {
  loaiQuanHe: LoaiQuanHeRecord[];
  queQuanIds: Set<string>;
  ngheNghiepIds: Set<string>;
  tuoiLamChaMeToiThieu: number;
  tuoiKetHonToiThieu: number;
  /** Ngày giờ mất của các thành viên đã có hồ sơ kết thúc. */
  ngayMat: Map<string, string>;
}

export interface CreateMemberPayload {
  hoTen: string;
  gioiTinh: GioiTinh;
  ngayGioSinh: string;
  ngayPhatSinh: string;
  maQueQuan: string;
  maNgheNghiep: string;
  diaChi?: string;
  maThanhVienCu?: string | null;
  maLoaiQuanHe?: string | null;
  maChaMeConLai?: string | null;
  maCha?: string | null;
  maMe?: string | null;
}

export interface UpdateMemberPayload {
  hoTen?: string;
  gioiTinh?: GioiTinh;
  ngayGioSinh?: string;
  ngayPhatSinh?: string;
  maQueQuan?: string;
  maNgheNghiep?: string;
  diaChi?: string;
  maThanhVienCu?: string | null;
  maLoaiQuanHe?: string | null;
  maChaMeConLai?: string | null;
  maCha?: string | null;
  maMe?: string | null;
}

export interface ResolvedMemberWrite {
  maCayGiaPha: string;
  maThanhVienCu: string | null;
  maLoaiQuanHe: string | null;
  maCha: string | null;
  maMe: string | null;
  ngayPhatSinh: string;
  hoTen: string;
  gioiTinh: GioiTinh;
  ngayGioSinh: string;
  maQueQuan: string;
  maNgheNghiep: string;
  diaChi: string;
  doi: number;
}

export interface MemberReferenceCounts {
  thanhVienLienKet: number;
  con: number;
  suKien: number;
  phieuThu: number;
  phieuChi: number;
}

const DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATETIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validates and normalizes `YYYY-MM-DD`. Returns null when invalid.
 */
export function normalizeDateOnly(value: string): string | null {
  const trimmed = value.trim();
  const match = DATE_ONLY_REGEX.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!isValidCalendarDate(year, month, day)) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

/**
 * Validates and normalizes `YYYY-MM-DDTHH:mm` (accepts optional `:ss` or date-only defaulting to `00:00`).
 * Returns null when invalid.
 */
export function normalizeBirthDateTime(value: string): string | null {
  const trimmed = value.trim();
  const dateOnly = DATE_ONLY_REGEX.exec(trimmed);
  if (dateOnly) {
    const normalized = normalizeDateOnly(trimmed);
    return normalized ? `${normalized}T00:00` : null;
  }
  const match = DATETIME_REGEX.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] !== undefined ? Number(match[6]) : 0;
  if (!isValidCalendarDate(year, month, day)) return null;
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59 || second < 0 || second > 59) {
    return null;
  }
  return `${match[1]}-${match[2]}-${match[3]}T${match[4]}:${match[5]}`;
}

/**
 * Converts a normalized `YYYY-MM-DDTHH:mm` string into a deterministic UTC epoch timestamp
 * so date-order comparisons are independent of server timezone.
 */
export function parseComparableTimestamp(dateTimeStr: string): number | null {
  const normalized = normalizeBirthDateTime(dateTimeStr);
  if (!normalized) return null;
  const match = DATETIME_REGEX.exec(normalized);
  if (!match) return null;
  return Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    0,
    0
  );
}

function getLocalTodayIso(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalNowMinuteIso(now: Date): string {
  const datePart = getLocalTodayIso(now);
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${datePart}T${hh}:${mm}`;
}

export function findRecordedSpouses(
  member: MemberRecord,
  membersInTree: MemberRecord[],
  relations: LoaiQuanHeRecord[]
): MemberRecord[] {
  const spouseRelIds = new Set(
    relations.filter((r) => isSpouseRelation(r)).map((r) => r.maLoaiQuanHe)
  );
  return membersInTree.filter((m) => {
    if (m.maThanhVien === member.maThanhVien) return false;
    const mIsSpouseOfMember =
      m.maThanhVienCu === member.maThanhVien &&
      m.maLoaiQuanHe !== null &&
      spouseRelIds.has(m.maLoaiQuanHe);
    const memberIsSpouseOfM =
      member.maThanhVienCu === m.maThanhVien &&
      member.maLoaiQuanHe !== null &&
      spouseRelIds.has(member.maLoaiQuanHe);
    return mIsSpouseOfMember || memberIsSpouseOfM;
  });
}

function assertCatalogValues(
  maQueQuan: string,
  maNgheNghiep: string,
  catalogs: MemberCatalogs
): void {
  const fieldErrors: Record<string, string[]> = {};
  if (!catalogs.queQuanIds.has(maQueQuan)) {
    fieldErrors.maQueQuan = [`Mã quê quán "${maQueQuan}" không tồn tại trong danh mục.`];
  }
  if (!catalogs.ngheNghiepIds.has(maNgheNghiep)) {
    fieldErrors.maNgheNghiep = [`Mã nghề nghiệp "${maNgheNghiep}" không tồn tại trong danh mục.`];
  }
  if (Object.keys(fieldErrors).length > 0) {
    const details = Object.values(fieldErrors).flat();
    throw new AppError(details[0], 400, { code: 'INVALID_CATALOG', fieldErrors, details });
  }
}

function assertValidDates(
  rawBirth: string,
  rawEventDate: string,
  now: Date
): { ngayGioSinh: string; ngayPhatSinh: string; dobDay: string } {
  const fieldErrors: Record<string, string[]> = {};
  const ngayGioSinh = normalizeBirthDateTime(rawBirth);
  const ngayPhatSinh = normalizeDateOnly(rawEventDate);
  const nowMinuteIso = getLocalNowMinuteIso(now);
  const todayIso = getLocalTodayIso(now);

  if (!ngayGioSinh) {
    fieldErrors.ngayGioSinh = [
      'Ngày giờ sinh không hợp lệ. Nhập theo dạng ngày/tháng/năm giờ:phút, là ngày có thật trên lịch.',
    ];
  } else if (ngayGioSinh > nowMinuteIso) {
    fieldErrors.ngayGioSinh = ['Ngày giờ sinh không được lớn hơn thời điểm hiện tại.'];
  }

  if (!ngayPhatSinh) {
    fieldErrors.ngayPhatSinh = [
      'Ngày phát sinh không hợp lệ. Nhập theo dạng ngày/tháng/năm, là ngày có thật trên lịch.',
    ];
  } else if (ngayPhatSinh > todayIso) {
    fieldErrors.ngayPhatSinh = ['Ngày phát sinh quan hệ không được lớn hơn ngày hiện tại.'];
  }

  if (Object.keys(fieldErrors).length > 0 || !ngayGioSinh || !ngayPhatSinh) {
    const details = Object.values(fieldErrors).flat();
    throw new AppError(details[0], 400, { code: 'INVALID_DATE', fieldErrors, details });
  }

  return { ngayGioSinh, ngayPhatSinh, dobDay: ngayGioSinh.slice(0, 10) };
}

function assertNoAncestorCycle(
  selfId: string,
  candidateAnchorId: string,
  membersInTree: MemberRecord[]
): void {
  const byId = new Map(membersInTree.map((m) => [m.maThanhVien, m]));
  const visited = new Set<string>([selfId]);
  let current: string | null = candidateAnchorId;

  while (current) {
    if (visited.has(current)) {
      throw new AppError(
        `Liên kết thành viên cũ (${candidateAnchorId}) tạo thành vòng lặp quan hệ không hợp lệ.`,
        400,
        {
          code: 'RELATION_CYCLE',
          fieldErrors: {
            maThanhVienCu: ['Không thể liên kết vòng lặp với chính mình hoặc hậu duệ trực tiếp.'],
          },
        }
      );
    }
    visited.add(current);
    current = byId.get(current)?.maThanhVienCu ?? null;
  }
}

export const POSTHUMOUS_BIRTH_MONTHS = 10;

/** QĐ1 "theo quy luật tự nhiên": trả về lý do người này không thể là cha/mẹ của đứa trẻ, hoặc null. */
function parentBirthConflict(
  parent: Pick<MemberRecord, 'maThanhVien' | 'hoTen' | 'gioiTinh' | 'ngayGioSinh'>,
  childBirth: string,
  catalogs: MemberCatalogs
): string | null {
  const birthDay = childBirth.slice(0, 10);
  const parentBirth = formatDateVn(parent.ngayGioSinh.slice(0, 10));
  if (childBirth <= parent.ngayGioSinh) {
    return `Ngày sinh của con phải sau ngày sinh của ${parent.hoTen} (${parentBirth}).`;
  }
  const age = ageOn(parent.ngayGioSinh, birthDay);
  if (age < catalogs.tuoiLamChaMeToiThieu) {
    return `${parent.hoTen} (sinh ${parentBirth}) mới ${age} tuổi vào ngày sinh của con; quy định tối thiểu ${catalogs.tuoiLamChaMeToiThieu} tuổi.`;
  }
  const deathDay = catalogs.ngayMat.get(parent.maThanhVien)?.slice(0, 10);
  if (!deathDay) return null;
  if (parent.gioiTinh === 'Nữ' && birthDay > deathDay) {
    return `Con không thể sinh sau ngày mẹ ${parent.hoTen} mất (${formatDateVn(deathDay)}).`;
  }
  if (parent.gioiTinh === 'Nam' && birthDay > addMonths(deathDay, POSTHUMOUS_BIRTH_MONTHS)) {
    return `Con không thể sinh quá ${POSTHUMOUS_BIRTH_MONTHS} tháng sau ngày cha ${parent.hoTen} mất (${formatDateVn(deathDay)}).`;
  }
  return null;
}

/** Lý do hai người không thể kết hôn vào ngày này, hoặc null. */
function marriageConflict(
  people: Pick<MemberRecord, 'maThanhVien' | 'hoTen' | 'ngayGioSinh'>[],
  marriageDay: string,
  catalogs: MemberCatalogs
): string | null {
  for (const person of people) {
    const birthDay = person.ngayGioSinh.slice(0, 10);
    if (marriageDay < birthDay) {
      return `Ngày kết hôn không được trước ngày sinh của ${person.hoTen} (${formatDateVn(birthDay)}).`;
    }
    const age = ageOn(birthDay, marriageDay);
    if (age < catalogs.tuoiKetHonToiThieu) {
      return `${person.hoTen} mới ${age} tuổi vào ngày kết hôn; quy định tối thiểu ${catalogs.tuoiKetHonToiThieu} tuổi.`;
    }
    const deathDay = catalogs.ngayMat.get(person.maThanhVien)?.slice(0, 10);
    if (deathDay && marriageDay > deathDay) {
      return `Ngày kết hôn không được sau ngày ${person.hoTen} mất (${formatDateVn(deathDay)}).`;
    }
  }
  return null;
}

function resolveChildParents(params: {
  oldMember: MemberRecord;
  membersInTree: MemberRecord[];
  catalogs: MemberCatalogs;
  ngayGioSinh: string;
  selfId?: string;
  maChaMeConLai?: string | null;
  maCha?: string | null;
  maMe?: string | null;
  /** Cha/mẹ còn lại đã lưu từ trước: vẫn giữ được khi chỉ sửa thông tin khác. */
  recordedOtherParentId?: string | null;
  /** Hồ sơ đang lưu: cha/mẹ và ngày sinh không đổi thì không xét lại theo quy định mới. */
  existing?: MemberRecord;
}): { maCha: string | null; maMe: string | null } {
  const { oldMember, membersInTree, catalogs, ngayGioSinh, selfId, existing } = params;
  const relations = catalogs.loaiQuanHe;
  const byId = new Map(membersInTree.map((m) => [m.maThanhVien, m]));

  const assertCanBeParent = (parent: MemberRecord) => {
    const unchanged =
      existing?.ngayGioSinh === ngayGioSinh &&
      (existing.maCha === parent.maThanhVien || existing.maMe === parent.maThanhVien);
    const conflict = unchanged ? null : parentBirthConflict(parent, ngayGioSinh, catalogs);
    if (conflict) throw fieldError('ngayGioSinh', conflict, 'INVALID_BIRTH_ORDER');
  };

  const assertParentInTree = (parentId: string, fieldName: string, expectedSex?: GioiTinh): MemberRecord => {
    if (selfId && parentId === selfId) {
      throw new AppError('Thành viên không thể tự làm cha/mẹ của chính mình.', 400, {
        code: 'SELF_PARENT',
        fieldErrors: { [fieldName]: ['Không thể tự liên kết với chính mình.'] },
      });
    }
    const parent = byId.get(parentId);
    if (!parent) {
      throw new AppError(`Không tìm thấy cha/mẹ "${parentId}" trong cùng cây gia phả.`, 400, {
        code: 'INVALID_PARENT',
        fieldErrors: { [fieldName]: [`Thành viên "${parentId}" không thuộc cây gia phả đang chọn.`] },
      });
    }
    if (expectedSex && parent.gioiTinh !== expectedSex) {
      throw new AppError(
        `Thông tin giới tính không khớp: ${parent.hoTen} (${parent.maThanhVien}) có giới tính "${parent.gioiTinh}", không thể gán làm ${expectedSex === 'Nam' ? 'Cha' : 'Mẹ'}.`,
        400,
        {
          code: 'PARENT_SEX_MISMATCH',
          fieldErrors: {
            [fieldName]: [`${parent.hoTen} phải có giới tính ${expectedSex}.`],
          },
        }
      );
    }
    assertCanBeParent(parent);
    return parent;
  };

  assertCanBeParent(oldMember);

  let maCha: string | null = oldMember.gioiTinh === 'Nam' ? oldMember.maThanhVien : null;
  let maMe: string | null = oldMember.gioiTinh === 'Nữ' ? oldMember.maThanhVien : null;

  // Validate explicit maCha / maMe consistency with oldMember when provided
  if (params.maCha !== undefined && params.maCha !== null) {
    const father = assertParentInTree(params.maCha, 'maCha', 'Nam');
    if (oldMember.gioiTinh === 'Nam' && father.maThanhVien !== oldMember.maThanhVien) {
      throw new AppError(
        `${father.hoTen} không thể là cha vì thành viên cũ ${oldMember.hoTen} là Nam.`,
        400,
        {
          code: 'PARENT_ANCHOR_MISMATCH',
          fieldErrors: {
            maCha: [`Thành viên cũ là Nam nên cha phải là ${oldMember.hoTen}.`],
          },
        }
      );
    }
    maCha = father.maThanhVien;
  }

  if (params.maMe !== undefined && params.maMe !== null) {
    const mother = assertParentInTree(params.maMe, 'maMe', 'Nữ');
    if (oldMember.gioiTinh === 'Nữ' && mother.maThanhVien !== oldMember.maThanhVien) {
      throw new AppError(
        `${mother.hoTen} không thể là mẹ vì thành viên cũ ${oldMember.hoTen} là Nữ.`,
        400,
        {
          code: 'PARENT_ANCHOR_MISMATCH',
          fieldErrors: {
            maMe: [`Thành viên cũ là Nữ nên mẹ phải là ${oldMember.hoTen}.`],
          },
        }
      );
    }
    maMe = mother.maThanhVien;
  }

  // Handle maChaMeConLai if supplied
  if (params.maChaMeConLai !== undefined) {
    if (params.maChaMeConLai === null || params.maChaMeConLai === '') {
      // Explicit opt-out: leave the opposite parent unset unless explicitly provided via maCha/maMe
    } else {
      if (params.maChaMeConLai === oldMember.maThanhVien) {
        throw new AppError('Cha/Mẹ còn lại phải khác với thành viên cũ đã chọn.', 400, {
          code: 'DUPLICATE_PARENT',
          fieldErrors: { maChaMeConLai: ['Vui lòng chọn một thành viên khác làm cha/mẹ còn lại.'] },
        });
      }
      const expectedOtherSex: GioiTinh = oldMember.gioiTinh === 'Nam' ? 'Nữ' : 'Nam';
      const otherParent = assertParentInTree(
        params.maChaMeConLai,
        'maChaMeConLai',
        expectedOtherSex
      );
      if (oldMember.gioiTinh === 'Nam') {
        if (params.maMe !== undefined && params.maMe !== null && params.maMe !== otherParent.maThanhVien) {
          throw new AppError('Mẹ và cha/mẹ còn lại đã chọn không khớp nhau.', 400, {
            code: 'CONFLICTING_PARENT',
            fieldErrors: { maMe: ['Không khớp với cha/mẹ còn lại đã chọn.'] },
          });
        }
        maMe = otherParent.maThanhVien;
      } else {
        if (params.maCha !== undefined && params.maCha !== null && params.maCha !== otherParent.maThanhVien) {
          throw new AppError('Cha và cha/mẹ còn lại đã chọn không khớp nhau.', 400, {
            code: 'CONFLICTING_PARENT',
            fieldErrors: { maCha: ['Không khớp với cha/mẹ còn lại đã chọn.'] },
          });
        }
        maCha = otherParent.maThanhVien;
      }
    }
  } else {
    // Auto-infer opposite parent from recorded spouse when omitted (undefined)
    const needsMother = oldMember.gioiTinh === 'Nam' && maMe === null && params.maMe !== null;
    const needsFather = oldMember.gioiTinh === 'Nữ' && maCha === null && params.maCha !== null;
    if (needsMother || needsFather) {
      const expectedSex: GioiTinh = needsMother ? 'Nữ' : 'Nam';
      const eligibleSpouses = findRecordedSpouses(oldMember, membersInTree, relations).filter(
        (sp) => sp.gioiTinh === expectedSex && sp.maThanhVien !== selfId
      );
      if (eligibleSpouses.length === 1) {
        const inferred = eligibleSpouses[0];
        assertCanBeParent(inferred);
        if (needsMother) maMe = inferred.maThanhVien;
        if (needsFather) maCha = inferred.maThanhVien;
      }
    }
  }

  const otherParentId = oldMember.gioiTinh === 'Nam' ? maMe : maCha;
  if (
    otherParentId &&
    otherParentId !== params.recordedOtherParentId &&
    !findRecordedSpouses(oldMember, membersInTree, relations).some(
      (spouse) => spouse.maThanhVien === otherParentId
    )
  ) {
    const field = oldMember.gioiTinh === 'Nam' ? 'maMe' : 'maCha';
    const name = byId.get(otherParentId)?.hoTen ?? otherParentId;
    throw new AppError(
      `${name} chưa được ghi nhận là vợ/chồng của ${oldMember.hoTen}, không thể chọn làm cha/mẹ còn lại.`,
      400,
      {
        code: 'PARENT_NOT_SPOUSE',
        fieldErrors: {
          maChaMeConLai: ['Cha/Mẹ còn lại phải là vợ/chồng của thành viên cũ.'],
          [field]: ['Phải là vợ/chồng của thành viên cũ.'],
        },
      }
    );
  }

  return { maCha, maMe };
}

export function resolveAndValidateMemberCreation(params: {
  treeId: string;
  input: CreateMemberPayload;
  membersInTree: MemberRecord[];
  catalogs: MemberCatalogs;
  now?: Date;
}): ResolvedMemberWrite {
  const { treeId, input, membersInTree, catalogs } = params;
  const now = params.now ?? new Date();

  const hoTen = input.hoTen.trim();
  if (!hoTen) {
    throw new AppError('Vui lòng nhập Họ và tên thành viên.', 400, {
      code: 'REQUIRED_FIELD',
      fieldErrors: { hoTen: ['Họ và tên không được để trống.'] },
    });
  }

  assertCatalogValues(input.maQueQuan, input.maNgheNghiep, catalogs);
  const { ngayGioSinh, ngayPhatSinh, dobDay } = assertValidDates(
    input.ngayGioSinh,
    input.ngayPhatSinh,
    now
  );

  // Empty tree -> Thủy tổ (Founder), QĐ1: doi = 1, no anchor/relation/parents
  if (membersInTree.length === 0) {
    if (input.maThanhVienCu) {
      throw new AppError(
        'Cây gia phả chưa có thành viên nào. Thành viên đầu tiên phải là Thủy tổ (Đời 1) và không có thành viên cũ.',
        400,
        {
          code: 'FOUNDER_INVALID_ANCHOR',
          fieldErrors: {
            maThanhVienCu: ['Thành viên đầu tiên (Thủy tổ) không được chọn thành viên cũ.'],
          },
        }
      );
    }
    return {
      maCayGiaPha: treeId,
      maThanhVienCu: null,
      maLoaiQuanHe: null,
      maCha: null,
      maMe: null,
      ngayPhatSinh,
      hoTen,
      gioiTinh: input.gioiTinh,
      ngayGioSinh,
      maQueQuan: input.maQueQuan,
      maNgheNghiep: input.maNgheNghiep,
      diaChi: (input.diaChi ?? '').trim(),
      doi: 1,
    };
  }

  // Non-founder: require maThanhVienCu and maLoaiQuanHe
  const maThanhVienCu = input.maThanhVienCu?.trim() || null;
  const maLoaiQuanHe = input.maLoaiQuanHe?.trim() || null;
  if (!maThanhVienCu || !maLoaiQuanHe) {
    const fieldErrors: Record<string, string[]> = {};
    if (!maThanhVienCu) {
      fieldErrors.maThanhVienCu = ['Vui lòng chọn thành viên cũ để liên kết.'];
    }
    if (!maLoaiQuanHe) {
      fieldErrors.maLoaiQuanHe = ['Vui lòng chọn loại quan hệ.'];
    }
    throw new AppError(
      'Cây gia phả đã có Thủy tổ. Vui lòng chọn Thành viên cũ và Loại quan hệ.',
      400,
      { code: 'REQUIRED_RELATION', fieldErrors }
    );
  }

  const oldMember = membersInTree.find((m) => m.maThanhVien === maThanhVienCu);
  if (!oldMember) {
    throw new AppError('Thành viên cũ phải thuộc cùng cây gia phả đang chọn.', 400, {
      code: 'INVALID_ANCHOR',
      fieldErrors: {
        maThanhVienCu: [`Thành viên "${maThanhVienCu}" không tồn tại trong cây ${treeId}.`],
      },
    });
  }

  const relObj = catalogs.loaiQuanHe.find((r) => r.maLoaiQuanHe === maLoaiQuanHe);
  if (!relObj) {
    throw new AppError(`Loại quan hệ "${maLoaiQuanHe}" không tồn tại trong danh mục.`, 400, {
      code: 'INVALID_CATALOG',
      fieldErrors: {
        maLoaiQuanHe: [`Mã loại quan hệ "${maLoaiQuanHe}" không hợp lệ.`],
      },
    });
  }

  if (isChildRelation(relObj)) {
    if (ngayPhatSinh < dobDay) {
      throw new AppError(
        'Ngày phát sinh quan hệ của con không được sớm hơn ngày sinh của thành viên mới.',
        400,
        {
          code: 'INVALID_EVENT_DATE',
          fieldErrors: {
            ngayPhatSinh: ['Ngày phát sinh phải lớn hơn hoặc bằng ngày sinh của con.'],
          },
        }
      );
    }

    const { maCha, maMe } = resolveChildParents({
      oldMember,
      membersInTree,
      catalogs,
      ngayGioSinh,
      maChaMeConLai: input.maChaMeConLai,
      maCha: input.maCha,
      maMe: input.maMe,
    });

    return {
      maCayGiaPha: treeId,
      maThanhVienCu,
      maLoaiQuanHe,
      maCha,
      maMe,
      ngayPhatSinh,
      hoTen,
      gioiTinh: input.gioiTinh,
      ngayGioSinh,
      maQueQuan: input.maQueQuan,
      maNgheNghiep: input.maNgheNghiep,
      diaChi: (input.diaChi ?? '').trim(),
      doi: oldMember.doi + 1,
    };
  }

  // Spouse / same-generation relation (QĐ1: doi = oldMember.doi, no bloodline parent links)
  const conflict = marriageConflict(
    [{ maThanhVien: '', hoTen, ngayGioSinh }, oldMember],
    ngayPhatSinh,
    catalogs
  );
  if (conflict) throw fieldError('ngayPhatSinh', conflict, 'INVALID_MARRIAGE_DATE');

  return {
    maCayGiaPha: treeId,
    maThanhVienCu,
    maLoaiQuanHe,
    maCha: null,
    maMe: null,
    ngayPhatSinh,
    hoTen,
    gioiTinh: input.gioiTinh,
    ngayGioSinh,
    maQueQuan: input.maQueQuan,
    maNgheNghiep: input.maNgheNghiep,
    diaChi: (input.diaChi ?? '').trim(),
    doi: oldMember.doi,
  };
}

export function resolveAndValidateMemberUpdate(params: {
  existing: MemberRecord;
  input: UpdateMemberPayload;
  membersInTree: MemberRecord[];
  catalogs: MemberCatalogs;
  now?: Date;
}): ResolvedMemberWrite {
  const { existing, input, membersInTree, catalogs } = params;
  const now = params.now ?? new Date();

  const hoTen = (input.hoTen ?? existing.hoTen).trim();
  if (!hoTen) {
    throw new AppError('Vui lòng nhập Họ và tên thành viên.', 400, {
      code: 'REQUIRED_FIELD',
      fieldErrors: { hoTen: ['Họ và tên không được để trống.'] },
    });
  }

  const gioiTinh = (input.gioiTinh ?? existing.gioiTinh) as GioiTinh;
  const maQueQuan = input.maQueQuan ?? existing.maQueQuan;
  const maNgheNghiep = input.maNgheNghiep ?? existing.maNgheNghiep;
  const diaChi = (input.diaChi ?? existing.diaChi).trim();

  assertCatalogValues(maQueQuan, maNgheNghiep, catalogs);

  const { ngayGioSinh, ngayPhatSinh, dobDay } = assertValidDates(
    input.ngayGioSinh ?? existing.ngayGioSinh,
    input.ngayPhatSinh ?? existing.ngayPhatSinh,
    now
  );

  // Prevent changing sex if existing children reference this member as father/mother
  if (gioiTinh !== existing.gioiTinh) {
    const asFather = membersInTree.filter((m) => m.maCha === existing.maThanhVien);
    const asMother = membersInTree.filter((m) => m.maMe === existing.maThanhVien);
    if (existing.gioiTinh === 'Nam' && asFather.length > 0) {
      throw new AppError(
        `Không thể đổi giới tính sang "Nữ" vì ${existing.hoTen} đang là Cha của ${asFather.length} thành viên.`,
        409,
        {
          code: 'PARENT_SEX_CONFLICT',
          fieldErrors: { gioiTinh: ['Thành viên đang được liên kết làm Cha của con cái.'] },
        }
      );
    }
    if (existing.gioiTinh === 'Nữ' && asMother.length > 0) {
      throw new AppError(
        `Không thể đổi giới tính sang "Nam" vì ${existing.hoTen} đang là Mẹ của ${asMother.length} thành viên.`,
        409,
        {
          code: 'PARENT_SEX_CONFLICT',
          fieldErrors: { gioiTinh: ['Thành viên đang được liên kết làm Mẹ của con cái.'] },
        }
      );
    }
  }

  // Đổi ngày sinh thì các con và các cuộc hôn nhân đã ghi nhận vẫn phải hợp lệ
  if (ngayGioSinh !== existing.ngayGioSinh) {
    const updatedSelf = { ...existing, hoTen, gioiTinh, ngayGioSinh };
    const children = membersInTree.filter(
      (m) => m.maCha === existing.maThanhVien || m.maMe === existing.maThanhVien
    );
    for (const child of children) {
      const conflict = parentBirthConflict(updatedSelf, child.ngayGioSinh, catalogs);
      if (conflict) {
        throw fieldError(
          'ngayGioSinh',
          `Không khớp với con ${child.hoTen} sinh ${formatDateVn(child.ngayGioSinh.slice(0, 10))}. ${conflict}`,
          'INVALID_BIRTH_ORDER'
        );
      }
    }
    const spouses = findRecordedSpouses(existing, membersInTree, catalogs.loaiQuanHe).filter(
      (m) => m.maThanhVienCu === existing.maThanhVien
    );
    for (const spouse of spouses) {
      const marriageDay = spouse.ngayPhatSinh.slice(0, 10);
      const conflict = marriageConflict([updatedSelf], marriageDay, catalogs);
      if (conflict) {
        throw fieldError(
          'ngayGioSinh',
          `Đã kết hôn với ${spouse.hoTen} ngày ${formatDateVn(marriageDay)}. ${conflict}`,
          'INVALID_MARRIAGE_DATE'
        );
      }
    }
  }

  // Determine whether this member remains a founder
  const nextAnchorId =
    input.maThanhVienCu !== undefined ? input.maThanhVienCu?.trim() || null : existing.maThanhVienCu;
  const nextRelId =
    input.maLoaiQuanHe !== undefined ? input.maLoaiQuanHe?.trim() || null : existing.maLoaiQuanHe;

  const isFounder = existing.maThanhVienCu === null && existing.maLoaiQuanHe === null && nextAnchorId === null && nextRelId === null;

  if (isFounder) {
    return {
      maCayGiaPha: existing.maCayGiaPha,
      maThanhVienCu: null,
      maLoaiQuanHe: null,
      maCha: null,
      maMe: null,
      ngayPhatSinh,
      hoTen,
      gioiTinh,
      ngayGioSinh,
      maQueQuan,
      maNgheNghiep,
      diaChi,
      doi: 1,
    };
  }

  if (!nextAnchorId || !nextRelId) {
    const fieldErrors: Record<string, string[]> = {};
    if (!nextAnchorId) {
      fieldErrors.maThanhVienCu = ['Thành viên không phải Thủy tổ phải có thành viên cũ liên kết.'];
    }
    if (!nextRelId) {
      fieldErrors.maLoaiQuanHe = ['Thành viên không phải Thủy tổ phải có loại quan hệ.'];
    }
    throw new AppError(
      'Thành viên không phải Thủy tổ phải giữ liên kết Thành viên cũ và Loại quan hệ.',
      400,
      { code: 'REQUIRED_RELATION', fieldErrors }
    );
  }

  if (nextAnchorId === existing.maThanhVien) {
    throw new AppError('Thành viên không thể tự liên kết quan hệ với chính mình.', 400, {
      code: 'SELF_RELATION',
      fieldErrors: { maThanhVienCu: ['Thành viên cũ phải khác thành viên đang chỉnh sửa.'] },
    });
  }

  const oldMember = membersInTree.find((m) => m.maThanhVien === nextAnchorId);
  if (!oldMember) {
    throw new AppError('Thành viên cũ phải thuộc cùng cây gia phả đang chọn.', 400, {
      code: 'INVALID_ANCHOR',
      fieldErrors: {
        maThanhVienCu: [`Thành viên "${nextAnchorId}" không tồn tại trong cây ${existing.maCayGiaPha}.`],
      },
    });
  }

  assertNoAncestorCycle(existing.maThanhVien, nextAnchorId, membersInTree);

  const relObj = catalogs.loaiQuanHe.find((r) => r.maLoaiQuanHe === nextRelId);
  if (!relObj) {
    throw new AppError(`Loại quan hệ "${nextRelId}" không tồn tại trong danh mục.`, 400, {
      code: 'INVALID_CATALOG',
      fieldErrors: {
        maLoaiQuanHe: [`Mã loại quan hệ "${nextRelId}" không hợp lệ.`],
      },
    });
  }

  if (isChildRelation(relObj)) {
    if (ngayPhatSinh < dobDay) {
      throw new AppError(
        'Ngày phát sinh quan hệ của con không được sớm hơn ngày sinh của thành viên.',
        400,
        {
          code: 'INVALID_EVENT_DATE',
          fieldErrors: {
            ngayPhatSinh: ['Ngày phát sinh phải lớn hơn hoặc bằng ngày sinh của con.'],
          },
        }
      );
    }

    // Preserve existing opposite parent if anchor didn't change and no parent override was supplied
    const anchorChanged = nextAnchorId !== existing.maThanhVienCu;
    const parentOverridesProvided =
      input.maChaMeConLai !== undefined || input.maCha !== undefined || input.maMe !== undefined;

    let effectiveMaCha = input.maCha;
    let effectiveMaMe = input.maMe;
    if (!anchorChanged && !parentOverridesProvided) {
      effectiveMaCha = oldMember.gioiTinh === 'Nam' ? oldMember.maThanhVien : existing.maCha;
      effectiveMaMe = oldMember.gioiTinh === 'Nữ' ? oldMember.maThanhVien : existing.maMe;
    }

    const { maCha, maMe } = resolveChildParents({
      oldMember,
      membersInTree,
      catalogs,
      ngayGioSinh,
      existing,
      selfId: existing.maThanhVien,
      maChaMeConLai: input.maChaMeConLai,
      maCha: effectiveMaCha,
      maMe: effectiveMaMe,
      recordedOtherParentId: anchorChanged
        ? null
        : oldMember.gioiTinh === 'Nam'
          ? existing.maMe
          : existing.maCha,
    });

    return {
      maCayGiaPha: existing.maCayGiaPha,
      maThanhVienCu: nextAnchorId,
      maLoaiQuanHe: nextRelId,
      maCha,
      maMe,
      ngayPhatSinh,
      hoTen,
      gioiTinh,
      ngayGioSinh,
      maQueQuan,
      maNgheNghiep,
      diaChi,
      doi: oldMember.doi + 1,
    };
  }

  const marriageUnchanged =
    ngayGioSinh === existing.ngayGioSinh &&
    ngayPhatSinh === existing.ngayPhatSinh &&
    nextAnchorId === existing.maThanhVienCu;
  const conflict = marriageUnchanged
    ? null
    : marriageConflict(
        [{ maThanhVien: existing.maThanhVien, hoTen, ngayGioSinh }, oldMember],
        ngayPhatSinh,
        catalogs
      );
  if (conflict) throw fieldError('ngayPhatSinh', conflict, 'INVALID_MARRIAGE_DATE');

  return {
    maCayGiaPha: existing.maCayGiaPha,
    maThanhVienCu: nextAnchorId,
    maLoaiQuanHe: nextRelId,
    maCha: null,
    maMe: null,
    ngayPhatSinh,
    hoTen,
    gioiTinh,
    ngayGioSinh,
    maQueQuan,
    maNgheNghiep,
    diaChi,
    doi: oldMember.doi,
  };
}

/**
 * Computes generation (`doi`) updates for members anchored to `rootId` after `rootId`'s `doi` changed.
 */
export function computeDependentGenerationUpdates(
  rootId: string,
  newRootDoi: number,
  membersInTree: MemberRecord[],
  relations: LoaiQuanHeRecord[]
): Array<{ maThanhVien: string; doi: number }> {
  const relMap = new Map(relations.map((r) => [r.maLoaiQuanHe, r]));
  const doiMap = new Map<string, number>();
  for (const m of membersInTree) {
    doiMap.set(m.maThanhVien, m.maThanhVien === rootId ? newRootDoi : m.doi);
  }

  const queue: string[] = [rootId];
  const updates = new Map<string, number>();
  const seen = new Set<string>();

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (seen.has(currentId)) continue;
    seen.add(currentId);
    const currentDoi = doiMap.get(currentId)!;

    for (const candidate of membersInTree) {
      if (candidate.maThanhVien === rootId) continue;
      if (candidate.maThanhVienCu !== currentId || !candidate.maLoaiQuanHe) continue;
      const rel = relMap.get(candidate.maLoaiQuanHe);
      const expectedDoi = rel && isChildRelation(rel) ? currentDoi + 1 : currentDoi;
      if (doiMap.get(candidate.maThanhVien) !== expectedDoi) {
        doiMap.set(candidate.maThanhVien, expectedDoi);
        updates.set(candidate.maThanhVien, expectedDoi);
      }
      if (!seen.has(candidate.maThanhVien)) {
        queue.push(candidate.maThanhVien);
      }
    }
  }

  return Array.from(updates.entries()).map(([maThanhVien, doi]) => ({ maThanhVien, doi }));
}

export function buildDeleteConflictMessage(
  member: Pick<MemberRecord, 'maThanhVien' | 'hoTen'>,
  refs: MemberReferenceCounts
): string | null {
  const parts: string[] = [];
  if (refs.con > 0) parts.push(`${refs.con} con trực hệ`);
  if (refs.thanhVienLienKet > 0) parts.push(`${refs.thanhVienLienKet} thành viên liên kết`);
  if (refs.suKien > 0) parts.push(`${refs.suKien} sự kiện`);
  if (refs.phieuThu > 0) parts.push(`${refs.phieuThu} phiếu thu quỹ`);
  if (refs.phieuChi > 0) parts.push(`${refs.phieuChi} phiếu chi quỹ`);
  if (parts.length === 0) return null;
  return `Không thể xóa thành viên ${member.hoTen} (${member.maThanhVien}) vì đang được tham chiếu bởi: ${parts.join(', ')}.`;
}
