export interface FundReason {
  maLoaiThuChi: string;
  tenLoaiThuChi: string;
}

/** Khoản chi có định mức được nhận biết theo tên trong danh mục, không theo mã. */
const named = (phrase: string) => (reason: FundReason) =>
  reason.tenLoaiThuChi.normalize('NFC').toLocaleLowerCase('vi').includes(phrase);

export const isRewardReason = named('khen thưởng');
export const isCondolenceReason = named('phúng viếng');
