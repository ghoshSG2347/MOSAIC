import {
  forwardRef,
  useState,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../utils/cn';

interface FieldWrapperProps {
  label?: string;
  htmlFor?: string;
  hint?: string;
  error?: string;
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement>, FieldWrapperProps {}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, htmlFor, hint, error, className, id, ...props }, ref) => {
    const inputId = id || htmlFor;
    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="mb-2 block text-[14px] font-[450] text-[var(--text-primary)]"
          >
            {label}
          </label>
        ) : null}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cn(
            'h-12 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-180 focus:border-[var(--text-primary)] focus:outline-none disabled:opacity-50',
            error && 'border-[var(--color-sienna-brown)]',
            className,
          )}
          {...props}
        />
        {error ? (
          <p className="mt-1.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{hint}</p>
        ) : null}
      </div>
    );
  },
);
Input.displayName = 'Input';

export const PasswordInput = forwardRef<HTMLInputElement, InputProps>(
  ({ label, htmlFor, hint, error, className, id, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const inputId = id || htmlFor;
    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="mb-2 block text-[14px] font-[450] text-[var(--text-primary)]"
          >
            {label}
          </label>
        ) : null}
        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={visible ? 'text' : 'password'}
            aria-invalid={Boolean(error)}
            className={cn(
              'h-12 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-input)] pl-4 pr-11 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-180 focus:border-[var(--text-primary)] focus:outline-none disabled:opacity-50',
              error && 'border-[var(--color-sienna-brown)]',
              className,
            )}
            {...props}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-2 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {error ? (
          <p className="mt-1.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{hint}</p>
        ) : null}
      </div>
    );
  },
);
PasswordInput.displayName = 'PasswordInput';

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    FieldWrapperProps {}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, htmlFor, hint, error, className, id, ...props }, ref) => {
    const inputId = id || htmlFor;
    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="mb-2 block text-[14px] font-[450] text-[var(--text-primary)]"
          >
            {label}
          </label>
        ) : null}
        <textarea
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cn(
            'min-h-[112px] w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 text-[15px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-180 focus:border-[var(--text-primary)] focus:outline-none disabled:opacity-50 resize-y',
            error && 'border-[var(--color-sienna-brown)]',
            className,
          )}
          {...props}
        />
        {error ? (
          <p className="mt-1.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{hint}</p>
        ) : null}
      </div>
    );
  },
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement>, FieldWrapperProps {}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, htmlFor, hint, error, className, id, children, ...props }, ref) => {
    const inputId = id || htmlFor;
    return (
      <div className="w-full">
        {label ? (
          <label
            htmlFor={inputId}
            className="mb-2 block text-[14px] font-[450] text-[var(--text-primary)]"
          >
            {label}
          </label>
        ) : null}
        <select
          ref={ref}
          id={inputId}
          className={cn(
            'h-12 w-full rounded-[16px] border border-[var(--border-subtle)] bg-[var(--bg-input)] px-4 text-[15px] text-[var(--text-primary)] transition-colors duration-180 focus:border-[var(--text-primary)] focus:outline-none',
            className,
          )}
          {...props}
        >
          {children}
        </select>
        {error ? (
          <p className="mt-1.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : hint ? (
          <p className="mt-1.5 text-[13px] text-[var(--text-secondary)]">{hint}</p>
        ) : null}
      </div>
    );
  },
);
Select.displayName = 'Select';

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  description?: string;
}

export function Toggle({ checked, onChange, label, description }: ToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-[15px] font-[450] text-[var(--text-primary)]">{label}</p>
        {description ? (
          <p className="mt-0.5 text-[14px] text-[var(--text-secondary)]">{description}</p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition-colors duration-200 cursor-pointer',
          checked ? 'bg-[var(--bg-inverse)]' : 'bg-[var(--border-strong)]',
        )}
      >
        <span
          className={cn(
            'block h-5 w-5 rounded-full bg-[var(--bg-card-elevated)] transition-transform duration-200',
            checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
          )}
        />
      </button>
    </div>
  );
}
