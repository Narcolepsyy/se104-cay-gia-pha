import {
  Award,
  CalendarHeart,
  ChartColumn,
  Flower2,
  FolderTree,
  GitCompareArrows,
  Network,
  Search,
  Settings2,
  Shield,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { ScreenId } from '../../types/models';

export const MENU_GROUPS: Array<{
  key: 'tong-quan' | 'ho-so' | 'van-hoa-quy' | 'tra-cuu' | 'quan-tri';
  label: string;
}> = [
  { key: 'tong-quan', label: 'Phả hệ' },
  { key: 'ho-so', label: 'Hồ sơ' },
  { key: 'van-hoa-quy', label: 'Sự kiện và quỹ' },
  { key: 'tra-cuu', label: 'Tra cứu và báo cáo' },
  { key: 'quan-tri', label: 'Quản trị' },
];

/** Biểu tượng và tên gọn của từng màn hình trong mục lục và bảng phím tắt */
export const MENU_ITEMS: Record<ScreenId, { icon: LucideIcon; label: string }> = {
  dashboard: { icon: Network, label: 'Phả đồ' },
  'da-pha-he': { icon: FolderTree, label: 'Quản lý đa phả hệ' },
  'tiep-nhan': { icon: UserPlus, label: 'Tiếp nhận thành viên' },
  'thanh-tich': { icon: Award, label: 'Ghi nhận thành tích' },
  'ket-thuc': { icon: Flower2, label: 'Ghi nhận kết thúc' },
  'su-kien': { icon: CalendarHeart, label: 'Lịch giỗ, mừng thọ' },
  'quy-dong-ho': { icon: Wallet, label: 'Thu chi quỹ dòng họ' },
  'tra-cuu': { icon: Search, label: 'Tra cứu thành viên' },
  'xung-ho': { icon: GitCompareArrows, label: 'Tra cứu xưng hô' },
  'bao-cao': { icon: ChartColumn, label: 'Báo cáo năm' },
  'quy-dinh': { icon: Settings2, label: 'Danh mục, quy định' },
  'tai-khoan': { icon: Shield, label: 'Tài khoản, phân quyền' },
};
