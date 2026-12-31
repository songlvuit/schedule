import { WEEKDAY_LABELS, formatDisplayDate } from './dateUtils';
import { taskTypeLabel } from './constants';

function csvEscape(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportTasksToCsv(tasks, filename = 'lich-lam-viec.csv') {
  const headers = [
    'Ngày',
    'Thứ',
    'Tên việc',
    'Thời gian',
    'Loại công việc',
    'Phụ trách',
    'Nhân sự thực hiện',
    'Khách hàng',
    'Địa điểm',
    'Ghi chú',
  ];

  const rows = tasks.map((task) => {
    const [y, m, d] = task.task_date.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const dow = dateObj.getDay();
    return [
      formatDisplayDate(dateObj),
      WEEKDAY_LABELS[dow === 0 ? 6 : dow - 1],
      task.title,
      task.time,
      taskTypeLabel(task.task_type),
      task.manager,
      task.assignee,
      task.customer,
      task.location,
      task.note,
    ];
  });

  const csvContent = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
  const blob = new Blob(['﻿' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
