export const TASK_TYPES = [
  { value: 'livestream', label: 'livestream', color: '#4f7cff' },
  { value: 'outled', label: 'outled', color: '#2fa36b' },
  { value: 'photo', label: 'chụp hình', color: '#c9781f' },
  { value: 'camera', label: 'quay phim', color: '#8a4fd1' },
  { value: 'event', label: 'Sự kiện', color: '#d14f6e' },
  { value: 'CTH', label: 'Cầu truyền hình', color: '#5a6472' },
  { value: 'nghiphep', label: 'nghỉ phép', color: '#d32f2f' }
];

export function taskTypeColor(value) {
  return TASK_TYPES.find((t) => t.value === value)?.color || '#5a6472';
}

export function taskTypeLabel(value) {
  return TASK_TYPES.find((t) => t.value === value)?.label || value;
}
