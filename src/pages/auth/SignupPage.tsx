import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { Input, PasswordInput } from '../../components/ui/Input';
import { PillButton } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function SignupPage() {
  const { register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Choose a password of at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please confirm acceptance of the terms to continue.');
      return;
    }

    setSubmitting(true);
    const result = await register({
      fullName: fullName.trim(),
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (!result.ok) {
      setError(result.error || 'Could not create your account.');
      return;
    }

    showToast('Account created', {
      description: 'Let’s set up your first Learning Space.',
      tone: 'success',
    });
    navigate('/onboarding', { replace: true });
  };

  return (
    <AuthShell
      title="Begin your journey."
      subtitle="Create your account to build personalised Learning Spaces."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-[480] text-[var(--text-primary)] underline underline-offset-4">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          id="signup-name"
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Input
          id="signup-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <PasswordInput
          id="signup-password"
          label="Password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <PasswordInput
          id="signup-confirm"
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
        />

        <label className="flex items-start gap-2.5 pt-1 text-[13px] leading-snug text-[var(--text-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded accent-[#17191c]"
          />
          <span>
            I agree to the terms of use. My account will be stored securely in MOSAIC’s PostgreSQL
            database with HTTP-only session cookies.
          </span>
        </label>

        {error ? (
          <p className="rounded-[12px] bg-[var(--color-blush-peach)]/55 px-3.5 py-2.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {error}
          </p>
        ) : null}

        <div className="pt-2">
          <PillButton type="submit" fullWidth loading={submitting} disabled={submitting}>
            Create account
          </PillButton>
        </div>
      </form>
    </AuthShell>
  );
}
