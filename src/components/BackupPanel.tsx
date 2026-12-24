import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArchiveRestore, DatabaseBackup, Download } from 'lucide-react';
import { useGenealogy } from '../store/GenealogyContext';
import {
  createServerBackupApi,
  downloadServerBackupApi,
  exportBackupApi,
  listServerBackupsApi,
  restoreFromFileApi,
  restoreFromServerApi,
  type RestoreResult,
  type ServerBackup,
} from '../services/backupApi';
import type { ApiRequestResult } from '../services/apiClient';
import { downloadJson, todayIso } from '../utils/format';
import { ConfirmDialog } from './ui/Dialog';
import { FeedbackBanner, HeritageCard } from './ui/Primitives';
import { DangerButton, IconButton, PrimaryButton, SecondaryButton } from './ui/actions';

const KIND_LABEL: Record<ServerBackup['kind'], string> = {
  auto: 'Tự động',
  manual: 'Thủ công',
  'pre-restore': 'Trước khi khôi phục',
};

type PendingRestore =
  | { source: 'server'; label: string; fileName: string }
  | { source: 'file'; label: string; content: unknown };

export const BackupPanel: React.FC<{ onRestored: () => void }> = ({ onRestored }) => {
  const { refreshDatabase } = useGenealogy();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backups, setBackups] = useState<ServerBackup[]>([]);
  const [pending, setPending] = useState<PendingRestore | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const loadBackups = useCallback(async () => {
    const res = await listServerBackupsApi();
    if (res.ok) setBackups(res.data ?? []);
    else setFeedback({ type: 'error', message: res.message });
  }, []);

  useEffect(() => {
    void loadBackups();
  }, [loadBackups]);

  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      await task();
    } finally {
      setBusy(false);
    }
  };

  const handleCreate = () =>
    run(async () => {
      const res = await createServerBackupApi();
      setFeedback({ type: res.ok ? 'success' : 'error', message: res.message });
      if (res.ok) await loadBackups();
    });

  const handleExport = () =>
    run(async () => {
      const res = await exportBackupApi();
      if (res.ok && res.data) downloadJson(`SaoLuu_GiaPhaViet_${todayIso()}.json`, res.data);
      else setFeedback({ type: 'error', message: res.message });
    });

  const handleDownload = (fileName: string) =>
    run(async () => {
      const res = await downloadServerBackupApi(fileName);
      if (res.ok && res.data) downloadJson(fileName, res.data);
      else setFeedback({ type: 'error', message: res.message });
    });

  const handlePickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    try {
      setPending({ source: 'file', label: file.name, content: JSON.parse(await file.text()) });
    } catch {
      setFeedback({
        type: 'error',
        message: 'Không đọc được file. Hãy chọn đúng file sao lưu .json.',
      });
    }
  };

  const handleRestore = () =>
    run(async () => {
      if (!pending) return;
      const res: ApiRequestResult<RestoreResult> =
        pending.source === 'server'
          ? await restoreFromServerApi(pending.fileName)
          : await restoreFromFileApi(pending.content);
      setPending(null);
      if (!res.ok || !res.data) {
        setFeedback({ type: 'error', message: res.message });
        return;
      }
      const locked = res.data.lockedAccounts;
      setFeedback({
        type: 'success',
        message: [
          `Đã khôi phục ${res.data.counts.cayGiaPha} cây, ${res.data.counts.thanhVien} thành viên.`,
          'Dữ liệu trước khi khôi phục được giữ trong danh sách bên dưới.',
          locked.length > 0
            ? `Tài khoản ${locked.join(', ')} đang bị khóa vì file không chứa mật khẩu; hãy đặt mật khẩu mới rồi mở khóa.`
            : '',
        ]
          .filter(Boolean)
          .join(' '),
      });
      await Promise.all([loadBackups(), refreshDatabase()]);
      onRestored();
    });

  return (
    <HeritageCard className="xl:col-span-4" title="Sao lưu và khôi phục">
      <div className="space-y-4 text-sm leading-relaxed">
        {feedback && (
          <FeedbackBanner
            type={feedback.type}
            message={feedback.message}
            onClose={() => setFeedback(null)}
          />
        )}
        <p className="text-muted">
          Máy chủ tự sao lưu toàn bộ dữ liệu mỗi ngày và giữ 14 bản gần nhất.
        </p>
        <div className="grid grid-cols-1 gap-2">
          <SecondaryButton
            disabled={busy}
            onClick={() => fileInputRef.current?.click()}
            icon={<ArchiveRestore className="h-4 w-4" />}
          >
            Khôi phục từ file
          </SecondaryButton>
          <SecondaryButton
            disabled={busy}
            onClick={() => void handleExport()}
            icon={<Download className="h-4 w-4" />}
          >
            Tải bản sao lưu
          </SecondaryButton>
          <PrimaryButton
            disabled={busy}
            onClick={() => void handleCreate()}
            icon={<DatabaseBackup className="h-4 w-4" />}
          >
            Sao lưu ngay
          </PrimaryButton>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            aria-label="Chọn file sao lưu"
            onChange={(e) => void handlePickFile(e)}
            className="hidden"
          />
        </div>

        <div>
          <div className="heritage-label">Bản sao lưu trên máy chủ</div>
          {backups.length === 0 ? (
            <p className="text-muted">Chưa có bản sao lưu nào.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {backups.map((item) => {
                const label = new Date(item.createdAt).toLocaleString('vi-VN');
                return (
                  <li key={item.fileName} className="flex items-center justify-between gap-2 py-2">
                    <div>
                      <div className="font-semibold text-strong">{label}</div>
                      <div className="text-muted">
                        {KIND_LABEL[item.kind]}, {Math.max(1, Math.round(item.size / 1024))} KB
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      <IconButton
                        icon={Download}
                        label={`Tải bản sao lưu ${label}`}
                        disabled={busy}
                        onClick={() => void handleDownload(item.fileName)}
                      />
                      <IconButton
                        icon={ArchiveRestore}
                        label={`Khôi phục bản sao lưu ${label}`}
                        disabled={busy}
                        onClick={() =>
                          setPending({ source: 'server', label, fileName: item.fileName })
                        }
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pending !== null}
        onClose={() => !busy && setPending(null)}
        title={`Khôi phục dữ liệu từ bản ${pending?.label}?`}
        message="Toàn bộ dữ liệu hiện tại sẽ được thay bằng dữ liệu trong bản sao lưu này. Ứng dụng tự giữ lại một bản của dữ liệu hiện tại trước khi thay."
        confirm={
          <DangerButton
            icon={<ArchiveRestore className="h-4 w-4" />}
            disabled={busy}
            onClick={() => void handleRestore()}
          >
            {busy ? 'Đang khôi phục...' : 'Khôi phục'}
          </DangerButton>
        }
      />
    </HeritageCard>
  );
};
