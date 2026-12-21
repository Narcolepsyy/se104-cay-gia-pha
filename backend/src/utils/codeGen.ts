export function nextCode(prefix: string, existingIds: string[], pad = 3): string {
  let maxNum = 0;
  for (const id of existingIds) {
    const match = id.match(/\d+$/);
    if (match) {
      const n = Number(match[0]);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}${String(maxNum + 1).padStart(pad, '0')}`;
}
