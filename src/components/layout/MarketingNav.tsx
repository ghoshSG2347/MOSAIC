import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { PillLink } from '../ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useScrollProgress } from '../../hooks/useScrollProgress';
import { cn } from '../../utils/cn';

const NAV_ITEMS = [
  { label: 'Product', href: '/#product' },
  { label: 'How it works', href: '/#how-it-works' },
  { label: 'Learning Spaces', href: '/#learning-spaces' },
  { label: 'Pricing', href: '/#pricing' },
];

export function MarketingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useAuth();
  const location = useLocation();
  const progress = useScrollProgress();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.hash]);

  return (
    <header
      className={cn(
        'fixed inset-x-0 top-0 z-40 transition-all duration-200',
        scrolled || mobileOpen
          ? 'bg-[var(--bg-canvas)]/88 backdrop-blur-md border-b border-[var(--border-subtle)]/70'
          : 'bg-transparent',
      )}
    >
      {/* Subtle scroll progress hairline */}
      <div
        className="h-[1.5px] bg-[var(--text-primary)]/45 transition-[width] duration-75"
        style={{ width: `${progress * 100}%` }}
        aria-hidden="true"
      />
      <div className="mosaic-container flex h-[68px] items-center justify-between gap-4">
        <Link to="/" className="shrink-0" aria-label="MOSAIC home">
          <Logo />
        </Link>

        {/* Centre nav links (desktop) */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="text-[15px] font-[400] text-[var(--text-primary)] transition-opacity hover:opacity-65"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Right actions (desktop) */}
        <div className="hidden md:flex items-center gap-5">
          {user ? (
            <PillLink to="/app" variant="filled" size="sm">
              Open workspace
            </PillLink>
          ) : (
            <>
              <Link
                to="/login"
                className="text-[15px] font-[430] text-[var(--text-primary)] transition-opacity hover:opacity-65"
              >
                Log in
              </Link>
              <PillLink to="/signup" variant="filled" size="sm">
                Get started
              </PillLink>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          className="inline-flex md:hidden items-center justify-center rounded-full p-2 text-[var(--text-primary)] hover:bg-[var(--bg-hover)] cursor-pointer"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile expandable panel */}
      {mobileOpen ? (
        <div className="md:hidden border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-5 pb-6 pt-4 animate-page-in">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-[12px] px-3 py-3 text-[16px] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="mt-5 flex flex-col gap-2.5 border-t border-[var(--border-subtle)] pt-5">
            {user ? (
              <PillLink to="/app" variant="filled" size="md" fullWidth>
                Open workspace
              </PillLink>
            ) : (
              <>
                <PillLink to="/signup" variant="filled" size="md" fullWidth>
                  Get started
                </PillLink>
                <PillLink to="/login" variant="ghost" size="md" fullWidth>
                  Log in
                </PillLink>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}
