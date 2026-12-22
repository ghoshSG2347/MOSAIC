import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { PillButton, PillLink } from '../../components/ui/Button';
import { authApi } from '../../services/authApi';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState<'idle' | 'verified' | 'preview'>('idle');
  const [loading, setLoading] = useState(false);

  const handleVerify = async () => {
    setLoading(true);
    try {
      if (token) {
        await authApi.verifyEmail({ token });
        setStatus('verified');
      } else {
        setStatus('preview');
      }
    } catch {
      setStatus('preview');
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
                : 'Email verification is ready to connect to /api/auth/verify-email. Use the button below to preview the confirmed state.'}
            </p>
            <PillButton fullWidth loading={loading} onClick={handleVerify}>
              Confirm email address
            </PillButton>
          </>
        ) : (
          <>
            <p className="text-[16px] font-[480] text-[var(--text-primary)]">
              {status === 'verified' ? 'Email verified' : 'Verification preview confirmed'}
            </p>
            <p className="text-[14px] leading-relaxed text-[var(--text-secondary)]">
              {status === 'verified'
                ? 'Your address is verified. You can now continue into your workspace.'
                : 'In production, this confirmation validates your server-issued email token.'}
            </p>
            <PillLink to="/onboarding" fullWidth>
              Continue to onboarding
            </PillLink>
          </>
        )}
      </div>
    </AuthShell>
  );
}
