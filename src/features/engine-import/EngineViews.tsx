import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, FileSearch, Network, List, Search } from 'lucide-react';
import type { EngineSnapshot } from '../../engine';
import { roleLabel } from './presentation';
import { defaultSourceFilters, type Selection, type SourceFilters } from './inspection-state';
import './engine-views.css';

export type EngineView =
  'Workspace' | 'Decision Path' | 'Source Library' | 'Missing Records' | 'Engine Synthesis';
export type { Selection } from './inspection-state';
export type ViewProps = {
  snapshot: EngineSnapshot;
  selection: Selection;
  select: (selection: Selection, opener: HTMLElement) => void;
};
function selectedConditionId(snapshot: EngineSnapshot, selection: Selection) {
  if (selection.kind === 'node') return selection.id;
  return snapshot.mentions.some(
    (mention) =>
      mention.id === selection.origin?.mentionId &&
      mention.nodeId === selection.origin?.nodeId &&
      mention.propositionId === selection.id,
  )
    ? selection.origin?.nodeId
    : undefined;
}
export function StateTag({
  children,
  warning = false,
}: {
  children: React.ReactNode;
  warning?: boolean;
}) {
  return <span className={`engine-tag ${warning ? 'engine-tag-warning' : ''}`}>{children}</span>;
}

function NodeButton({
  snapshot,
  selection,
  select,
  id,
  index,
}: ViewProps & { id: string; index: number }) {
  const node = snapshot.nodesById[id];
  const selected = selectedConditionId(snapshot, selection) === id;
  return (
    <button
      className={`engine-node ${selected ? 'is-selected' : ''} ${node.issue_type === 'disposition' ? 'engine-node-outcome' : ''}`}
      data-testid={`engine-node-${id}`}
      data-guide={selected ? 'decision-condition' : undefined}
      aria-pressed={selected}
      onClick={(event) => select({ kind: 'node', id }, event.currentTarget)}
    >
      <span className="engine-node-top">
        <span className="engine-index">{String(index + 1).padStart(2, '0')}</span>
        {id === snapshot.raw.decision_path.critical_node && (
          <span className="engine-priority" title="Investigation priority · engine work queue">
            Priority
          </span>
        )}
        <StateTag>{node.status}</StateTag>
      </span>
      <strong>{node.title}</strong>
      <span className="engine-node-bottom">
        <span>{node.workflowStatus === 'blocked' ? 'Prerequisites pending' : 'Investigate'}</span>
        <ArrowRight size={15} aria-hidden="true" />
      </span>
    </button>
  );
}

export function Relationships({ snapshot, select }: Pick<ViewProps, 'snapshot' | 'select'>) {
  return (
    <ol className="engine-relationships">
      {snapshot.edges.map((edge) => (
        <li key={edge.id} data-testid="engine-edge" data-relationship={edge.relationship}>
          <span
            className={`engine-line-key ${edge.relationship === 'sequence' ? 'is-sequence' : ''}`}
            aria-hidden="true"
          />
          <div>
            <button
              className="engine-text-button"
              onClick={(event) => select({ kind: 'node', id: edge.source }, event.currentTarget)}
            >
              {snapshot.nodesById[edge.source].title}
            </button>
            <small>
              {edge.relationship === 'sequence'
                ? 'Next in investigation order →'
                : 'Prerequisite for →'}
            </small>
            <button
              className="engine-text-button"
              onClick={(event) => select({ kind: 'node', id: edge.target }, event.currentTarget)}
            >
              {snapshot.nodesById[edge.target].title}
            </button>
            <details className="engine-details">
              <summary>Original relationship metadata</summary>
              <dl className="engine-metadata">
                <dt>Relationship</dt>
                <dd>{edge.relationship}</dd>
                <dt>Engine label</dt>
                <dd>{edge.label || 'Not supplied'}</dd>
                <dt>Branch / effect</dt>
                <dd>
                  {edge.branch || 'Not supplied'} / {edge.effect || 'Not supplied'}
                </dd>
                <dt>Active flag</dt>
                <dd>{edge.is_active === null ? 'Unspecified (null)' : String(edge.is_active)}</dd>
                <dt>Eliminated flag</dt>
                <dd>
                  {edge.is_eliminated === null ? 'Unspecified (null)' : String(edge.is_eliminated)}
                </dd>
              </dl>
            </details>
          </div>
        </li>
      ))}
    </ol>
  );
}

function ConnectedGraph(props: ViewProps) {
  const { snapshot, selection } = props;
  const container = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<
    { id: string; source: string; target: string; d: string; sequence: boolean; related: boolean }[]
  >([]);
  const prerequisites = snapshot.execution.ordered_node_ids.filter(
    (id) => snapshot.nodesById[id].issue_type !== 'disposition',
  );
  const outcome = snapshot.nodes.find((node) => node.issue_type === 'disposition')!;
  const selectedId = selectedConditionId(snapshot, selection);
  const neighbors = new Set(
    snapshot.edges.flatMap((edge) => {
      if (!selectedId) return [];
      if (edge.source === selectedId) return [edge.target];
      if (edge.target === selectedId) return [edge.source];
      return [];
    }),
  );
  const connection = (id: string) =>
    !selectedId
      ? 'none'
      : selectedId === id
        ? 'selected'
        : neighbors.has(id)
          ? 'neighbor'
          : 'other';
  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return;
    function measure() {
      if (!element) return;
      const box = element.getBoundingClientRect();
      const rects = new Map(
        Array.from(element.querySelectorAll<HTMLElement>('[data-graph-node]')).map((node) => [
          node.dataset.graphNode,
          (node.querySelector('.engine-node') ?? node).getBoundingClientRect(),
        ]),
      );
      setPaths(
        snapshot.edges.flatMap((edge) => {
          const source = rects.get(edge.source),
            target = rects.get(edge.target);
          if (!source || !target) return [];
          const sequence = edge.relationship === 'sequence';
          const nextRow = sequence && target.top > source.top + source.height / 2;
          const x1 = (nextRow ? source.left + source.width / 2 : source.right) - box.left;
          const y1 = (nextRow ? source.bottom : source.top + source.height / 2) - box.top;
          const x2 = (nextRow ? target.left + target.width / 2 : target.left) - box.left;
          const incoming = snapshot.edges.filter(
            (candidate) =>
              candidate.relationship === 'depends_on' && candidate.target === edge.target,
          );
          const port = incoming.findIndex((candidate) => candidate.id === edge.id) + 1;
          const y2 =
            (sequence
              ? nextRow
                ? target.top
                : target.top + target.height / 2
              : target.top + (target.height * port) / (incoming.length + 1)) - box.top;
          const obstructed =
            !sequence &&
            Array.from(rects.entries()).some(
              ([id, rect]) =>
                id !== edge.source &&
                id !== edge.target &&
                rect.left >= source.right &&
                rect.right <= target.left,
            );
          const upperLane = source.top + source.height / 2 < target.top + target.height / 2;
          const laneY = upperLane ? 7 : box.height - 7;
          const startX = source.left + source.width / 2 - box.left;
          const startY = (upperLane ? source.top : source.bottom) - box.top;
          const corridorX = x2 - 16;
          const d = sequence
            ? nextRow
              ? `M ${x1} ${y1} L ${x1} ${(y1 + y2) / 2} L ${x2} ${(y1 + y2) / 2} L ${x2} ${y2 - 5}`
              : `M ${x1} ${y1} L ${x2 - 5} ${y2}`
            : obstructed
              ? `M ${startX} ${startY} L ${startX} ${laneY} L ${corridorX} ${laneY} L ${corridorX} ${y2} L ${x2 - 5} ${y2}`
              : `M ${x1} ${y1} C ${x1 + (x2 - x1) * 0.5} ${y1}, ${x2 - (x2 - x1) * 0.5} ${y2}, ${x2 - 5} ${y2}`;
          return [
            {
              id: edge.id,
              source: edge.source,
              target: edge.target,
              sequence,
              related: edge.source === selectedId || edge.target === selectedId,
              d,
            },
          ];
        }),
      );
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll('[data-graph-node]').forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [snapshot, selectedId]);
  return (
    <div className="engine-graph" ref={container}>
      <svg className="engine-graph-lines" aria-hidden="true">
        <defs>
          <marker
            id="engine-arrow"
            markerWidth="6"
            markerHeight="6"
            refX="5"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L6,3 L0,6" fill="currentColor" />
          </marker>
        </defs>
        {paths.map((path) => (
          <path
            key={path.id}
            d={path.d}
            data-edge-id={path.id}
            data-source={path.source}
            data-target={path.target}
            data-relationship={path.sequence ? 'sequence' : 'depends_on'}
            className={`${path.sequence ? 'is-sequence' : ''} ${path.related ? 'is-related' : ''}`}
            markerEnd="url(#engine-arrow)"
          />
        ))}
      </svg>
      {prerequisites.map((id, index) => (
        <div
          key={id}
          data-graph-node={id}
          data-connection={connection(id)}
          style={{ gridColumn: (index % 2) + 1, gridRow: Math.floor(index / 2) + 1 }}
        >
          <NodeButton {...props} id={id} index={index} />
        </div>
      ))}
      <div
        className="engine-disposition"
        data-graph-node={outcome.id}
        data-connection={connection(outcome.id)}
        style={{ gridColumn: 3, gridRow: `1 / span ${Math.ceil(prerequisites.length / 2)}` }}
      >
        <NodeButton {...props} id={outcome.id} index={prerequisites.length} />
        <p>All prerequisites remain unresolved. No final standard supplied.</p>
      </div>
    </div>
  );
}

function ConditionContext({
  snapshot,
  select,
  id,
}: Pick<ViewProps, 'snapshot' | 'select'> & { id: string }) {
  const node = snapshot.nodesById[id];
  const mentions = snapshot.mentions.filter((mention) => mention.nodeId === id);
  return (
    <div className="engine-condition-context">
      <span className="engine-eyebrow">ENGINE REASON</span>
      <p>{node.reason}</p>
      <p className="engine-condition-counts">
        <span>{node.legal_sources.length} candidate propositions</span>
        <span>{node.legal_context.length} retrieved context mentions</span>
        <span>{node.missingRecordIds.length} missing records</span>
      </p>
      <details className="engine-details engine-condition-links">
        <summary>Linked propositions · {mentions.length} mentions</summary>
        {(['candidate-legal-source', 'retrieved-legal-context'] as const).map((category) => (
          <div key={category}>
            <h3>
              {category === 'candidate-legal-source'
                ? 'Candidate legal propositions'
                : 'Retrieved context'}
            </h3>
            {mentions
              .filter((mention) => mention.category === category)
              .map((mention) => {
                const proposition = snapshot.propositionsById[mention.propositionId];
                return (
                  <button
                    key={mention.id}
                    className="engine-linked-proposition"
                    onClick={(event) =>
                      select(
                        {
                          kind: 'proposition',
                          id: proposition.qualifiedId,
                          origin: { nodeId: id, mentionId: mention.id },
                        },
                        event.currentTarget,
                      )
                    }
                  >
                    <span>
                      <code>{proposition.shortId}</code> · {roleLabel(proposition.role)} ·{' '}
                      {proposition.support_status}
                    </span>
                    <span>{proposition.text}</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                );
              })}
            {!mentions.some((mention) => mention.category === category) && (
              <p className="engine-muted">None supplied for this condition.</p>
            )}
          </div>
        ))}
      </details>
    </div>
  );
}

export function ReasoningWorkspace(
  props: ViewProps & {
    layout: 'graph' | 'outline';
    setLayout: (layout: 'graph' | 'outline') => void;
  },
) {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 800px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 800px)');
    const update = () => setCompact(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const outline = compact || props.layout === 'outline';
  return (
    <section className="engine-view engine-workspace-view">
      <div className="engine-section-heading">
        <div>
          <h2>What must be established?</h2>
        </div>
        <div className="engine-segment" aria-label="Reasoning display">
          {(['Graph', 'Outline'] as const).map((label) => (
            <button
              key={label}
              aria-pressed={label === (outline ? 'Outline' : 'Graph')}
              disabled={compact && label === 'Graph'}
              onClick={() => props.setLayout(label === 'Graph' ? 'graph' : 'outline')}
            >
              {label === 'Graph' ? <Network size={15} /> : <List size={15} />}
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="engine-description">
        Select a condition to inspect its legal propositions and missing records.
      </p>
      <div className="engine-legend">
        <span>
          <i className="engine-line-key" />
          Prerequisite relationship
        </span>
        <span>
          <i className="engine-line-key is-sequence" />
          Investigation order
        </span>
        <span className="engine-selection-key">
          <i />
          Selected condition and its connections
        </span>
      </div>
      {!outline && <ConnectedGraph {...props} />}
      {outline && (
        <div>
          <div className="engine-path-list">
            {props.snapshot.execution.ordered_node_ids.map((id, index) => (
              <div className="engine-path-step" key={id}>
                <NodeButton {...props} id={id} index={index} />
                <ConditionContext {...props} id={id} />
              </div>
            ))}
          </div>
        </div>
      )}
      <details className="engine-details" open={outline}>
        <summary>All {props.snapshot.edges.length} relationships · accessible outline</summary>
        <Relationships {...props} />
      </details>
    </section>
  );
}

export function DecisionPath(props: ViewProps) {
  return (
    <section className="engine-view engine-path-view">
      <span className="engine-eyebrow">DECISION PATH</span>
      <h2>Every condition, still open</h2>
      <p className="engine-description">
        Select a numbered condition to inspect its candidate propositions and retrieved context. The
        inspector shows only the selected condition. Selection does not change an answer.
      </p>
      <div className="engine-path-list">
        {props.snapshot.execution.ordered_node_ids.map((id, index) => (
          <div className="engine-path-step" key={id}>
            <NodeButton {...props} id={id} index={index} />
            <ConditionContext {...props} id={id} />
          </div>
        ))}
      </div>
    </section>
  );
}

export function SourceLibrary({
  snapshot,
  selection,
  select,
  filters,
  setFilters,
}: ViewProps & {
  filters: SourceFilters;
  setFilters: (filters: SourceFilters) => void;
}) {
  const searchInput = useRef<HTMLInputElement>(null);
  const { query, role, support, condition } = filters;
  const hasFilters = Boolean(query || role !== 'all' || support !== 'all' || condition !== 'all');
  const clearFilters = () => {
    setFilters(defaultSourceFilters());
    searchInput.current?.focus();
  };
  const propositions = snapshot.propositions.filter(
    (prop) =>
      (role === 'all' || prop.role === role) &&
      (support === 'all' || prop.support_status === support) &&
      (condition === 'all' || prop.nodeIds.includes(condition)) &&
      `${prop.qualifiedId} ${prop.text} ${prop.attributed_actor ?? ''} ${prop.speaker ?? ''}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <section className="engine-view engine-library-view">
      <span className="engine-eyebrow">SOURCE LIBRARY</span>
      <h2 data-guide="source-library">
        {snapshot.raw.case_cards.length} case record · {snapshot.propositions.length} propositions
      </h2>
      <p className="engine-description">
        Propositions are engine classifications. Citation presence does not establish legal support.
      </p>
      {snapshot.raw.case_cards.map((card, index) => (
        <article className="engine-case" key={index}>
          <div>
            <FileSearch size={21} />
            <h3>{card.name}</h3>
            <StateTag>Source unverified</StateTag>
          </div>
          <small>Source label: {card.source}. Full original source not supplied.</small>
          <details className="engine-details engine-case-summary">
            <summary>Engine case summary · unverified</summary>
            <p>{card.quote}</p>
          </details>
        </article>
      ))}
      <div className="engine-filters">
        <div className="engine-search-row">
          <label className="engine-search">
            <Search size={17} />
            <input
              ref={searchInput}
              aria-label="Search imported propositions"
              placeholder="Find a proposition or actor…"
              value={query}
              onChange={(event) => setFilters({ ...filters, query: event.target.value })}
            />
          </label>
          {hasFilters && (
            <button className="engine-clear-filters" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>
        <label>
          Role
          <select
            value={role}
            onChange={(event) => setFilters({ ...filters, role: event.target.value })}
          >
            <option value="all">All roles</option>
            {Array.from(new Set(snapshot.propositions.map((prop) => prop.role))).map((value) => (
              <option key={value} value={value}>
                {roleLabel(value)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Support
          <select
            value={support}
            onChange={(event) => setFilters({ ...filters, support: event.target.value })}
          >
            <option value="all">All statuses</option>
            <option value="unreviewed">Unreviewed</option>
            <option value="blocked">Blocked</option>
          </select>
        </label>
        <label className="engine-condition-filter">
          Condition
          <select
            value={condition}
            onChange={(event) => setFilters({ ...filters, condition: event.target.value })}
          >
            <option value="all">All conditions</option>
            {snapshot.execution.ordered_node_ids.map((id) => (
              <option key={id} value={id}>
                {snapshot.nodesById[id].title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="engine-result-count" role="status">
        {propositions.length} of {snapshot.propositions.length} propositions ·{' '}
        {snapshot.mentions.length} total node mentions
      </p>
      <div className="engine-proposition-list" data-testid="engine-source-library">
        {propositions.map((prop) => (
          <button
            key={prop.qualifiedId}
            data-testid={`engine-proposition-${prop.qualifiedId}`}
            className={`engine-proposition ${selection.kind === 'proposition' && selection.id === prop.qualifiedId ? 'is-selected' : ''}`}
            aria-pressed={selection.kind === 'proposition' && selection.id === prop.qualifiedId}
            onClick={(event) =>
              select({ kind: 'proposition', id: prop.qualifiedId }, event.currentTarget)
            }
          >
            <span className="engine-proposition-top">
              <code>{prop.shortId}</code>
              <span>{roleLabel(prop.role)}</span>
              <StateTag warning={prop.support_status === 'blocked'}>{prop.support_status}</StateTag>
            </span>
            <strong>{prop.text}</strong>
            <span className="engine-muted">
              Attributed actor: {prop.attributed_actor || 'Not supplied'} · {prop.nodeIds.length}{' '}
              linked conditions
            </span>
            {(prop.support_status === 'blocked' || prop.role === 'PARTY_ARGUMENT') && (
              <span className="engine-proposition-caution">
                {prop.support_status === 'blocked'
                  ? prop.review_warnings.join(' ')
                  : 'Party argument classification. This proposition is not a court holding.'}
              </span>
            )}
          </button>
        ))}
      </div>
      {!propositions.length && (
        <p className="engine-empty">
          {snapshot.propositions.length
            ? 'No matching propositions. Adjust the search or filters.'
            : 'No propositions or source passages were supplied in this result.'}
        </p>
      )}
      <details className="engine-details">
        <summary>Engine doctrinal context · unverified</summary>
        <p className="engine-description">
          Context labels may refer to authorities with no linked source. No additional citation is
          inferred.
        </p>
        <pre>{JSON.stringify(snapshot.raw.doctrinal_thread, null, 2)}</pre>
      </details>
    </section>
  );
}

export function MissingRecords({ snapshot, selection, select }: ViewProps) {
  const selectedId = selectedConditionId(snapshot, selection);
  const selectedNode = selectedId ? snapshot.nodesById[selectedId] : undefined;
  const directCount = selectedNode
    ? snapshot.missingRecords.filter((record) => record.requiredByNodeIds.includes(selectedNode.id))
        .length
    : 0;
  const downstreamCount = selectedNode
    ? snapshot.missingRecords.filter(
        (record) =>
          record.nodeIds.includes(selectedNode.id) &&
          !record.requiredByNodeIds.includes(selectedNode.id),
      ).length
    : 0;
  return (
    <section className="engine-view engine-records-view">
      <span className="engine-eyebrow">MISSING RECORDS</span>
      <h2 data-guide="missing-records">
        {snapshot.missingRecords.length} requests · no matter documents
      </h2>
      <p className="engine-description">
        These are factual needs identified by the engine, not evidence on file. No request has been
        satisfied in this snapshot.
      </p>
      {selectedNode && (
        <div className="engine-record-context">
          <span className="engine-eyebrow">SELECTED CONDITION</span>
          <strong>{selectedNode.title}</strong>
          <span>
            {directCount
              ? `${directCount} directly required request${directCount === 1 ? '' : 's'} highlighted below.`
              : downstreamCount
                ? `${downstreamCount} prerequisite record request${downstreamCount === 1 ? '' : 's'} highlighted below.`
                : 'No requests are linked to this condition.'}{' '}
            All requests remain visible.
          </span>
        </div>
      )}
      <div className="engine-records">
        {snapshot.missingRecords.map((record, index) => {
          const direct = Boolean(
            selectedNode && record.requiredByNodeIds.includes(selectedNode.id),
          );
          const downstream = Boolean(
            selectedNode && !direct && record.nodeIds.includes(selectedNode.id),
          );
          return (
            <article
              key={record.id}
              className={`engine-record ${direct || downstream ? 'is-related' : ''}`}
              data-record-id={record.id}
              data-selection-relation={direct ? 'direct' : downstream ? 'downstream' : 'none'}
            >
              <span className="engine-index">{String(index + 1).padStart(2, '0')}</span>
              <div>
                <div className="engine-record-heading">
                  <h3>
                    {record.requiredByNodeIds
                      .map((id) => snapshot.nodesById[id].title)
                      .join(' · ') || 'Requested record'}
                  </h3>
                  <StateTag>Record needed</StateTag>
                </div>
                <p className="engine-record-request">{record.text}</p>
                <div className="engine-record-links">
                  {record.nodeIds.map((id) => (
                    <button
                      key={id}
                      className="engine-text-button"
                      onClick={(event) => select({ kind: 'node', id }, event.currentTarget)}
                    >
                      {record.requiredByNodeIds.includes(id)
                        ? 'Inspect condition'
                        : 'Downstream determination'}
                      : {snapshot.nodesById[id].title}
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <div className="engine-notice">
        Document uploads, verification and scenario recomputation are not available in this
        read-only import.
      </div>
    </section>
  );
}

export function EngineSynthesis({ snapshot }: ViewProps) {
  return (
    <section className="engine-view engine-synthesis-view">
      <span className="engine-eyebrow">ENGINE SYNTHESIS</span>
      <h2>Read the engine’s account</h2>
      <p className="engine-description">
        Generated by the Python research system. Citations, interpretation and legal applicability
        remain unreviewed. Law-as-of date and reviewer were not supplied.
      </p>
      <div className="engine-notice">
        This prose is imported output, not a reviewed legal opinion. The underlying result remains
        unresolved.
      </div>
      {Object.entries(snapshot.sections).map(([title, content]) => (
        <details className="engine-synthesis engine-details" key={title}>
          <summary>
            {title}
            <span>{content.length.toLocaleString()} characters</span>
          </summary>
          <div className="engine-synthesis-text">{content}</div>
        </details>
      ))}
    </section>
  );
}
