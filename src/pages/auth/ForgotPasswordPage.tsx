import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { Input } from '../../components/ui/Input';
import { PillButton, PillLink } from '../../components/ui/Button';
import { authApi } from '../../services/authApi';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await authApi.forgotPassword({ email: email.trim() });
    } catch {
      // Demo preview gracefully explains email delivery requires backend
    } finally {
      setSubmitting(false);
      setSubmitted(true);
    }
  };

  return (
    <AuthShell
      title="Reset password."
      subtitle="Enter your email address and we’ll prepare a reset link."
      footer={
        <Link to="/login" className="text-[var(--text-primary)] underline underline-offset-4">
          Return to log in
        </Link>
      }
    >
      {submitted ? (
        <div className="space-y-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)]">
            <Check className="h-4 w-4 text-[var(--text-primary)]" />
          </div>
          <p className="text-[16px] font-[480] text-[var(--text-primary)]">
            Request recorded
          </p>
          <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
            If an account matches <span className="text-[var(--text-primary)]">{email}</span>, a
            reset link will be sent once email delivery is connected on the FastAPI backend.
          </p>
          <PillLink to="/reset-password" variant="ghost" fullWidth size="sm">
            Preview reset-password screen
          </PillLink>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            id="forgot-email"
            label="Email address"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          {error ? (
            <p className="text-[13px] text-[var(--color-sienna-brown)]" role="alert">
              {error}
            </p>
          ) : null}
          <PillButton type="submit" fullWidth loading={submitting}>
            Send reset link
          </PillButton>
        </form>
      )}
    </AuthShell>
  );
}
