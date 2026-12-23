import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell } from './AuthShell';
import { Input, PasswordInput } from '../../components/ui/Input';
import { PillButton } from '../../components/ui/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { normalizeErrorMessage } from '../../services/api';

type SignupField = 'fullName' | 'email' | 'password' | 'confirmPassword' | 'terms';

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
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<SignupField, string>>>({});
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    const nextErrors: Partial<Record<SignupField, string>> = {};

    if (fullName.trim().length < 2) nextErrors.fullName = 'Enter your name (at least 2 characters).';
    else if (fullName.trim().length > 120) nextErrors.fullName = 'Name must be 120 characters or fewer.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = 'Please enter a valid email address.';
    else if (email.trim().length > 320) nextErrors.email = 'Email address must be 320 characters or fewer.';
    if (password.length < 8 || password.trim() === '') nextErrors.password = 'Choose a password of at least 8 characters.';
    else if (password.length > 128) nextErrors.password = 'Password must be 128 characters or fewer.';
    if (password !== confirmPassword) nextErrors.confirmPassword = 'Passwords do not match.';
    if (!acceptedTerms) nextErrors.terms = 'Please accept the terms to continue.';
    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      return;
    }

    setSubmitting(true);
    let result;
    try {
      result = await register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      });
    } catch (err) {
      setError(normalizeErrorMessage(err, 'Could not create your account right now.'));
      return;
    } finally {
      setSubmitting(false);
    }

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
          error={fieldErrors.fullName}
          onChange={(e) => { setFullName(e.target.value); setFieldErrors((prev) => ({ ...prev, fullName: undefined })); }}
        />
        <Input
          id="signup-email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={email}
          error={fieldErrors.email}
          onChange={(e) => { setEmail(e.target.value); setFieldErrors((prev) => ({ ...prev, email: undefined })); }}
        />
        <PasswordInput
          id="signup-password"
          label="Password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          value={password}
          error={fieldErrors.password}
          onChange={(e) => { setPassword(e.target.value); setFieldErrors((prev) => ({ ...prev, password: undefined })); }}
        />
        <PasswordInput
          id="signup-confirm"
          label="Confirm password"
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(e) => { setConfirmPassword(e.target.value); setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined })); }}
        />

        <div>
        <label className="flex min-w-0 items-start gap-2.5 pt-1 text-[13px] leading-relaxed text-[var(--text-secondary)] cursor-pointer">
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
        {fieldErrors.terms ? <p className="mt-1.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">{fieldErrors.terms}</p> : null}
        </div>

        {error ? (
          <p className="rounded-[12px] bg-[var(--color-blush-peach)]/55 px-3.5 py-2.5 text-[13px] text-[var(--color-sienna-brown)]" role="alert">
            {normalizeErrorMessage(error, 'Could not create your account right now.')}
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
