import { money } from './financeUtils';

// Ô nhập tiền có dấu chấm hàng nghìn. Giá trị null = để trống.
export default function MoneyInput({ value, onChange, ...rest }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      className="money-input"
      value={value === null || value === undefined ? '' : money(value)}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 13);
        onChange(digits === '' ? null : Number(digits));
      }}
      {...rest}
    />
  );
}
