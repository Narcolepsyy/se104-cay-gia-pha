import type { ScreenId } from '../types/models';

const SCREEN_PATHS: Record<ScreenId, string> = {
  dashboard: '/pha-do',
  'da-pha-he': '/quan-ly-cay',
  'tiep-nhan': '/tiep-nhan',
  'thanh-tich': '/thanh-tich',
  'ket-thuc': '/ket-thuc',
  'su-kien': '/lich-gio',
  'quy-dong-ho': '/quy-dong-ho',
  'tra-cuu': '/tra-cuu',
  'xung-ho': '/xung-ho',
  'bao-cao': '/bao-cao',
  'quy-dinh': '/quy-dinh',
  'tai-khoan': '/tai-khoan',
};

export const pathOfScreen = (screen: ScreenId) => SCREEN_PATHS[screen];

/** Màn hình ứng với một địa chỉ; trả về undefined khi địa chỉ không thuộc ứng dụng. */
export function screenOfPath(pathname: string): ScreenId | undefined {
  const path = pathname.replace(/\/+$/, '');
  return (Object.keys(SCREEN_PATHS) as ScreenId[]).find((id) => SCREEN_PATHS[id] === path);
}
