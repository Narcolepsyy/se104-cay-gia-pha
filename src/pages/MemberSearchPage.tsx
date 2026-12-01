import React, { useMemo, useState } from 'react';
import { Award, Download, GitCompareArrows, Printer, RotateCcw, Search } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import { downloadCsv, formatDateVN } from '../utils/format';
import {
  HeritageCard,
  IconButton,
  PageHeader,
  SecondaryButton,
  StatusBadge,
} from '../components/ui/Primitives';

export const MemberSearchPage: React.FC = () => {
  const { db, activeTree, treeMembers, navigate, canAccess, isAdmin } = useGenealogy();

  const [keyword, setKeyword] = useState('');
  const [filterDoi, setFilterDoi] = useState('all');
  const [filterQueQuan, setFilterQueQuan] = useState('all');
  const [filterNgheNghiep, setFilterNgheNghiep] = useState('all');
  const [filterGioiTinh, setFilterGioiTinh] = useState('all');
  const [filterTrangThai, setFilterTrangThai] = useState('all');

  const memberById = useMemo(
    () => new Map(treeMembers.map((m) => [m.maThanhVien, m])),
    [treeMembers]
  );
  const maxDoi = useMemo(() => treeMembers.reduce((mx, m) => Math.max(mx, m.doi), 1), [treeMembers]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return treeMembers
      .filter((m) => {
        if (q && !m.hoTen.toLowerCase().includes(q) && !m.maThanhVien.toLowerCase().includes(q)) {
          return false;
        }
        if (filterDoi !== 'all' && m.doi !== Number(filterDoi)) return false;
        if (filterQueQuan !== 'all' && m.maQueQuan !== filterQueQuan) return false;
        if (filterNgheNghiep !== 'all' && m.maNgheNghiep !== filterNgheNghiep) return false;
        if (filterGioiTinh !== 'all' && m.gioiTinh !== filterGioiTinh) return false;
        if (filterTrangThai !== 'all' && m.trangThai !== filterTrangThai) return false;
        return true;
      })
      .sort((a, b) => a.doi - b.doi || a.ngayGioSinh.localeCompare(b.ngayGioSinh));
  }, [
    treeMembers,
    keyword,
    filterDoi,
    filterQueQuan,
    filterNgheNghiep,
    filterGioiTinh,
    filterTrangThai,
  ]);

  const getParentsDisplay = (maCha: string | null, maMe: string | null, doi: number) => {
    const cha = maCha ? memberById.get(maCha)?.hoTen : null;
    const me = maMe ? memberById.get(maMe)?.hoTen : null;
    if (cha && me) return `${cha} & ${me}`;
    if (cha) return cha;
    if (me) return me;
    return doi === 1 ? '(Thủy tổ chi họ)' : '(Thành viên kết hôn)';
  };

  const resetFilters = () => {
    setKeyword('');
    setFilterDoi('all');
    setFilterQueQuan('all');
    setFilterNgheNghiep('all');
    setFilterGioiTinh('all');
    setFilterTrangThai('all');
  };

  const handleExportCsv = () => {
    const headers = ['STT', 'Mã TV', 'Họ Tên', 'Ngày Sinh', 'Đời', 'Cha/Mẹ', 'Quê quán', 'Nghề nghiệp', 'Trạng thái'];
    const rows = filtered.map((m, idx) => [
      idx + 1,
      m.maThanhVien,
      m.hoTen,
      formatDateVN(m.ngayGioSinh),
      m.doi,
      getParentsDisplay(m.maCha, m.maMe, m.doi),
      db.queQuan.find((q) => q.maQueQuan === m.maQueQuan)?.tenQueQuan ?? '',
      db.ngheNghiep.find((n) => n.maNgheNghiep === m.maNgheNghiep)?.tenNgheNghiep ?? '',
      m.trangThai,
    ]);
    downloadCsv(`DanhSachThanhVien_${activeTree?.maCayGiaPha ?? 'GP'}.csv`, headers, rows);
  };

  return (
    <div>
      <PageHeader
        badge="Tra cứu phả hệ"
        title="Tra Cứu Danh Sách Thành Viên"
        subtitle="Tìm kiếm linh hoạt đa tiêu chí theo họ tên, cấp đời, quê quán, nghề nghiệp và xuất hoặc in danh sách nhân đinh."
        actions={
          <>
            <SecondaryButton icon={<Download className="h-4 w-4" />} onClick={handleExportCsv}>
              Xuất CSV
            </SecondaryButton>
            <SecondaryButton icon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              In Danh Sách
            </SecondaryButton>
          </>
        }
      />

      <HeritageCard className="no-print mb-6" title="Bộ Lọc Tiêu Chí Tra Cứu">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="lg:col-span-2">
            <label className="heritage-label">Từ khóa Họ tên / Mã TV</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9E907C]" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Nhập tên thành viên cần tìm..."
                className="heritage-input pl-9"
              />
            </div>
          </div>

          <div>
            <label className="heritage-label">Đời</label>
            <select
              value={filterDoi}
              onChange={(e) => setFilterDoi(e.target.value)}
              className="heritage-input"
            >
              <option value="all">Tất cả ({maxDoi} đời)</option>
              {Array.from({ length: maxDoi }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Đời {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="heritage-label">Quê quán</label>
            <select
              value={filterQueQuan}
              onChange={(e) => setFilterQueQuan(e.target.value)}
              className="heritage-input"
            >
              <option value="all">Tất cả</option>
              {db.queQuan.map((q) => (
                <option key={q.maQueQuan} value={q.maQueQuan}>
                  {q.tenQueQuan}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="heritage-label">Giới tính</label>
            <select
              value={filterGioiTinh}
              onChange={(e) => setFilterGioiTinh(e.target.value)}
              className="heritage-input"
            >
              <option value="all">Tất cả</option>
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
            </select>
          </div>

          <div>
            <label className="heritage-label">Trạng thái</label>
            <select
              value={filterTrangThai}
              onChange={(e) => setFilterTrangThai(e.target.value)}
              className="heritage-input"
            >
              <option value="all">Tất cả</option>
              <option value="Còn sống">Còn sống</option>
              <option value="Đã mất">Đã mất</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#C9A45C]/18 pt-3.5">
          <div className="flex items-center gap-3">
            <label className="font-mono text-[10.5px] uppercase tracking-wider text-[#A89B87]">
              Nghề nghiệp:
            </label>
            <select
              value={filterNgheNghiep}
              onChange={(e) => setFilterNgheNghiep(e.target.value)}
              className="heritage-input w-auto py-1.5 text-xs"
            >
              <option value="all">Tất cả nghề nghiệp</option>
              {db.ngheNghiep.map((n) => (
                <option key={n.maNgheNghiep} value={n.maNgheNghiep}>
                  {n.tenNgheNghiep}
                </option>
              ))}
            </select>
          </div>

          <SecondaryButton
            type="button"
            onClick={resetFilters}
            className="text-xs py-1.5 px-3"
            icon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Đặt lại bộ lọc
          </SecondaryButton>
        </div>
      </HeritageCard>

      <HeritageCard
        className="print-container"
        title={`Danh Sách Thành Viên — ${activeTree?.tenCayGiaPha ?? ''}`}
        badge={`Tìm thấy ${filtered.length} / ${treeMembers.length} thành viên`}
        bodyClassName="p-0"
      >
        <div className="overflow-x-auto">
          <table className="archival-table">
            <thead>
              <tr>
                <th className="px-4 py-3 text-center w-14">STT</th>
                <th className="px-4 py-3">Họ Tên</th>
                <th className="px-4 py-3">Ngày Sinh</th>
                <th className="px-4 py-3 text-center">Đời</th>
                <th className="px-4 py-3">Cha / Mẹ</th>
                <th className="px-4 py-3">Quê quán & Nghề nghiệp</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="no-print px-4 py-3 text-right">Liên kết</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-[#918473]">
                    Không tìm thấy thành viên nào phù hợp với điều kiện lọc hiện tại.
                  </td>
                </tr>
              ) : (
                filtered.map((m, index) => {
                  const qq = db.queQuan.find((q) => q.maQueQuan === m.maQueQuan)?.tenQueQuan ?? '';
                  const nn =
                    db.ngheNghiep.find((n) => n.maNgheNghiep === m.maNgheNghiep)?.tenNgheNghiep ??
                    '';
                  return (
                    <tr key={m.maThanhVien}>
                      <td className="px-4 py-3 text-center font-medium text-[#9E907C]">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#FAF4E6]">{m.hoTen}</div>
                        <div className="text-xs text-[#9E907C]">
                          {m.maThanhVien} · {m.gioiTinh}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">{formatDateVN(m.ngayGioSinh)}</td>
                      <td className="px-4 py-3 text-center">
                        <StatusBadge variant="gold">Đời {m.doi}</StatusBadge>
                      </td>
                      <td className="px-4 py-3 text-[#C8BCA8]">
                        {getParentsDisplay(m.maCha, m.maMe, m.doi)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#C8BCA8]">
                        <div>{qq}</div>
                        <div className="text-[#918473]">{nn}</div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge variant={m.trangThai === 'Còn sống' ? 'living' : 'deceased'}>
                          {m.trangThai}
                        </StatusBadge>
                      </td>
                      <td className="no-print px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {canAccess('xung-ho') && (
                            <IconButton
                              type="button"
                              variant="neutral"
                              title="Tra cứu xưng hô hai chiều"
                              onClick={() =>
                                navigate('xung-ho', {
                                  screen: 'xung-ho',
                                  memberId: m.maThanhVien,
                                })
                              }
                            >
                              <GitCompareArrows className="h-3.5 w-3.5" />
                            </IconButton>
                          )}
                          {isAdmin && canAccess('thanh-tich') && (
                            <IconButton
                              type="button"
                              variant="neutral"
                              title="Ghi nhận thành tích"
                              onClick={() =>
                                navigate('thanh-tich', {
                                  screen: 'thanh-tich',
                                  memberId: m.maThanhVien,
                                })
                              }
                            >
                              <Award className="h-3.5 w-3.5" />
                            </IconButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </HeritageCard>
    </div>
  );
};
