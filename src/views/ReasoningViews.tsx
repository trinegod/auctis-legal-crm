import {
  ArrowUpRight,
  GitFork,
  LibraryBig,
  ShieldQuestion,
  CircleHelp,
  History,
} from 'lucide-react';
import { entitiesById, authorityIds } from '../data/fixture';
import { useWorkspace } from '../state/workspace';
import { EntityCard } from '../components/EntityCard';
import { Badge, SectionTitle, EmptySource } from '../components/primitives';
export function DecisionPath() {
  return (
    <div className="padded-view">
      <SectionTitle eyebrow="FOLLOW THE CONDITIONS" title="Decision Path">
        <Badge tone="amber">Applicability unresolved</Badge>
      </SectionTitle>
      <p className="view-intro">
        Begin with transaction context. Each branch has its own questions; neither establishes the
        other.
      </p>
      <div className="decision-start">
        <span className="step-number">01</span>
        <EntityCard id="cond_controller_status" />
      </div>
      <div className="branch-divider">
        <span />
        <GitFork size={20} />
        <span />
      </div>
      <div className="branch-grid">
        <section className="branch-panel">
          <div className="branch-label">
            <span>PATH A</span>
            <span>Controller context</span>
          </div>
          <EntityCard id="branch_mfw_review" />
          <div className="branch-children">
            <EntityCard id="cond_dual_protections" compact />
            <EntityCard id="cond_committee_independence" compact />
          </div>
        </section>
        <section className="branch-panel">
          <div className="branch-label">
            <span>PATH B</span>
            <span>Non-controller context</span>
          </div>
          <EntityCard id="branch_corwin_candidate" />
          <div className="branch-children">
            <div data-guide="decision-condition">
              <EntityCard id="cond_disclosure_adequacy" compact />
            </div>
            <EntityCard id="cond_stockholder_vote" compact />
          </div>
        </section>
      </div>
      <div className="decision-result">
        <ShieldQuestion size={22} />
        <div>
          <strong>No legal outcome established</strong>
          <p>
            These are distinct illustrative paths for attorney evaluation. Other predicates and
            governing-law validity remain unreviewed.
          </p>
        </div>
      </div>
    </div>
  );
}
export function Arguments() {
  return (
    <div className="padded-view">
      <SectionTitle eyebrow="EXAMINE BOTH SIDES" title="Competing arguments">
        <Badge>4 synthetic arguments</Badge>
      </SectionTitle>
      <p className="view-intro">
        See what supports a proposition, what challenges it, and which assumptions still need
        evidence.
      </p>
      <EntityCard id="assessment_standard_review" compact />
      <div className="argument-grid">
        <section>
          <div className="argument-heading tone-green">
            <span className="small-dot tone-green" />
            <h3>Supporting reasoning</h3>
            <span>02</span>
          </div>
          <EntityCard id="arg_disclosure_completeness" />
          <EntityCard id="arg_committee_process" />
        </section>
        <section>
          <div className="argument-heading tone-coral">
            <span className="small-dot tone-coral" />
            <h3>Competing reasoning</h3>
            <span>02</span>
          </div>
          <EntityCard id="arg_disclosure_vulnerability" />
          <EntityCard id="arg_controller_ambiguity" />
        </section>
      </div>
      <div className="info-note">
        <GitFork size={19} />
        <p>
          Support and challenge describe an argument’s role in the hypothetical. They are not
          measures of evidentiary strength or legal correctness.
        </p>
      </div>
    </div>
  );
}
export function Authorities() {
  return (
    <div className="padded-view">
      <SectionTitle eyebrow="TRACE THE SOURCE" title="Authority concepts">
        <Badge tone="amber">0 verified authorities</Badge>
      </SectionTitle>
      <p className="view-intro">
        Conceptual references show where source inspection belongs. Authentic opinion text and
        practitioner validation have not been supplied.
      </p>
      <div className="authority-list">
        {authorityIds.map((id, index) => (
          <section className="authority-card" key={id}>
            <div className="authority-number">
              <LibraryBig size={22} />
              <span>0{index + 1}</span>
            </div>
            <div>
              <EntityCard id={id} />
              <div data-guide={id === 'authority_corwin' ? 'source-concepts' : undefined}>
                <EmptySource />
              </div>
            </div>
          </section>
        ))}
      </div>
      <div className="info-note">
        <ShieldQuestion size={20} />
        <p>
          Source authenticity and legal support require separate reviews. A genuine passage alone
          does not validate a proposition, its attribution or its applicability.
        </p>
      </div>
    </div>
  );
}
export function OpenQuestions() {
  const { evaluation, navigate } = useWorkspace();
  return (
    <div className="padded-view">
      <SectionTitle eyebrow="MAKE UNCERTAINTY USEFUL" title="Open Questions">
        <Badge tone="amber">{evaluation.openQuestionIds.length} unresolved</Badge>
      </SectionTitle>
      <p className="view-intro" data-guide="open-questions">
        These are the missing facts and review steps that keep the assessment provisional. A
        fictional assumption does not close a real evidence gap.
      </p>
      <div className="question-list">
        {evaluation.openQuestionIds.map((id, index) => (
          <div className="question-item" key={id}>
            <span className="question-index">{String(index + 1).padStart(2, '0')}</span>
            <EntityCard id={id} />
          </div>
        ))}
      </div>
      <div className="next-step horizontal">
        <CircleHelp size={24} />
        <div>
          <h3>What if a fact were different?</h3>
          <p>Explore the effect without changing the original baseline.</p>
        </div>
        <button className="button" onClick={() => navigate('scenarios')}>
          Scenario Lab
          <ArrowUpRight size={16} />
        </button>
      </div>
    </div>
  );
}
export function Activity() {
  const { events, navigate, select } = useWorkspace();
  return (
    <div className="padded-view">
      <SectionTitle eyebrow="RETRACE YOUR EXPLORATION" title="Session activity">
        <Badge>{events.length} changes this visit</Badge>
      </SectionTitle>
      <p className="view-intro">
        A local interaction history of fictional input changes. This is not a durable, approved
        legal review record. Refresh starts a new session.
      </p>
      {events.length ? (
        <ol className="activity-list">
          {events.map((event) => (
            <li key={event.id}>
              <span className="activity-dot" />
              <time>
                {new Date(event.time).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </time>
              <h3>{event.title}</h3>
              <dl className="event-fields">
                <div>
                  <dt>Controller</dt>
                  <dd>
                    {event.before.controllerStatus.replaceAll('_', ' ')} →{' '}
                    {event.after.controllerStatus.replaceAll('_', ' ')}
                  </dd>
                </div>
                <div>
                  <dt>Disclosure</dt>
                  <dd>
                    {event.before.materialDisclosureEvidence.replaceAll('_', ' ')} →{' '}
                    {event.after.materialDisclosureEvidence.replaceAll('_', ' ')}
                  </dd>
                </div>
              </dl>
              <div className="affected-links">
                {event.affectedIds.map((id) => (
                  <button key={id} onClick={() => select(id)}>
                    {entitiesById[id]?.title ?? id}
                    <ArrowUpRight size={12} />
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty-activity">
          <History size={36} />
          <h3>Your exploration starts here</h3>
          <p>Change a fictional fact in Scenario Lab to see its effect recorded.</p>
          <button className="button" onClick={() => navigate('scenarios')}>
            Explore a scenario
            <ArrowUpRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
