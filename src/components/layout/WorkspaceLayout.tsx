import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Layers,
  Compass,
  TrendingUp,
  User,
  Settings,
  HelpCircle,
  Menu,
  X,
  LogOut,
  Plus,
} from 'lucide-react';
import { Logo } from '../ui/Logo';
import { Avatar } from '../ui/Avatar';
import { PillLink } from '../ui/Button';
import { PlanSelectionModal } from '../modals/PlanSelectionModal';
import { useAuth } from '../../context/AuthContext';
import { plansApi } from '../../services/plansApi';
import { cn } from '../../utils/cn';

const MAIN_NAV = [
  { label: 'Home', to: '/app', icon: Home, end: true },
  { label: 'My Learning Spaces', to: '/app/learning-spaces', icon: Layers, end: false },
  { label: 'Explore', to: '/app/explore', icon: Compass, end: false },
  { label: 'Progress', to: '/app/progress', icon: TrendingUp, end: false },
];

const SECONDARY_NAV = [
  { label: 'Profile', to: '/app/profile', icon: User, end: false },
  { label: 'Settings', to: '/app/settings', icon: Settings, end: false },
  { label: 'Help & Support', to: '/app/help', icon: HelpCircle, end: false },
];

const planLabel: Record<string, string> = {
  free: 'Free plan',
  plus: 'Plus plan',
  pro: 'Pro plan',
  teams: 'Teams / Education',
};

export function WorkspaceLayout({
  title,
  subtitle,
  headerAction,
  children,
}: {
  title?: string;
  subtitle?: string;
  headerAction?: ReactNode;
  children: ReactNode;
}) {
  const { user, logout, refreshSession } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  useEffect(() => {
    if (!user?.id) {
      setPlanModalOpen(false);
      return;
    }
    if (!user.planModalDismissed) {
      setPlanModalOpen(true);
    } else {
      setPlanModalOpen(false);
    }
  }, [user?.id, user?.planModalDismissed]);

  const handleClosePlanModal = () => {
    setPlanModalOpen(false);
    if (user?.id && !user.planModalDismissed) {
      void plansApi
        .dismiss()
        .then(() => refreshSession())
        .catch(() => {
          // Non-fatal; server remains source of truth on next load
        });
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const renderNavLinks = (onClick?: () => void) => (
    <div className="flex flex-1 flex-col justify-between gap-6">
      <div className="space-y-6">
        <p className="px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-tertiary)]">Workspace</p>
        <nav className="space-y-1" aria-label="Workspace navigation">
          {MAIN_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onClick}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-[14px] transition-colors',
                    isActive
                      ? 'bg-[var(--bg-active)] font-[500] text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border-subtle)] pt-5">
          <p className="mb-2 px-3 text-[10px] font-medium uppercase tracking-[0.16em] text-[var(--text-tertiary)]">Your account</p>
          <nav className="space-y-1" aria-label="Account navigation">
            {SECONDARY_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onClick={onClick}
                  className={({ isActive }) =>
                    cn(
                      'flex items-center gap-3 rounded-[14px] px-3 py-2.5 text-[14px] transition-colors',
                      isActive
                        ? 'bg-[var(--bg-active)] font-[500] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom user summary */}
      <div className="border-t border-[var(--border-subtle)] pt-4">
        <div className="flex items-center gap-3 rounded-[14px] p-2">
          <Avatar name={user?.fullName || 'Learner'} size="sm" tone="ink" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[14px] font-[480] text-[var(--text-primary)]">
              {user?.fullName || 'Learner'}
            </p>
            <p className="truncate text-[12px] text-[var(--text-tertiary)]">
              {planLabel[user?.plan || 'free']}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-full p-2 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mosaic-workspace min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:flex">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex lg:w-[256px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border-subtle)] lg:bg-[var(--bg-section-alt)] lg:sticky lg:top-0 lg:h-screen lg:px-4 lg:py-5">
        <Link to="/" className="mb-7 inline-flex px-2" aria-label="MOSAIC landing page">
          <Logo size="sm" />
        </Link>
        {renderNavLinks()}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#17191c]/35 backdrop-blur-[2px]"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-[276px] max-w-[82vw] flex-col bg-[var(--bg-canvas)] px-4 py-5 border-r border-[var(--border-subtle)] animate-page-in">
            <div className="mb-6 flex items-center justify-between px-2">
              <Logo size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close sidebar"
                className="rounded-full p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNavLinks(() => setDrawerOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Quiet top bar */}
        <header className="workspace-topbar sticky top-0 z-30 flex h-[60px] items-center justify-between gap-4 border-b border-[var(--border-subtle)] bg-[var(--bg-canvas)]/92 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-full p-2 text-[var(--text-primary)] hover:bg-[var(--bg-hover)] lg:hidden cursor-pointer"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="lg:hidden">
              <Logo size="sm" />
            </Link>
            {title ? (
              <p className="hidden truncate text-[14px] font-[450] text-[var(--text-secondary)] lg:block">
                {title}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2.5">
            <PillLink to="/app/learning-spaces?new=1" variant="subtle" size="sm">
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New space</span>
            </PillLink>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1160px] flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-9 animate-page-in">
          {(title || headerAction) && (
            <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
              <div>
                {title ? (
                  <h1 className="font-serif text-[34px] sm:text-[42px] font-normal leading-[1.15] tracking-[-0.015em] text-[var(--text-primary)]">
                    {title}
                  </h1>
                ) : null}
                {subtitle ? (
                  <p className="mt-2 max-w-2xl text-[15px] sm:text-[16px] leading-relaxed text-[var(--text-secondary)]">
                    {subtitle}
                  </p>
                ) : null}
              </div>
              {headerAction}
            </div>
          )}
          {children}
        </main>
      </div>
      <PlanSelectionModal
        open={planModalOpen}
        onClose={handleClosePlanModal}
        onSelected={() => {
          void refreshSession();
        }}
      />
    </div>
  );
}
