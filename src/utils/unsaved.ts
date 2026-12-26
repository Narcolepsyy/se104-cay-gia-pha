/** Các form đang mở và cách hỏi xem người dùng có chữ nào chưa lưu trong đó không. */
export interface UnsavedForm {
  element: () => HTMLElement | null;
  isDirty: () => boolean;
  /** Coi như đã lưu: nội dung hiện có trở thành mốc so sánh mới. */
  settle: () => void;
}

const forms = new Set<UnsavedForm>();
let ask: ((leave: () => void) => void) | null = null;

export function registerForm(form: UnsavedForm): () => void {
  forms.add(form);
  return () => {
    forms.delete(form);
  };
}

/** Hộp thoại hỏi lại đăng ký ở đây; xem components/ui/UnsavedDialog. */
export function registerUnsavedPrompt(prompt: typeof ask): void {
  ask = prompt;
}

function dirtyForms(scope?: Element | null): UnsavedForm[] {
  return [...forms].filter((form) => {
    const element = form.element();
    return element && (!scope || scope.contains(element)) && form.isDirty();
  });
}

export const hasUnsaved = () => dirtyForms().length > 0;

/** Chạy `leave` ngay khi không có gì chưa lưu (trong `scope`, hoặc cả màn hình), nếu có thì hỏi trước. */
export function guardUnsaved(leave: () => void, scope?: Element | null): void {
  const dirty = dirtyForms(scope);
  if (dirty.length === 0 || !ask) {
    leave();
    return;
  }
  ask(() => {
    dirty.forEach((form) => form.settle());
    leave();
  });
}
