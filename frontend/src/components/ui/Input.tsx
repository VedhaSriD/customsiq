'use client';

import React, { useId } from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export function Input({
  label,
  error,
  hint,
  id,
  className = '',
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-1.5 block text-sm font-medium text-espresso"
        >
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={`w-full rounded-lg border bg-sand-50 px-3 py-2 text-sm text-espresso placeholder:text-espresso-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare ${
          error ? 'border-flare' : 'border-sand-200'
        } ${className}`}
        aria-invalid={error ? 'true' : undefined}
        {...props}
      />
      {hint && !error && (
        <p className="mt-1 text-xs text-espresso-700">{hint}</p>
      )}
      {error && (
        <p className="mt-1 text-xs font-semibold text-flare" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
