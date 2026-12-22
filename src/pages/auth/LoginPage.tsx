import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { Input, PasswordInput } from '../../components/ui/Input';
import { PillButton } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function LoginPage() {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/app';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Enter your password (at least 6 characters).');
      return;
    }

    setSubmitting(true);
    const result = await login({ email: email.trim(), password });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error || 'Could not sign in.');
      return;
    }

    showToast('Welcome back to MOSAIC', { tone: 'success' });
    navigate(redirectTo, { replace: true });
  };

  return (
    <AuthShell
      title="Welcome back."
      subtitle="Continue inside your Learning Spaces."
      footer={
        <>
          New to MOSAIC?{' '}
          <Link to="/signup" className="font-[480] text-[var(--text-primary)] underline underline-offset-4">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="login-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div>
          <PasswordInput
            id="login-password"
            label="Password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error ? (
          <p className="rounded-[12px] bg-[var(--color-blush-peach)]/55 px-3.5 py-2.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="pt-2">
          <PillButton type="submit" fullWidth loading={submitting} disabled={submitting}>
            Log in
          </PillButton>
        </div>
      </form>
      <p className="mt-5 text-[12px] leading-relaxed text-[var(--text-tertiary)]">
        Authentication uses secure HTTP-only server-side session cookies. No passwords or session
        tokens are stored in localStorage.
      </p>
    </AuthShell>
  );
}
