export const KINDS = [
  { value: 'noibo', label: 'Nội bộ' },
  { value: 'ctv', label: 'CTV theo công' },
  { value: 'ngoai', label: 'Thợ ngoài' },
];
export const CATEGORIES = [
  { value: 'thue_ngoai', label: 'Thuê ngoài' },
  { value: 'thiet_bi', label: 'Thuê thiết bị' },
  { value: 'phat_sinh', label: 'Phát sinh' },
  { value: 'phu_cap', label: 'Phụ cấp' },
  { value: 'bao_hiem', label: 'BHXH' },
  { value: 'co_dinh', label: 'Chi phí cố định khác' },
  { value: 'khac', label: 'Khác' },
];
export const labelOf = (list, v) => list.find((x) => x.value === v)?.label || v;

const nf = new Intl.NumberFormat('vi-VN');
export const money = (n) => nf.format(n ?? 0);

export const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const shiftMonth = (m, by) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + by, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
export const monthLabel = (m) => `Tháng ${Number(m.slice(5))}/${m.slice(0, 4)}`;
export const dayLabel = (iso) => `${iso.slice(8)}/${iso.slice(5, 7)}`;

const norm = (s) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase();

// Đọc cột "Nhân sự thực hiện" trên lịch, đổi thành dòng nhân công theo bảng đơn giá.
// Tên không có trong bảng thì trả về ở `unknown` để người dùng tự thêm.
export function laborFromTasks(tasks, staff) {
  const index = new Map();
  for (const s of staff) {
    for (const n of [s.name, ...s.aliases.split(',')]) if (n.trim()) index.set(norm(n), s);
  }
  const rows = new Map();
  const unknown = new Set();
  for (const t of tasks) {
    for (const raw of t.assignee.split(/[,;\n]/)) {
      const n = raw.trim();
      if (!/\p{L}/u.test(n)) continue;
      const s = index.get(norm(n));
      if (!s) {
        unknown.add(n);
        continue;
      }
      const row = rows.get(s.name) || { staff_name: s.name, kind: s.kind, qty: 0, rate: s.rate };
      row.qty += 1;
      rows.set(s.name, row);
    }
  }
  return { labor: [...rows.values()], unknown: [...unknown] };
}

export function projectStatus(p) {
  if (p.revenue === null) return { text: 'Chưa có giá', tone: 'warn' };
  if (p.revenue === 0) return { text: 'Không thu', tone: 'muted' };
  if (p.paid_amount >= p.revenue) return { text: 'Đã thu', tone: 'ok' };
  if (p.paid_amount > 0) return { text: 'Thu một phần', tone: 'warn' };
  return { text: 'Chưa thu', tone: 'bad' };
}

function cell(v) {
  let s = String(v ?? '');
  if (typeof v === 'string' && /^[=+\-@\t]/.test(s)) s = `'${s}`; // tránh Excel hiểu thành công thức
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportMonthCsv(d) {
  const s = d.summary;
  const rows = [
    [`Báo cáo tài chính ${monthLabel(d.month)}`],
    [],
    ['Doanh thu', s.revenue],
    ['Chi phí trực tiếp', s.direct],
    ['Lãi gộp', s.gross],
    ['Phụ cấp, BHXH, cố định', s.fixed],
    ['Kết quả', s.result],
    ['Đã thu', s.paid],
    ['Còn phải thu', s.unpaid],
    [],
    ['Dự án', 'Khách hàng', 'Ngày', 'Doanh thu', 'Nhân công', 'Chi phí khác', 'Lãi gộp', 'Hoá đơn', 'Đã thu', 'Ngày thu', 'Tình trạng', 'Ghi chú'],
    ...d.projects.map((p) => [
      p.name, p.customer, p.tasks.map((t) => dayLabel(t.task_date)).join(' '), p.revenue ?? '', p.labor_total, p.expense_total,
      p.profit, p.invoiced ? p.invoice_no || 'Có' : '', p.paid_amount, p.paid_date, projectStatus(p).text, p.note,
    ]),
    [],
    ['Chi phí chung', 'Loại', 'Số tiền'],
    ...d.overhead.map((e) => [e.description, labelOf(CATEGORIES, e.category), e.amount]),
    [],
    ['Nhân sự', 'Loại', 'Số công', 'Tiền công'],
    ...d.people.map((x) => [x.staff_name, labelOf(KINDS, x.kind), x.qty, x.amount]),
  ];
  const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tai-chinh-${d.month}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
