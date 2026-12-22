import { useEffect, useState, type FormEvent } from 'react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { NeutralCard, SurfaceCard } from '../../components/ui/Card';
import { Avatar } from '../../components/ui/Avatar';
import { PillButton } from '../../components/ui/Button';
import { Input, Textarea } from '../../components/ui/Input';
import { GhostTag } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [editing, setEditing] = useState(false);
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [username, setUsername] = useState(user?.username || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [interestsText, setInterestsText] = useState((user?.interests || []).join(', '));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFullName(user?.fullName || '');
    setUsername(user?.username || '');
    setBio(user?.bio || '');
    setInterestsText((user?.interests || []).join(', '));
    setEditing(false);
  }, [user?.id, user?.fullName, user?.username, user?.bio, user?.interests]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateProfile({
      fullName: fullName.trim() || user?.fullName,
      username: username.trim(),
      bio: bio.trim(),
      interests: interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(false);
      showToast('Profile updated', {
        description: 'Saved to your account.',
        tone: 'success',
      });
    } else {
      showToast('Could not save profile', { description: res.error, tone: 'error' });
    }
  };

  return (
    <WorkspaceLayout
      title="Profile"
      subtitle="Your learner identity and areas of curiosity."
      headerAction={
        !editing ? (
          <PillButton variant="ghost" onClick={() => setEditing(true)}>
            Edit profile
          </PillButton>
        ) : null
      }
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <NeutralCard padding="lg" className="lg:col-span-4 flex flex-col items-start">
          <Avatar name={user?.fullName || 'Learner'} size="lg" tone="ink" />
          <h2 className="mt-4 font-serif text-[28px] font-normal text-[var(--text-primary)]">
            {user?.fullName}
          </h2>
          <p className="text-[14px] text-[var(--text-secondary)]">
            {user?.username ? `@${user.username}` : user?.email}
          </p>
          <div className="mt-6 w-full space-y-3 border-t border-[var(--border-strong)]/60 pt-5 text-[14px]">
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Plan</span>
              <span className="capitalize font-[480] text-[var(--text-primary)]">
                {user?.plan || 'free'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Member since</span>
              <span className="text-[var(--text-primary)]">{user?.createdAt || '2026'}</span>
            </div>
          </div>
        </NeutralCard>

        <SurfaceCard padding="lg" className="lg:col-span-8">
          {editing ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="prof-name"
                  label="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
                <Input
                  id="prof-username"
                  label="Username (optional)"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <Textarea
                id="prof-bio"
                label="Bio"
                placeholder="What are you currently curious about?"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
              <Input
                id="prof-interests"
                label="Learning interests (comma-separated)"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
              />
              <div className="flex justify-end gap-3 pt-2">
                <PillButton type="button" variant="ghost" onClick={() => setEditing(false)}>
                  Cancel
                </PillButton>
                <PillButton type="submit" loading={saving}>
                  Save changes
                </PillButton>
              </div>
            </form>
          ) : (
            <div className="space-y-6">
              <div>
                <GhostTag>Email address</GhostTag>
                <p className="mt-1 text-[16px] text-[var(--text-primary)]">{user?.email}</p>
              </div>
              <div>
                <GhostTag>About</GhostTag>
                <p className="mt-1 text-[15px] leading-relaxed text-[var(--text-secondary)]">
                  {user?.bio || 'No bio added yet.'}
                </p>
              </div>
              <div>
                <GhostTag>Learning interests</GhostTag>
                {(user?.interests || []).length === 0 ? (
                  <p className="mt-1 text-[14px] text-[var(--text-secondary)]">
                    Add interests to personalise suggested explorations.
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {user?.interests.map((interest) => (
                      <span
                        key={interest}
                        className="rounded-full bg-[var(--bg-card-neutral)] px-3.5 py-1.5 text-[13px] text-[var(--text-primary)]"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </SurfaceCard>
      </div>
    </WorkspaceLayout>
  );
}
