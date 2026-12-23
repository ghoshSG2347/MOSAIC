import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/ui/Logo';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col">
      <header className="px-6 py-5 sm:px-10">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between">
          <Link to="/" aria-label="MOSAIC home">
            <Logo size="sm" />
          </Link>
          <Link
            to="/"
            className="text-[14px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
          >
            Back to overview
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-7 sm:items-center sm:px-5 sm:py-16">
        <div className="min-w-0 w-full max-w-[440px] animate-page-in">
          <h1 className="font-serif text-[36px] sm:text-[42px] font-normal leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[var(--text-secondary)]">
            {subtitle}
          </p>

          <div className="mt-6 rounded-[24px] bg-[var(--bg-section-alt)] border border-[var(--border-subtle)] p-5 sm:mt-8 sm:p-8">
            {children}
          </div>

          {footer ? (
            <div className="mt-6 text-center text-[14px] text-[var(--text-secondary)]">
              {footer}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
