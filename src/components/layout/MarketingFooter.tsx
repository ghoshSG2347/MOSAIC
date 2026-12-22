import { Link } from 'react-router-dom';
import { Logo } from '../ui/Logo';

const FOOTER_COLUMNS = [
  {
    heading: 'Product',
    links: [
      { label: 'Overview', to: '/#product' },
      { label: 'Learning journey', to: '/#how-it-works' },
      { label: 'Learning Spaces', to: '/#learning-spaces' },
      { label: 'Pricing', to: '/#pricing' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'How it adapts', to: '/#subjects' },
      { label: 'FAQ', to: '/#faq' },
      { label: 'Help & Support', to: '/app/help' },
      { label: 'Explore subjects', to: '/app/explore' },
    ],
  },
  {
    heading: 'Account',
    links: [
      { label: 'Log in', to: '/login' },
      { label: 'Create account', to: '/signup' },
      { label: 'Reset password', to: '/forgot-password' },
      { label: 'Onboarding', to: '/onboarding' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy notice', to: '/#faq' },
      { label: 'Terms of use', to: '/#faq' },
      { label: 'Security & sessions', to: '/#faq' },
    ],
  },
];

export function MarketingFooter() {
  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-16 md:py-20">
      <div className="mosaic-container">
        <div className="grid gap-12 md:grid-cols-12">
          <div className="md:col-span-4">
            <Logo />
            <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-[var(--text-secondary)]">
              Learn by interacting, not just consuming. An adaptive environment built for
              understanding and independent problem-solving.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-8">
            {FOOTER_COLUMNS.map((col) => (
              <div key={col.heading}>
                <p className="text-[13px] font-[500] text-[var(--text-primary)]">{col.heading}</p>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      {link.to.startsWith('/#') ? (
                        <a
                          href={link.to}
                          className="text-[14px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                        >
                          {link.label}
                        </a>
                      ) : (
                        <Link
                          to={link.to}
                          className="text-[14px] text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                        >
                          {link.label}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border-subtle)] pt-6 text-[13px] text-[var(--text-tertiary)]">
          <span>© 2026 MOSAIC. Frontend preview build.</span>
          <span>Prepared for FastAPI + Neon PostgreSQL session authentication.</span>
        </div>
      </div>
    </footer>
  );
}
