import React from 'react';
import { useGenealogy } from '../../store/GenealogyContext';
import { GENERAL_SHORTCUTS, SCREEN_KEYS } from '../../utils/shortcuts';
import { CloseButton } from '../ui/actions';
import { ModalDialog } from '../ui/Dialog';
import { MENU_ITEMS } from './menu';

export const Keys: React.FC<{ keys: string[]; className?: string }> = ({
  keys,
  className = '',
}) => (
  <span className={`inline-flex shrink-0 items-center gap-1 text-xs text-normal ${className}`}>
    {keys.map((key) => (
      <kbd
        key={key}
        className="min-w-6 rounded-control border border-line-strong bg-field px-1.5 py-0.5 text-center font-sans font-semibold"
      >
        {key}
      </kbd>
    ))}
  </span>
);

const ShortcutList: React.FC<{
  title: string;
  items: Array<{ keys: string[]; label: string }>;
}> = ({ title, items }) => (
  <section>
    <h4 className="mb-1 text-sm font-bold text-strong">{title}</h4>
    <ul className="divide-y divide-line text-sm text-normal">
      {items.map((item) => (
        <li key={item.label} className="flex items-center justify-between gap-4 py-1.5">
          <span>{item.label}</span>
          <Keys keys={item.keys} />
        </li>
      ))}
    </ul>
  </section>
);

export const ShortcutsDialog: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const { db, canAccess } = useGenealogy();
  const screens = db.chucNang
    .filter((item) => canAccess(item.maChucNang))
    .map((item) => ({ keys: ['Alt', SCREEN_KEYS[item.maChucNang]], label: MENU_ITEMS[item.maChucNang].label }));
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Phím tắt"
      subtitle="Phím đơn như / hay [ chỉ có tác dụng khi con trỏ không ở trong ô nhập."
      maxWidthClass="max-w-3xl"
    >
      <div className="grid gap-x-8 gap-y-5 md:grid-cols-2">
        <ShortcutList title="Mở màn hình" items={screens} />
        <ShortcutList title="Thao tác chung" items={GENERAL_SHORTCUTS} />
      </div>
      <div className="mt-5 flex justify-end border-t border-line pt-4">
        <CloseButton onClick={onClose} />
      </div>
    </ModalDialog>
  );
};
