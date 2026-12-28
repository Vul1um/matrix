const pad = (n) => String(n).padStart(2, '0');
export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());

export function daysLeft(iso) {
  if (!iso) return Infinity; // несрочные задачи без дедлайна
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - today) / 86400000);
}

export const plural = (n, one, few, many) => {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
};

const fmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short', year: 'numeric' });
export function formatDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return fmt.format(new Date(y, m - 1, d)).replace(' г.', '');
}

export function deadlineMeta(iso) {
  if (!iso) return { tone: 'none', label: '', days: Infinity };
  const n = daysLeft(iso);
  if (n < 0) return { tone: 'danger', label: `Просрочено · ${-n} ${plural(-n, 'день', 'дня', 'дней')}`, days: n };
  if (n === 0) return { tone: 'warn', label: 'Сегодня', days: 0 };
  if (n === 1) return { tone: 'warn', label: 'Завтра', days: 1 };
  if (n <= 7) return { tone: 'week', label: `Через ${n} ${plural(n, 'день', 'дня', 'дней')}`, days: n };
  return { tone: 'calm', label: formatDate(iso), days: n };
}