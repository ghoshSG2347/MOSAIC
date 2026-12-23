import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { SurfaceCard } from '../../components/ui/Card';
import { PillButton } from '../../components/ui/Button';
import { Input, PasswordInput, Select, Toggle } from '../../components/ui/Input';
import { ConfirmDialog } from '../../components/ui/Modal';
import { PlanSelectionModal } from '../../components/modals/PlanSelectionModal';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useToast } from '../../context/ToastContext';
import { authApi } from '../../services/authApi';
import { cn } from '../../utils/cn';
import { UsagePanel } from '../../components/workspace/UsagePanel';
import type { DifficultyPreference, ExplanationStyle, LayoutDensity, ThemeMode } from '../../types';

const SECTIONS = [
  { id: 'account', label: 'Account' },
  { id: 'security', label: 'Security' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'appearance', label: 'Appearance' },
  { id: 'learning', label: 'Learning preferences' },
  { id: 'subscription', label: 'Subscription' },
  { id: 'usage', label: 'Usage & limits' },
  { id: 'privacy', label: 'Privacy & data' },
] as const;

type SettingsTab = (typeof SECTIONS)[number]['id'];

export function SettingsPage() {
  const [active, setActive] = useState<SettingsTab>('account');
  const { user, updateProfile, logoutAll, deleteAccountDemo, refreshSession } = useAuth();
  const { theme, density, setTheme, setDensity } = useTheme();
  const { preferences, updatePreferences, clearAllSpacesForEmptyDemo } =
    useWorkspace();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [accountName, setAccountName] = useState(user?.fullName || '');
  const [savingAccount, setSavingAccount] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [confirmLogoutAllOpen, setConfirmLogoutAllOpen] = useState(false);
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [draftLang, setDraftLang] = useState(preferences.language);
  const [draftStyle, setDraftStyle] = useState<ExplanationStyle>(preferences.explanationStyle);
  const [draftDiff, setDraftDiff] = useState<DifficultyPreference>(preferences.preferredDifficulty);

  useEffect(() => {
    setAccountName(user?.fullName || '');
  }, [user?.id, user?.fullName]);

  useEffect(() => {
    setDraftLang(preferences.language);
    setDraftStyle(preferences.explanationStyle);
    setDraftDiff(preferences.preferredDifficulty);
  }, [preferences.language, preferences.explanationStyle, preferences.preferredDifficulty]);

  const persistPrefs = async (patch: Parameters<typeof updatePreferences>[0], successMsg?: string) => {
    try {
      await updatePreferences(patch);
      if (successMsg) showToast(successMsg, { tone: 'success' });
    } catch (err) {
      showToast('Could not save preferences', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    }
  };

  const handleSaveAccount = async () => {
    const cleaned = accountName.trim();
    if (cleaned.length < 2) {
      showToast('Full name must be at least 2 characters.', { tone: 'error' });
      return;
    }
    setSavingAccount(true);
    const res = await updateProfile({ fullName: cleaned });
    setSavingAccount(false);
    if (res.ok) {
      showToast('Account details saved', { tone: 'success' });
    } else {
      showToast('Could not save account details', { description: res.error, tone: 'error' });
    }
  };

  const handleChangePassword = async () => {
    if (!currentPwd || newPwd.length < 8) {
      showToast('Enter your current password and a new password (min 8 chars).', {
        tone: 'error',
      });
      return;
    }
    setSavingPwd(true);
    try {
      const res = await authApi.changePassword({
        currentPassword: currentPwd,
        newPassword: newPwd,
      });
      setCurrentPwd('');
      setNewPwd('');
      showToast('Password updated', { description: res.message, tone: 'success' });
    } catch (err) {
      showToast('Could not update password', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const data = await authApi.exportAccountData();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mosaic-account-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('Account data exported', { tone: 'success' });
    } catch (err) {
      showToast('Could not export account data', {
        description: err instanceof Error ? err.message : 'Please try again.',
        tone: 'error',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <WorkspaceLayout
      title="Settings"
      subtitle="Manage your account, security, appearance, and learning preferences."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <nav
          aria-label="Settings sections"
          className="flex gap-1 overflow-x-auto no-scrollbar lg:col-span-3 lg:flex-col"
        >
          {SECTIONS.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActive(sec.id)}
              className={cn(
                'shrink-0 rounded-[12px] px-3.5 py-2.5 text-left text-[14px] transition-colors cursor-pointer whitespace-nowrap',
                active === sec.id
                  ? 'bg-[var(--bg-active)] font-[500] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]',
              )}
            >
              {sec.label}
            </button>
          ))}
        </nav>

        <div className="lg:col-span-9 animate-page-in" key={active}>
          {active === 'account' && (
            <SurfaceCard padding="lg" className="space-y-5">
              <h2 className="font-serif text-[26px] font-normal">Account</h2>
              <Input
                id="set-name"
                label="Full name"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
              />
              <Input
                id="set-email"
                label="Email address"
                type="email"
                value={user?.email || ''}
                disabled
                hint="Email changes require re-verification and are not enabled yet."
              />
              <div className="pt-2">
                <PillButton
                  size="sm"
                  loading={savingAccount}
                  onClick={() => void handleSaveAccount()}
                >
                  Save account details
                </PillButton>
              </div>
            </SurfaceCard>
          )}

          {active === 'security' && (
            <SurfaceCard padding="lg" className="space-y-6">
              <div>
                <h2 className="font-serif text-[26px] font-normal">Security</h2>
                <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                  Sessions use server-side HttpOnly cookies backed by PostgreSQL.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <PasswordInput
                  id="pwd-cur"
                  label="Current password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                />
                <PasswordInput
                  id="pwd-new"
                  label="New password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                />
              </div>
              <PillButton
                size="sm"
                loading={savingPwd}
                onClick={() => void handleChangePassword()}
              >
                Update password
              </PillButton>
              <div className="border-t border-[var(--border-subtle)] pt-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[15px] font-[480]">Active sessions</p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Sessions are stored server-side in PostgreSQL.
                  </p>
                </div>
                <PillButton
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmLogoutAllOpen(true)}
                >
                  Sign out of all devices
                </PillButton>
              </div>
            </SurfaceCard>
          )}

          {active === 'notifications' && (
            <SurfaceCard padding="lg">
              <h2 className="font-serif text-[26px] font-normal">Notifications</h2>
              <div className="mt-4 divide-y divide-[var(--border-subtle)]">
                <Toggle
                  checked={preferences.notifications.learningReminders}
                  onChange={(val) =>
                    void persistPrefs({
                      notifications: { ...preferences.notifications, learningReminders: val },
                    })
                  }
                  label="Learning reminders"
                  description="Gentle nudges to revisit concepts needing practice."
                />
                <Toggle
                  checked={preferences.notifications.progressUpdates}
                  onChange={(val) =>
                    void persistPrefs({
                      notifications: { ...preferences.notifications, progressUpdates: val },
                    })
                  }
                  label="Progress updates"
                  description="Periodic reflections on demonstrated skills."
                />
                <Toggle
                  checked={preferences.notifications.productAnnouncements}
                  onChange={(val) =>
                    void persistPrefs({
                      notifications: { ...preferences.notifications, productAnnouncements: val },
                    })
                  }
                  label="Product announcements"
                  description="Occasional updates on new interactive environments."
                />
                <Toggle
                  checked={preferences.notifications.securityAlerts}
                  onChange={(val) =>
                    void persistPrefs({
                      notifications: { ...preferences.notifications, securityAlerts: val },
                    })
                  }
                  label="Security alerts"
                  description="Important notices about sign-ins and password resets."
                />
              </div>
            </SurfaceCard>
          )}

          {active === 'appearance' && (
            <SurfaceCard padding="lg" className="space-y-6">
              <h2 className="font-serif text-[26px] font-normal">Appearance</h2>
              <div>
                <p className="mb-3 text-[14px] font-[450]">Theme</p>
                <div className="flex flex-wrap gap-2">
                  {(['light', 'dark', 'system'] as ThemeMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setTheme(mode);
                        void persistPrefs({ theme: mode });
                      }}
                      className={cn(
                        'rounded-full px-5 py-2 text-[14px] capitalize cursor-pointer transition-colors',
                        theme === mode
                          ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)] font-[450]'
                          : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-3 text-[14px] font-[450]">Layout density</p>
                <div className="flex flex-wrap gap-2">
                  {(['comfortable', 'compact'] as LayoutDensity[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDensity(d);
                        void persistPrefs({ density: d });
                      }}
                      className={cn(
                        'rounded-full px-5 py-2 text-[14px] capitalize cursor-pointer transition-colors',
                        density === d
                          ? 'bg-[var(--bg-inverse)] text-[var(--text-inverse)] font-[450]'
                          : 'bg-[var(--bg-card-neutral)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]',
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </SurfaceCard>
          )}

          {active === 'learning' && (
            <SurfaceCard padding="lg" className="space-y-5">
              <h2 className="font-serif text-[26px] font-normal">Learning preferences</h2>
              <Select
                id="pref-lang"
                label="Language"
                value={draftLang}
                onChange={(e) => setDraftLang(e.target.value)}
              >
                <option value="English">English</option>
                <option value="Français">Français</option>
                <option value="Español">Español</option>
                <option value="Deutsch">Deutsch</option>
              </Select>
              <Select
                id="pref-style"
                label="Default explanation style"
                value={draftStyle}
                onChange={(e) => setDraftStyle(e.target.value as ExplanationStyle)}
              >
                <option value="intuition-first">Intuition first</option>
                <option value="example-led">Example led</option>
                <option value="structured">Structured & sequential</option>
                <option value="concise">Concise & direct</option>
              </Select>
              <Select
                id="pref-diff"
                label="Preferred difficulty"
                value={draftDiff}
                onChange={(e) => setDraftDiff(e.target.value as DifficultyPreference)}
              >
                <option value="foundational">Foundational</option>
                <option value="balanced">Balanced</option>
                <option value="challenging">Challenging</option>
              </Select>
              <PillButton
                size="sm"
                loading={savingPrefs}
                onClick={async () => {
                  setSavingPrefs(true);
                  await persistPrefs(
                    {
                      language: draftLang,
                      explanationStyle: draftStyle,
                      preferredDifficulty: draftDiff,
                    },
                    'Learning preferences saved',
                  );
                  setSavingPrefs(false);
                }}
              >
                Save preferences
              </PillButton>
            </SurfaceCard>
          )}

          {active === 'subscription' && (
            <SurfaceCard padding="lg" className="space-y-5">
              <h2 className="font-serif text-[26px] font-normal">Subscription</h2>
              <div className="rounded-[18px] bg-[var(--bg-card-neutral)] p-5">
                <p className="text-[12px] uppercase tracking-[0.06em] text-[var(--text-tertiary)]">
                  Current plan
                </p>
                <p className="mt-1 font-serif text-[28px] font-normal capitalize">
                  {user?.plan || 'Free'}
                </p>
                <p className="mt-2 text-[14px] text-[var(--text-secondary)]">
                  Payments for Plus and Team plans are coming soon. You can review available plans
                  anytime.
                </p>
                <div className="mt-4">
                  <PillButton variant="ghost" size="sm" onClick={() => setPlanModalOpen(true)}>
                    View plans
                  </PillButton>
                </div>
              </div>
              <PlanSelectionModal
                open={planModalOpen}
                onClose={() => setPlanModalOpen(false)}
                onSelected={() => {
                  void refreshSession();
                }}
              />
            </SurfaceCard>
          )}

          {active === 'usage' && <UsagePanel />}

          {active === 'privacy' && (
            <SurfaceCard padding="lg" className="space-y-6">
              <h2 className="font-serif text-[26px] font-normal">Privacy & data</h2>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                <div>
                  <p className="text-[15px] font-[480]">Export account data</p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Download a JSON copy of your profile, preferences, Learning Spaces, and activity.
                  </p>
                </div>
                <PillButton
                  variant="subtle"
                  size="sm"
                  loading={exporting}
                  onClick={() => void handleExport()}
                >
                  Export JSON
                </PillButton>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
                <div>
                  <p className="text-[15px] font-[480]">Delete all Learning Spaces</p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Permanently remove all Learning Spaces owned by your account.
                  </p>
                </div>
                <PillButton
                  variant="subtle"
                  size="sm"
                  onClick={() => setConfirmClearOpen(true)}
                >
                  Clear spaces
                </PillButton>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[15px] font-[480]">Delete account</p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Permanently deletes your account and all saved data from PostgreSQL.
                  </p>
                </div>
                <PillButton
                  variant="danger"
                  size="sm"
                  onClick={() => setConfirmDeleteOpen(true)}
                >
                  Delete account
                </PillButton>
              </div>
            </SurfaceCard>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        onConfirm={async () => {
          try {
            await clearAllSpacesForEmptyDemo();
            showToast('All Learning Spaces deleted');
          } catch (err) {
            showToast('Could not clear spaces', {
              description: err instanceof Error ? err.message : 'Please try again.',
              tone: 'error',
            });
          }
        }}
        title="Delete all your Learning Spaces?"
        description="This permanently deletes every Learning Space, attempt, and assessment owned by your account."
        confirmLabel="Delete all spaces"
        destructive
      />

      <ConfirmDialog
        open={confirmLogoutAllOpen}
        onClose={() => setConfirmLogoutAllOpen(false)}
        onConfirm={async () => {
          await logoutAll();
          navigate('/login');
        }}
        title="Sign out of all devices?"
        description="This revokes all active server-side sessions for your account and signs you out."
        confirmLabel="Sign out everywhere"
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          try {
            await deleteAccountDemo();
            navigate('/');
          } catch (err) {
            showToast('Could not delete account', {
              description: err instanceof Error ? err.message : 'Please try again.',
              tone: 'error',
            });
          }
        }}
        title="Delete your account?"
        description="This permanently deletes your account, sessions, Learning Spaces, progress, and settings from PostgreSQL. This cannot be undone."
        confirmLabel="Delete account"
        destructive
      />
    </WorkspaceLayout>
  );
}
