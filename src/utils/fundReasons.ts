import type { LoaiThuChi } from '../types/models';

// Khớp với backend/src/utils/fundReasons.ts
const named = (phrase: string) => (reason: LoaiThuChi) =>
  reason.phanLoai === 'Chi' &&
  reason.tenLoaiThuChi.normalize('NFC').toLocaleLowerCase('vi').includes(phrase);

export const isRewardReason = named('khen thưởng');
export const isCondolenceReason = named('phúng viếng');
