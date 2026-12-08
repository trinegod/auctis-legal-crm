import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, PanelRightClose, Maximize2 } from 'lucide-react';
import { StateTag, type ViewProps } from './EngineViews';
import { roleLabel } from './presentation';
import type { InspectorSection } from './inspection-state';
import { SourceReader } from './SourceReader';

export function EngineInspector({
  snapshot,
  selection,
  select,
  back,
  canBack,
  close,
  showRecords,
  section,
  setSection,
  onReaderChange,
}: ViewProps & {
  back: () => void;
  canBack: boolean;
  close: () => void;
  showRecords: () => void;
  section: InspectorSection;
  setSection: (section: InspectorSection) => void;
  onReaderChange?: (open: boolean) => void;
}) {
  const body = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const candidates = useRef<HTMLElement>(null);
  const context = useRef<HTMLElement>(null);
  const records = useRef<HTMLElement>(null);
  const passages = useRef<HTMLElement>(null);
  const [readerOpen, setReaderOpen] = useState(false);
  const readerOpener = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const element = inspector.current;
    if (!element) return;
    let frame = 0;
    function measure() {
      if (!element) return;
      // The panel starts below the research heading, then sticks as the page scrolls.
      // Size it to the space actually available, rather than a full viewport at both positions.
      const top = Math.max(18, element.getBoundingClientRect().top);
      element.style.setProperty(
        '--engine-inspector-height',
        `${Math.max(0, innerHeight - top - 18)}px`,
      );
    }
    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    const observer = new ResizeObserver(schedule);
    if (element.parentElement) observer.observe(element.parentElement);
    const shell = element.closest('.engine-main-shell');
    if (shell) observer.observe(shell);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
  useEffect(() => {
    const pane = body.current;
    const target = {
      overview: null,
      candidates: candidates.current,
      context: context.current,
      records: records.current,
      passages: passages.current,
    }[section];
    if (pane)
      pane.scrollTo({
        top: target
          ? target.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop
          : 0,
      });
  }, [
    snapshot,
    selection.kind,
    selection.id,
    selection.origin?.nodeId,
    selection.origin?.mentionId,
    section,
  ]);
  function jumpTo(next: InspectorSection, target: HTMLElement | null) {
    setSection(next);
    const pane = body.current;
    if (!pane) return;
    const top = target
      ? target.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop
      : 0;
    pane.scrollTo({ top, behavior: 'auto' });
    (target ?? pane).focus({ preventScroll: true });
  }
  const node = selection.kind === 'node' ? snapshot.nodesById[selection.id] : undefined;
  const proposition =
    selection.kind === 'proposition' ? snapshot.propositionsById[selection.id] : undefined;
  const nodePosition = snapshot.execution.ordered_node_ids.indexOf(selection.id) + 1;
  const occurrence = selection.origin?.mentionId
    ? snapshot.mentions.find(
        (mention) =>
          mention.id === selection.origin?.mentionId &&
          mention.nodeId === selection.origin.nodeId &&
          mention.propositionId === proposition?.qualifiedId,
      )
    : undefined;
  const origin = occurrence ? snapshot.nodesById[occurrence.nodeId] : undefined;
  useEffect(() => {
    onReaderChange?.(readerOpen && Boolean(proposition));
    return () => onReaderChange?.(false);
  }, [readerOpen, proposition, onReaderChange]);
  return (
    <aside
      ref={inspector}
      className="engine-inspector"
      tabIndex={-1}
      data-testid="engine-inspector"
      data-entity-id={selection.id}
      aria-label="Selected reasoning inspector"
    >
      <header>
        <div>
          <span className="engine-eyebrow">INSPECTOR</span>
          <small>
            {node
              ? `Condition ${String(nodePosition).padStart(2, '0')} of ${snapshot.nodes.length}`
              : 'Proposition & source'}
          </small>
        </div>
        <div>
          {proposition && (
            <button
              className="engine-icon-button engine-reader-launch"
              aria-label="Expand source reader"
              data-guide="source-reader-entry"
              title="Expand source reader"
              onClick={(event) => {
                readerOpener.current = event.currentTarget;
                setReaderOpen(true);
              }}
            >
              <Maximize2 size={16} aria-hidden="true" />
              <span>Read</span>
            </button>
          )}
          <button
            className="engine-icon-button"
            onClick={back}
            disabled={!canBack}
            aria-label="Back through inspection history"
            title="Restore the previous view, filters and inspection"
          >
            <ArrowLeft size={18} />
          </button>
          <button
            className="engine-icon-button"
            onClick={close}
            aria-label="Hide imported inspector"
          >
            <PanelRightClose size={18} />
          </button>
        </div>
      </header>
      <div
        className={`engine-inspector-context ${proposition ? 'engine-proposition-context' : ''}`}
        data-guide="inspector"
      >
        <strong data-testid="engine-inspector-selection" title={node?.title}>
          {node ? node.title : `${proposition?.shortId} · ${roleLabel(proposition!.role)}`}
        </strong>
        <div className="engine-review-status" aria-label="Separate review states">
          <span>
            Legal support:{' '}
            <strong>{node ? node.legal_support.status : proposition?.support_status}</strong>
          </span>
          {node && (
            <span>
              Matter evidence: <strong>{node.evidence_assessment.status}</strong>
            </span>
          )}
          <span>
            Source authenticity: <strong>unverified</strong>
          </span>
        </div>
        {proposition?.role === 'PARTY_ARGUMENT' && (
          <span className="engine-inspector-caution">Party argument, not a court holding</span>
        )}
        {proposition?.support_status === 'blocked' && (
          <span className="engine-inspector-caution">Blocked for legal support</span>
        )}
      </div>
      {origin && occurrence && (
        <div className="engine-origin" data-testid="engine-inspection-origin">
          <span className="engine-eyebrow">
            {occurrence.category === 'candidate-legal-source' ? 'CANDIDATE' : 'RETRIEVED CONTEXT'}
          </span>
          <button
            className="engine-text-button"
            title={origin.title}
            aria-label={`Inspect originating condition: ${origin.title}`}
            onClick={(event) => select({ kind: 'node', id: origin.id }, event.currentTarget)}
          >
            Condition{' '}
            {String(snapshot.execution.ordered_node_ids.indexOf(origin.id) + 1).padStart(2, '0')}
          </button>
        </div>
      )}
      <nav
        className={`engine-inspector-nav ${node ? 'engine-condition-nav' : ''}`}
        aria-label="Inspector sections"
      >
        <button
          aria-current={section === 'overview' ? 'location' : undefined}
          onClick={() => jumpTo('overview', null)}
        >
          Overview
        </button>
        {node && (
          <>
            <button
              aria-current={section === 'candidates' ? 'location' : undefined}
              onClick={() => jumpTo('candidates', candidates.current)}
              aria-label={`Candidate legal propositions (${node.legal_sources.length})`}
            >
              Candidate propositions <span>{node.legal_sources.length}</span>
            </button>
            <button
              aria-current={section === 'context' ? 'location' : undefined}
              onClick={() => jumpTo('context', context.current)}
              aria-label={`Retrieved context (${node.legal_context.length})`}
            >
              Retrieved context <span>{node.legal_context.length}</span>
            </button>
            <button
              aria-current={section === 'records' ? 'location' : undefined}
              onClick={() => jumpTo('records', records.current)}
            >
              Missing records
            </button>
          </>
        )}
        {proposition && (
          <button
            aria-current={section === 'passages' ? 'location' : undefined}
            onClick={() => jumpTo('passages', passages.current)}
          >
            Supplied passages
          </button>
        )}
      </nav>
      <div className="engine-inspector-body" ref={body} tabIndex={0} aria-label="Inspector details">
        {node && (
          <>
            <div className="engine-inspector-title">
              <span className="engine-eyebrow">
                {node.issue_type === 'disposition'
                  ? 'AGGREGATE DETERMINATION'
                  : 'PREREQUISITE CONDITION'}
              </span>
              <h2>{node.title}</h2>
              {node.question !== node.title && <p>{node.question}</p>}
              <StateTag>{node.answer}</StateTag>
              {node.id === snapshot.raw.decision_path.critical_node && (
                <span className="engine-priority">Investigation priority · engine work queue</span>
              )}
              <p>{node.reason}</p>
            </div>
            <dl className="engine-metadata">
              <dt>Legal support</dt>
              <dd>{node.legal_support.status}</dd>
              <dt>Factual assessment</dt>
              <dd>{node.evidence_assessment.status}</dd>
              <dt>Source verification</dt>
              <dd>Not verified against original</dd>
              <dt>Execution availability</dt>
              <dd>
                {node.workflowStatus === 'blocked'
                  ? 'Pending prerequisites'
                  : 'Active for investigation'}
              </dd>
              <dt>Answer value</dt>
              <dd>{node.answer_value}</dd>
            </dl>
            {node.depends_on.length > 0 && (
              <section className="engine-inspector-section">
                <h3>All prerequisites required</h3>
                <p>
                  No final standard supplied. Unknown prerequisites do not establish a negative
                  legal answer.
                </p>
                {node.depends_on.map((id) => (
                  <button
                    className="engine-related"
                    key={id}
                    onClick={(event) => select({ kind: 'node', id }, event.currentTarget)}
                  >
                    {snapshot.nodesById[id].title}
                    <StateTag>{snapshot.nodesById[id].status}</StateTag>
                  </button>
                ))}
              </section>
            )}
            <section className="engine-inspector-section">
              <h3>Engine rule formulation</h3>
              <p>{node.legal_rule}</p>
              <small>Engine synthesis · interpretation and applicability unreviewed</small>
            </section>
            <section className="engine-inspector-section" ref={records} tabIndex={-1}>
              <h3>Missing records</h3>
              {node.missing_facts.map((text, index) => (
                <p className="engine-request" key={index}>
                  {text}
                </p>
              ))}
              <button className="engine-text-button engine-record-jump" onClick={showRecords}>
                Explore linked record requests <ArrowRight size={15} aria-hidden="true" />
              </button>
            </section>
            {(['candidate-legal-source', 'retrieved-legal-context'] as const).map((category) => {
              const mentions = snapshot.mentions.filter(
                (mention) => mention.nodeId === node.id && mention.category === category,
              );
              return (
                <section
                  className="engine-inspector-section"
                  key={category}
                  ref={
                    mentions.length === 0
                      ? category === 'candidate-legal-source'
                        ? candidates
                        : context
                      : undefined
                  }
                  tabIndex={-1}
                >
                  <h3>
                    {category === 'candidate-legal-source'
                      ? 'Candidate legal propositions'
                      : 'Retrieved context (not verified)'}{' '}
                    <span className="engine-muted">{mentions.length}</span>
                  </h3>
                  <p>
                    {category === 'candidate-legal-source'
                      ? 'Candidate support only. Source presence does not validate the rule.'
                      : 'Lexically retrieved material; semantic support unverified.'}
                  </p>
                  {mentions.length === 0 && (
                    <p className="engine-empty">
                      {category === 'candidate-legal-source'
                        ? 'No candidate legal propositions supplied for this condition.'
                        : 'No retrieved context supplied for this condition.'}
                    </p>
                  )}
                  {mentions.map((mention, index) => {
                    const prop = snapshot.propositionsById[mention.propositionId];
                    return (
                      <button
                        key={mention.id}
                        data-testid={`engine-proposition-${prop.qualifiedId}`}
                        className={`engine-source-mention ${category === 'candidate-legal-source' ? 'engine-mention-candidate' : 'engine-mention-context'}`}
                        ref={
                          index === 0
                            ? (element) => {
                                if (category === 'candidate-legal-source')
                                  candidates.current = element;
                                else context.current = element;
                              }
                            : undefined
                        }
                        onClick={(event) => {
                          setSection(
                            category === 'candidate-legal-source' ? 'candidates' : 'context',
                          );
                          select(
                            {
                              kind: 'proposition',
                              id: prop.qualifiedId,
                              origin: { nodeId: node.id, mentionId: mention.id },
                            },
                            event.currentTarget,
                          );
                        }}
                      >
                        <span>
                          <code>{prop.shortId}</code>
                          <StateTag warning={prop.support_status === 'blocked'}>
                            {prop.support_status}
                          </StateTag>
                        </span>
                        <strong>
                          {category === 'candidate-legal-source' ? 'Candidate' : 'Context only'} ·{' '}
                          {roleLabel(prop.role)}
                        </strong>
                        <span>{prop.text}</span>
                        <small>Attributed actor: {prop.attributed_actor || 'Not supplied'}</small>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    );
                  })}
                </section>
              );
            })}
            <details className="engine-details">
              <summary>Original identity & support note</summary>
              <code className="engine-id">{node.id}</code>
              <p>Engine consequence (unreviewed): {node.consequence || 'Not supplied'}</p>
              <p>Factual assessment note: {node.evidence_assessment.reason}</p>
              <p>{node.legal_support.reason}</p>
              <p className="engine-muted">
                The support note is an engine assertion. This frontend has not authenticated the
                original source.
              </p>
            </details>
          </>
        )}
        {proposition && (
          <>
            <div className="engine-inspector-title">
              <span className="engine-eyebrow">LEGAL PROPOSITION · {proposition.shortId}</span>
              {origin && <p className="engine-origin-question">From condition: {origin.title}</p>}
              <h2>{roleLabel(proposition.role)}</h2>
              <StateTag warning={proposition.support_status === 'blocked'}>
                Support {proposition.support_status}
              </StateTag>
              <p>{proposition.text}</p>
              <small>
                Proposition text supplied by the engine; not an authenticated quotation.
              </small>
            </div>
            {proposition.role === 'PARTY_ARGUMENT' && (
              <div className="engine-warning">
                <strong>Party argument, not a court holding</strong>
                <p>
                  This is an argument reported in the source material. Rejection and support status
                  are separate engine classifications.
                </p>
              </div>
            )}
            {proposition.support_status === 'blocked' && (
              <div className="engine-warning">
                <strong>Blocked for legal support</strong>
                <p>Do not treat this material as an accepted rule.</p>
              </div>
            )}
            {proposition.secondary_dimensions.is_rejected_argument && (
              <div className="engine-warning">
                <strong>Rejected party argument</strong>
                <p>Preserved for inspection, not affirmative support.</p>
              </div>
            )}
            {proposition.role === 'FACT' && (
              <div className="engine-notice">
                Historical source-case fact. This is not evidence about the current matter.
              </div>
            )}
            {proposition.review_warnings.length > 0 && (
              <section className="engine-warning">
                <h3>Engine review warnings</h3>
                <ul>
                  {proposition.review_warnings.map((warning, index) => (
                    <li key={index}>{warning}</li>
                  ))}
                </ul>
              </section>
            )}
            <dl className="engine-metadata">
              <dt>Source-case authority (engine supplied)</dt>
              <dd>{proposition.authority}</dd>
              <dt>Role (engine classification)</dt>
              <dd>{proposition.role}</dd>
              <dt>Speaker (engine classification)</dt>
              <dd>{proposition.speaker || 'Not supplied'}</dd>
              <dt>Attributed actor</dt>
              <dd>{proposition.attributed_actor || 'Not supplied'}</dd>
              <dt>Cited authority</dt>
              <dd>{proposition.cited_authority || 'Not supplied'}</dd>
              <dt>Source role</dt>
              <dd>{proposition.source_role || 'Not supplied'}</dd>
              <dt>Source verification</dt>
              <dd>Not verified against original</dd>
              <dt>Boundary flag (engine)</dt>
              <dd>{proposition.boundary ? 'Yes' : 'No'}</dd>
            </dl>
            <section className="engine-inspector-section">
              <h3>Supplied source passages</h3>
              <p>
                Exact imported fragments. Full original text is unavailable; fragments may be
                incomplete. Page and offset conventions have not been authenticated.
              </p>
              {proposition.citations.map((citation, index) => (
                <figure
                  className="engine-citation"
                  key={`${citation.page}:${citation.char_start}:${index}`}
                  ref={index === 0 ? passages : undefined}
                  tabIndex={-1}
                >
                  <figcaption>
                    <strong className="engine-source-boundary">
                      Supplied excerpt — original opinion not attached.
                    </strong>
                    Page {citation.page} · supplied offsets {citation.char_start}–
                    {citation.char_end}
                    <span>
                      Source unverified · fragment {index + 1} of {proposition.citations.length}
                    </span>
                  </figcaption>
                  <div className="engine-fragment-attribution">
                    <span>Speaker: {proposition.speaker || 'Not supplied'}</span>
                    <span>Attributed actor: {proposition.attributed_actor || 'Not supplied'}</span>
                    {proposition.cited_authority && (
                      <span>Cited authority: {proposition.cited_authority}</span>
                    )}
                  </div>
                  <blockquote data-testid="engine-excerpt">{citation.verbatim}</blockquote>
                </figure>
              ))}
            </section>
            <section className="engine-inspector-section">
              <h3>Used in {proposition.nodeIds.length} conditions</h3>
              {proposition.nodeIds.map((id) => (
                <button
                  key={id}
                  className="engine-related"
                  onClick={(event) => select({ kind: 'node', id }, event.currentTarget)}
                >
                  {snapshot.nodesById[id].title}
                  <ArrowRight size={14} />
                </button>
              ))}
            </section>
            <details className="engine-details">
              <summary>Identity & retrieval provenance</summary>
              <dl className="engine-metadata">
                <dt>Qualified ID</dt>
                <dd>
                  <code>{proposition.qualifiedId}</code>
                </dd>
                <dt>Source ID</dt>
                <dd>
                  <code>{proposition.source_id}</code>
                </dd>
                <dt>Case ID</dt>
                <dd>
                  <code>{proposition.case_id}</code>
                </dd>
              </dl>
              <p className="engine-muted">
                Retrieval scores describe retrieval ranking, not legal confidence.
              </p>
              {snapshot.mentions
                .filter((mention) => mention.propositionId === proposition.qualifiedId)
                .map((mention) => (
                  <div className="engine-mention-meta" key={mention.id}>
                    <strong>{snapshot.nodesById[mention.nodeId].title}</strong>
                    <p>
                      {mention.category === 'candidate-legal-source'
                        ? 'Candidate legal source'
                        : 'Retrieved legal context'}{' '}
                      · position {mention.index + 1}
                    </p>
                    <p>Retrieval score: {mention.retrievalScore ?? 'Not supplied'}</p>
                    <p>{mention.selectionBasis ?? 'Selection basis not supplied'}</p>
                  </div>
                ))}
              <h3>Additional engine metadata</h3>
              <p>
                Legal-conclusion classification:{' '}
                {proposition.secondary_dimensions.is_legal_conclusion ? 'Yes' : 'No'}. This is an
                engine label, not a frontend legal judgment.
              </p>
              <p>
                Rejected-argument classification:{' '}
                {proposition.secondary_dimensions.is_rejected_argument ? 'Yes' : 'No'}.
              </p>
              <pre>{JSON.stringify(proposition.metadata ?? {}, null, 2)}</pre>
            </details>
          </>
        )}
      </div>
      {readerOpen && proposition && (
        <SourceReader
          snapshot={snapshot}
          selection={selection}
          openerElement={readerOpener.current}
          close={() => setReaderOpen(false)}
        />
      )}
    </aside>
  );
}
