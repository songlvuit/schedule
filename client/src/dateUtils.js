export const WEEKDAY_LABELS = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ nhật',
];

export function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonday(date) {
  const d = new Date(date);
  const day = d.getDay(); // 0 = Sunday ... 6 = Saturday
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export function formatDisplayDate(date) {
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${d}/${m}`;
}

export function getWeekDates(mondayDate) {
  return Array.from({ length: 7 }, (_, i) => addDays(mondayDate, i));
}

export function formatWeekRange(mondayDate) {
  const sunday = addDays(mondayDate, 6);
  return `${formatDisplayDate(mondayDate)} - ${formatDisplayDate(sunday)}/${sunday.getFullYear()}`;
}

export function getTimePeriod(timeStr) {
  const match = timeStr?.match(/(\d{1,2})/);
  const hour = match ? parseInt(match[1], 10) : 0;
  return hour < 12 ? 'morning' : 'afternoon';
}
