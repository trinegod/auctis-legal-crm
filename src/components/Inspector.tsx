import {
  ArrowLeft,
  ArrowUpRight,
  Fingerprint,
  FileSearch,
  ShieldQuestion,
  Link2,
} from 'lucide-react';
import { useEffect, useRef } from 'react';
import { entitiesById, provenanceLabels } from '../data/fixture';
import { useWorkspace } from '../state/workspace';
import { entityView } from '../state/entityView';
import { Badge, EmptySource, StatusIcon } from './primitives';
import { EntityRow } from './EntityCard';

export function Inspector() {
  const { selectedId, evaluation, canSelectBack, selectBack, navigate, view } = useWorkspace();
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const previousId = useRef(selectedId);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    if (previousId.current !== selectedId && window.matchMedia('(max-width: 900px)').matches)
      panelRef.current?.scrollIntoView({ block: 'start' });
    previousId.current = selectedId;
  }, [selectedId]);
  const entity = entitiesById[selectedId];
  if (!entity) return null;
  const status = evaluation.states[selectedId];
  const groups = [
    { title: 'Supporting reasoning', ids: entity.supportingIds, tone: 'green' },
    { title: 'Competing reasoning', ids: entity.underminingIds, tone: 'coral' },
    { title: 'Fictional evidence', ids: entity.evidenceIds, tone: 'neutral' },
    { title: 'Unresolved questions', ids: entity.questionIds, tone: 'amber' },
  ];
  const grouped = [...groups.flatMap((g) => g.ids), ...entity.sourceIds];
  const otherIds = entity.relatedIds.filter((id) => !grouped.includes(id));
  function goToNode() {
    navigate(entityView(selectedId));
    window.setTimeout(
      () =>
        document.querySelector<HTMLButtonElement>(`[data-testid="node-${selectedId}"]`)?.focus(),
      50,
    );
  }
  return (
    <aside
      ref={panelRef}
      className="inspector"
      aria-label="Reasoning inspector"
      data-testid="inspector"
      data-entity-id={selectedId}
    >
      <div className="inspector-bar">
        <div className="inspector-selection-context">
          <span>
            <Fingerprint size={14} aria-hidden="true" /> FICTIONAL DEMO · INSPECTOR
          </span>
          <strong title={entity.title}>{entity.title}</strong>
        </div>
        <button
          className="icon-button"
          aria-label="Back to previous inspection"
          disabled={!canSelectBack}
          onClick={selectBack}
        >
          <ArrowLeft size={17} />
        </button>
      </div>
      <div ref={scrollRef} className="inspector-scroll">
        <div className="inspector-identity" data-guide="inspector">
          <span className={`inspection-icon tone-${status?.tone ?? 'neutral'}`}>
            <StatusIcon tone={status?.tone} size={23} />
          </span>
          <span className="eyebrow">{entity.kind.replaceAll('_', ' ')}</span>
          <h2>{entity.title}</h2>
          {entity.kind === 'argument' && (
            <p className={`stance-label tone-${entity.stance === 'supports' ? 'green' : 'coral'}`}>
              {entity.stance === 'supports'
                ? 'Supporting argument'
                : entity.stance === 'undermines'
                  ? 'Undermining argument'
                  : 'Qualifying argument'}
            </p>
          )}
          <Badge tone={status?.tone}>{status?.label ?? 'Illustrative'}</Badge>
        </div>
        {view !== entityView(selectedId) && (
          <button className="source-node-link" onClick={goToNode}>
            View source node <ArrowUpRight size={15} />
          </button>
        )}
        <section className="inspector-section">
          <h3>Current assessment</h3>
          <p>{status?.explanation ?? entity.summary}</p>
        </section>
        {entity.kind === 'proposition' && (
          <section className="inspector-section proposition-note">
            <h3>Proposition completeness</h3>
            <Badge tone="amber">
              {entity.propositionCompleteness === 'incomplete'
                ? 'Incomplete proposition'
                : 'Bounded demonstration'}
            </Badge>
            <p>{entity.claim}</p>
            <p>
              Legal support:{' '}
              {entity.propositionSupportValidated ? 'Human review recorded' : 'Not validated'}.
              Completeness and attribution require separate review.
            </p>
          </section>
        )}
        {entity.kind === 'evidence' && (
          <section className="inspector-section">
            <h3>Fictional input record</h3>
            <p>{entity.text}</p>
            <Badge>{entity.factStatus.replaceAll('-', ' ')}</Badge>
          </section>
        )}
        <section className="inspector-section">
          <h3>Why this matters</h3>
          <p>{entity.explanation}</p>
        </section>
        {groups
          .filter((g) => g.ids.length > 0)
          .map((g) => (
            <section className="inspector-section" key={g.title}>
              <h3>
                <span className={`small-dot tone-${g.tone}`} />
                {g.title}
                <span className="count">{g.ids.length}</span>
              </h3>
              {g.ids.map((id) => (
                <EntityRow key={id} id={id} />
              ))}
            </section>
          ))}
        {entity.sourceIds.length > 0 && (
          <section className="inspector-section">
            <h3>
              <FileSearch size={14} />
              Source concepts<span className="count">{entity.sourceIds.length}</span>
            </h3>
            {entity.sourceIds.map((id) => (
              <EntityRow key={id} id={id} suffix="Illustrative reference · unverified" />
            ))}
          </section>
        )}
        {otherIds.length > 0 && (
          <section className="inspector-section">
            <h3>
              <Link2 size={14} />
              Related reasoning
            </h3>
            {otherIds.map((id) => (
              <EntityRow key={id} id={id} />
            ))}
          </section>
        )}
        <section className="inspector-section provenance">
          <h3>
            <ShieldQuestion size={15} />
            Provenance & review
          </h3>
          <Badge tone="neutral">{provenanceLabels[entity.provenance]}</Badge>
          <EmptySource />
          <dl className="metadata">
            <div>
              <dt>Source text authenticity</dt>
              <dd>Not verified</dd>
            </div>
            <div>
              <dt>Proposition support</dt>
              <dd>Not validated by a lawyer</dd>
            </div>
            <div>
              <dt>Attribution / speaker</dt>
              <dd>Unknown · no passage supplied</dd>
            </div>
            <div>
              <dt>Quote owner / quoted court</dt>
              <dd>Not established</dd>
            </div>
            <div>
              <dt>Pinpoint / source location</dt>
              <dd>Not supplied</dd>
            </div>
            <div>
              <dt>Human review</dt>
              <dd>Not reviewed</dd>
            </div>
          </dl>
          <details>
            <summary>What would verify this?</summary>
            <p>
              {entity.kind === 'evidence'
                ? 'Attach authentic transaction records with their origin, date, author and context. A qualified human must review the factual claim. Legal significance separately requires practitioner review and relevant authentic authorities.'
                : 'Attach authentic primary opinion text, a precise location, original and quoted speakers, then obtain separate practitioner review of the proposition, its completeness and the law applicable on the transaction date.'}
            </p>
            <p>Matching words to a source does not establish legal support.</p>
          </details>
        </section>
        <div className="inspector-id">
          STABLE REFERENCE <code>{selectedId}</code>
        </div>
      </div>
    </aside>
  );
}
