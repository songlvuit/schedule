import { useEffect, useId, useState } from 'react';
import { fetchCustomers } from './api';

const clean = (s) => s.normalize('NFC').trim().replace(/\s+/g, ' ');
const sameKey = (s) => clean(s).toLowerCase();
// Bỏ dấu để gõ "nhan" vẫn ra "Nhân OGN"
const searchKey = (s) => sameKey(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Ô khách hàng có gợi ý từ các tên đã dùng trên lịch.
// snap: rời ô thì tự đổi về cách viết đã có nếu chỉ khác chữ hoa/khoảng trắng.
export default function CustomerInput({ value, onChange, label, snap = false, ...rest }) {
  const id = useId();
  const [customers, setCustomers] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    let alive = true;
    // Lỗi tải gợi ý thì vẫn nhập tay bình thường
    fetchCustomers().then((c) => alive && setCustomers(c)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const q = searchKey(value);
  const matches = customers
    .filter((c) => searchKey(c.name).includes(q))
    .sort((a, b) => searchKey(b.name).startsWith(q) - searchKey(a.name).startsWith(q))
    .slice(0, 8);
  const exact = customers.find((c) => sameKey(c.name) === sameKey(value));
  const show = open && matches.length > 0 && !(matches.length === 1 && matches[0].name === value);

  function pick(name) {
    onChange(name);
    setOpen(false);
    setActive(-1);
  }

  function handleKeyDown(e) {
    if (e.nativeEvent.isComposing) return; // đang gõ dấu tiếng Việt
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!show) return setOpen(true);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActive((i) => (i < 0 && step < 0 ? matches.length - 1 : (i + step + matches.length) % matches.length));
    } else if (e.key === 'Enter' && show && matches[active]) {
      e.preventDefault();
      pick(matches[active].name);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="customer-field">
      <label htmlFor={id}>{label}</label>
      <div className="customer-box">
        <input
          {...rest}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={show && active >= 0 ? `${id}-${active}` : undefined}
          autoComplete="off"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            setOpen(false);
            setActive(-1);
            if (snap && exact && exact.name !== value) onChange(exact.name);
          }}
        />
        {show && (
          <ul className="customer-list" id={`${id}-list`} role="listbox" aria-label="Khách hàng đã có">
            {matches.map((c, i) => (
              <li
                key={c.name}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? 'active' : ''}
                onMouseDown={(e) => {
                  e.preventDefault(); // giữ con trỏ trong ô, tránh onBlur chạy trước
                  pick(c.name);
                }}
              >
                <span>{c.name}</span>
                <small>{c.count} việc</small>
              </li>
            ))}
          </ul>
        )}
      </div>
      {value.trim() && !exact && !show && customers.length > 0 && (
        <span className="customer-new">Khách mới, sẽ được gợi ý từ lần sau</span>
      )}
    </div>
  );
}
