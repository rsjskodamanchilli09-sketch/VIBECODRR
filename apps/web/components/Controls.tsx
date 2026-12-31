'use client';
import { Copy, Check, ChevronDown } from 'lucide-react';
import { useState, type SelectHTMLAttributes } from 'react';
export function Select({ children, className = '', ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={'selectBox ' + className}>
      <select {...props}>{children}</select>
      <ChevronDown size={16} />
    </span>
  );
}
export function CopyButton({ text, title = 'Copy' }: { text: string; title?: string }) {
  const [state, setState] = useState('idle');
  return (
    <button
      type="button"
      className="btn small outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState('done');
        } catch {
          setState('failed');
        }
        setTimeout(() => setState('idle'), 2800);
      }}
    >
      {state === 'done' ? <Check size={17} /> : <Copy size={17} />}
      <span aria-live="polite">
        {state === 'done' ? 'Copied' : state === 'failed' ? 'Copy blocked' : title}
      </span>
    </button>
  );
}
export function Tick({
  value,
  onChange,
  children,
  disabled = false,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="tick">
      <input
        type="checkbox"
        disabled={disabled}
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>{children}</span>
    </label>
  );
}
