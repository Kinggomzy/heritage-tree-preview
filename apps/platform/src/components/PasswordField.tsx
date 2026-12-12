'use client';

import { useState } from 'react';

type PasswordFieldProps = {
  autoComplete: string;
  id: string;
  label: string;
  minLength?: number;
  maxLength?: number;
  disabled?: boolean;
  name?: string;
};

export function PasswordField({
  autoComplete,
  id,
  label,
  minLength,
  maxLength,
  disabled = false,
  name = 'password',
}: PasswordFieldProps) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-field__password">
        <input
          id={id}
          name={name}
          type={revealed ? 'text' : 'password'}
          minLength={minLength}
          maxLength={maxLength}
          disabled={disabled}
          required
          autoComplete={autoComplete}
        />
        <button
          type="button"
          disabled={disabled}
          className="auth-field__toggle"
          aria-label={revealed ? 'Hide password' : 'Show password'}
          aria-pressed={revealed}
          onClick={() => setRevealed((value) => !value)}
        >
          {revealed ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}
