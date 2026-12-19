import { useState } from 'react';
import { normalizePin } from '../services/pinVault.mjs';

const digits = value => normalizePin(value).replace(/\D/g, '').slice(0, 6);

// Keep one native password field for keyboards, paste and assistive technology.
export default function PinInput({ id, value, onChange, disabled, autoFocus, required }) {
  const [caret, setCaret] = useState(0);
  const active = Math.min(caret, value.length, 5);
  const selectCell = event => {
    const input = event.currentTarget;
    const rect = input.getBoundingClientRect();
    const index = Math.max(0, Math.min(5, Math.floor(6 * (event.clientX - rect.left) / rect.width)));
    const start = Math.min(index, value.length);
    input.setSelectionRange(start, Math.min(start + 1, value.length));
    setCaret(start);
  };
  return <span className="pin-cells" dir="ltr">
    <input id={id} type="password" dir="ltr" inputMode="numeric" autoComplete="off"
      maxLength={6} pattern="[0-9]{6}" value={value} disabled={disabled} autoFocus={autoFocus} required={required}
      onFocus={e => setCaret(e.currentTarget.selectionStart)}
      onSelect={e => setCaret(e.currentTarget.selectionStart)}
      onClick={selectCell}
      onChange={e => {
        const next = digits(e.target.value);
        setCaret(Math.min(e.target.selectionStart, next.length));
        onChange(next);
      }} />
    {Array.from({ length: 6 }, (_, index) =>
      <span key={index} aria-hidden="true" className="pin-cell"
        data-filled={index < value.length} data-active={index === active} />
    )}
  </span>;
}
