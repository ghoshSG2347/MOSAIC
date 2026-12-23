import { Link } from 'react-router-dom';
import { ArrowUpRight, Plus, Compass, Clock3 } from 'lucide-react';
import { WorkspaceLayout } from '../../components/layout/WorkspaceLayout';
import { PillLink, TextArrowLink } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';

export function WorkspaceHomePage() {
  const { user } = useAuth();
  const { spaces, activity } = useWorkspace();
  const activeSpaces = spaces.filter((space) => space.status === 'active');
  const continueSpace = activeSpaces[0] || spaces[0];
  const firstName = user?.fullName.split(' ')[0] || 'there';

  return (
    <WorkspaceLayout>
      <section className="mosaic-home-intro">
        <p className="mosaic-home-date">YOUR WORKSPACE · {new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <div className="mosaic-home-intro-row">
          <div>
            <h1>Good to see you, {firstName}.</h1>
            <p>A place to follow a question further.</p>
          </div>
          <PillLink to="/app/learning-spaces?new=1" variant="filled"><Plus className="h-4 w-4" /> New space</PillLink>
        </div>
      </section>

      {!continueSpace ? (
        <div className="mosaic-home-empty">
          <EmptyState title="Start with a question." description="Build a Learning Space around a subject, a skill, or something you have been wondering about." action={<PillLink to="/app/learning-spaces?new=1" variant="filled">Create a Learning Space</PillLink>} />
        </div>
      ) : (
        <div className="mosaic-home-workbench">
          <section className="mosaic-home-return">
            <div className="mosaic-home-return-meta"><span>RETURN TO</span><span>{continueSpace.subject}</span></div>
            <h2>{continueSpace.title}</h2>
            <p>{continueSpace.goal}</p>
            {(() => {
              const next = continueSpace.concepts.find((concept) => concept.isSuggestedNext) || continueSpace.concepts.find((concept) => concept.status === 'in-progress') || continueSpace.concepts[0];
              return next ? <div className="mosaic-home-next"><span>Next thread</span><strong>{next.title}</strong></div> : null;
            })()}
            <div className="mosaic-home-return-actions">
              <PillLink to={`/app/learning-spaces/${continueSpace.id}?tab=learn`}>Continue learning <ArrowUpRight className="h-4 w-4" /></PillLink>
              <span><Clock3 className="h-3.5 w-3.5" /> {continueSpace.lastActivity}</span>
            </div>
          </section>

          <aside className="mosaic-home-side">
            <div className="mosaic-home-side-heading"><span>YOUR SPACES</span><TextArrowLink to="/app/learning-spaces">All spaces</TextArrowLink></div>
            {spaces.length ? spaces.slice(0, 5).map((space, index) => (
              <Link className="mosaic-home-space-row" key={space.id} to={`/app/learning-spaces/${space.id}`}>
                <span className="mosaic-home-index">{String(index + 1).padStart(2, '0')}</span>
                <span className="mosaic-home-space-copy"><strong>{space.title}</strong><small>{space.subject} · {space.lastActivity}</small></span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            )) : <p className="mosaic-home-quiet">Your spaces will appear here.</p>}
            <Link className="mosaic-home-create" to="/app/learning-spaces?new=1"><Plus className="h-4 w-4" /> Make room for another question</Link>
          </aside>

          <section className="mosaic-home-activity">
            <div><span className="mosaic-home-section-index">01 / RECENT WORK</span><h2>Where you left off</h2></div>
            {activity.length ? <div className="mosaic-home-timeline">{activity.slice(0, 5).map((item) => <Link key={item.id} to={`/app/learning-spaces/${item.spaceId}`}><span className="mosaic-home-timeline-mark" /><div><strong>{item.action}</strong><p>{item.detail}</p><small>{item.spaceTitle} · {item.timestamp}</small></div><ArrowUpRight className="h-4 w-4" /></Link>)}</div> : <p className="mosaic-home-quiet">Your learning history will take shape here as you work.</p>}
          </section>
          <section className="mosaic-home-discover"><Compass className="h-5 w-5" /><span>WHEN YOU’RE READY</span><h2>Follow a new line of curiosity.</h2><p>Browse learning directions and open a new space from a question that catches your attention.</p><Link to="/app/explore">Explore directions <ArrowUpRight className="h-4 w-4" /></Link></section>
        </div>
      )}
    </WorkspaceLayout>
  );
}
