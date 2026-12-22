import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { NeutralCard, SurfaceCard } from '../../components/ui/Card';
import { PillLink } from '../../components/ui/Button';
import { FAQ_ITEMS } from '../../data/landingData';

export function HelpSupportPage() {
  return (
    <WorkspaceLayout
      title="Help & Support"
      subtitle="Clear guidance on navigating Learning Spaces and connecting MOSAIC’s backend."
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          {FAQ_ITEMS.map((item) => (
            <SurfaceCard key={item.q} padding="md">
              <h2 className="text-[17px] font-[480] text-[var(--text-primary)]">{item.q}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[var(--text-secondary)]">
                {item.a}
              </p>
            </SurfaceCard>
          ))}
        </div>
        <div className="lg:col-span-4 space-y-4">
          <NeutralCard padding="lg">
            <h2 className="font-serif text-[24px] font-normal text-[var(--text-primary)]">
              Backend integration
            </h2>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[var(--text-secondary)]">
              Set <code className="font-mono-code text-[12px]">VITE_API_BASE_URL</code> to point
              MOSAIC at your FastAPI + Neon PostgreSQL server. All auth requests automatically use
              cookie-based sessions (<code className="font-mono-code text-[12px]">credentials: &quot;include&quot;</code>).
            </p>
            <div className="mt-5">
              <PillLink to="/app/settings" variant="ghost" size="sm">
                Open Settings
              </PillLink>
            </div>
          </NeutralCard>
        </div>
      </div>
    </WorkspaceLayout>
  );
}
