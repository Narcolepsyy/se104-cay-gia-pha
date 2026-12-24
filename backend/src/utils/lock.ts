const tails = new Map<string, Promise<unknown>>();

/**
 * Chạy lần lượt các tác vụ cùng khóa. SQLite chỉ cho một giao dịch ghi tại một thời điểm,
 * nên các thao tác "đọc số dư rồi mới ghi" phải xếp hàng thay vì tranh khóa đến khi hết giờ chờ.
 */
export async function withLock<T>(key: string, task: () => Promise<T>): Promise<T> {
  const previous = tails.get(key) ?? Promise.resolve();
  const current = previous.then(task, task);
  const tail = current.catch(() => undefined);
  tails.set(key, tail);
  try {
    return await current;
  } finally {
    if (tails.get(key) === tail) tails.delete(key);
  }
}
