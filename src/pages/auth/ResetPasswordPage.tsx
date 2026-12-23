import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { PasswordInput } from '../../components/ui/Input';
import { PillButton, PillLink } from '../../components/ui/Button';
import { authApi } from '../../services/authApi';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Use at least 8 characters for your new password.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (!token) {
      setError('This reset link is missing or invalid. Request a new link to continue.');
      return;
    }
    setSubmitting(true);
    try {
      await authApi.resetPassword({ token, newPassword: password });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Choose a new password."
      subtitle="Pick a strong password you don’t reuse elsewhere."
      footer={
        <Link to="/login" className="text-[var(--text-primary)] underline underline-offset-4">
          Back to log in
        </Link>
      }
    >
      {done ? (
        <div className="space-y-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)]">
            <Check className="h-4 w-4 text-[var(--text-primary)]" />
          </div>
          <p className="text-[16px] font-[480] text-[var(--text-primary)]">
            Password updated
          </p>
          <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
            Your password was updated by the MOSAIC backend. Log in with your new password.
          </p>
          <PillLink to="/login" fullWidth>
            Continue to log in
          </PillLink>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <PasswordInput
            id="reset-password"
            label="New password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordInput
            id="reset-confirm"
            label="Confirm new password"
            placeholder="Repeat new password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          {error ? (
            <p className="text-[13px] text-[var(--color-sienna-brown)]" role="alert">
              {error}
            </p>
          ) : null}
          <PillButton type="submit" fullWidth loading={submitting}>
            Update password
          </PillButton>
        </form>
      )}
    </AuthShell>
  );
}
