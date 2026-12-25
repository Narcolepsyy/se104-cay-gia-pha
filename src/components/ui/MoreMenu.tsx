import React, { useRef, useState } from 'react';
import { MoreHorizontal, type LucideIcon } from 'lucide-react';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { IconButton } from './actions';

export interface MoreMenuItem {
  label: string;
  icon: LucideIcon;
  danger?: boolean;
  onSelect: () => void;
}

/** Nút "…" gom các việc ít dùng của một thẻ; việc hay dùng vẫn để thành nút riêng. */
export const MoreMenu: React.FC<{ label: string; items: MoreMenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <IconButton
        icon={MoreHorizontal}
        label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      />
      {open && <MenuList label={label} items={items} onClose={() => setOpen(false)} />}
    </div>
  );
};

const MenuList: React.FC<{ label: string; items: MoreMenuItem[]; onClose: () => void }> = ({
  label,
  items,
  onClose,
}) => {
  const list = useRef<HTMLDivElement>(null);
  useFocusTrap(list, onClose);

  const moveFocus = (event: React.KeyboardEvent) => {
    const step = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const buttons = [...list.current!.querySelectorAll('button')];
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    buttons[(index + step + buttons.length) % buttons.length].focus();
  };

  return (
    <>
      <div className="fixed inset-0 z-20" onClick={onClose} />
      <div
        ref={list}
        role="menu"
        aria-label={label}
        onKeyDown={moveFocus}
        className="app-panel absolute right-0 top-full z-30 mt-1 w-48 rounded-control border border-line p-1 shadow-lg"
      >
        {items.map(({ label: text, icon: Icon, danger, onSelect }) => (
          <button
            key={text}
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onSelect();
            }}
            className={`flex w-full items-center gap-2.5 rounded-control px-3 py-2 text-left text-sm font-medium ${
              danger ? 'text-danger hover:bg-danger-soft' : 'text-strong hover:bg-raised'
            }`}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {text}
          </button>
        ))}
      </div>
    </>
  );
};
