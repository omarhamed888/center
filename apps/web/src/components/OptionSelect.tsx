import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';

type Option = { value: string; label: string };

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  required?: boolean;
  placeholder?: string;
  /** Settings / people page where the user can create more options. */
  manageTo?: string;
  manageLabel?: string;
  disabled?: boolean;
  children?: ReactNode;
};

/** Select with optional “manage in settings” link so choices aren’t dead-ends. */
export function OptionSelect({
  label,
  value,
  onChange,
  options,
  required,
  placeholder = '— اختر —',
  manageTo,
  manageLabel = 'إضافة / إدارة',
  disabled,
}: Props) {
  return (
    <label className="field">
      <span className="field-label-row">
        <span>{label}</span>
        {manageTo ? (
          <Link to={manageTo} className="field-manage-link" target="_self">
            {manageLabel}
          </Link>
        ) : null}
      </span>
      <select
        required={required}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {options.length === 0 && manageTo ? (
        <span className="field-empty-hint">
          اختياري — لا خيارات بعد.{' '}
          <Link to={manageTo} className="field-manage-link">
            {manageLabel}
          </Link>
        </span>
      ) : null}
    </label>
  );
}
