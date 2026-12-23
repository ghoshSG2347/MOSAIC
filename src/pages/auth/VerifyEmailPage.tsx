import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { PillButton, PillLink } from '../../components/ui/Button';
import { authApi } from '../../services/authApi';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState<'idle' | 'verified'>('idle');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    if (!token) {
      setError('This verification link is missing its token. Open the link from your email.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await authApi.verifyEmail({ token });
      setStatus('verified');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify this email address.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Verify your email."
      subtitle="Confirming your address keeps password resets and account alerts reliable."
      footer={
        <Link to="/login" className="text-[var(--text-primary)] underline underline-offset-4">
          Return to log in
        </Link>
      }
    >
      <div className="space-y-5">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--bg-card-elevated)] border border-[var(--border-subtle)]">
          <MailCheck className="h-5 w-5 text-[var(--text-primary)]" />
        </div>
        {status === 'idle' ? (
          <>
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {token
                ? 'Click below to confirm your verification token with the MOSAIC backend.'
                : 'Open the verification link sent to your email to confirm your address.'}
            </p>
            <PillButton fullWidth loading={loading} onClick={handleVerify}>
              Confirm email address
            </PillButton>
          </>
        ) : (
          <>
            <p className="text-[16px] font-[480] text-[var(--text-primary)]">
              Email verified
            </p>
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {status === 'verified'
                ? 'Your address is verified. You can now continue into your workspace.'
                : ''}
            </p>
            <PillLink to="/onboarding" fullWidth>
              Continue to onboarding
            </PillLink>
          </>
        )}
        {error ? <p className="text-[13px] text-[var(--color-sienna-brown)]" role="alert">{error}</p> : null}
      </div>
    </AuthShell>
  );
}
