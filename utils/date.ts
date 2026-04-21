export function toTimestamp(dateStr: string): number | null {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  if (isNaN(date.getTime()) || date.getFullYear() !== y) return null;
  return Math.floor(date.getTime() / 1000);
}

export function fromTimestamp(ts: number): string {
  const d = new Date(ts * 1000);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
}

export function formatDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString('en-IE', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export function formatDateRange(start: number, end: number): string {
  return `${formatDate(start)} – ${formatDate(end)}`;
}
