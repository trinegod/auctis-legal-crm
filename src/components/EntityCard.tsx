import { ArrowUpRight, Link2 } from 'lucide-react';
import { entitiesById } from '../data/fixture';
import { useWorkspace } from '../state/workspace';
import { Badge, StatusIcon } from './primitives';
export function EntityCard({
  id,
  compact = false,
  className = '',
}: {
  id: string;
  compact?: boolean;
  className?: string;
}) {
  const { selectedId, select, evaluation } = useWorkspace();
  const entity = entitiesById[id];
  if (!entity) return null;
  const state = evaluation.states[id];
  const tone = state?.tone ?? 'neutral';
  return (
    <button
      type="button"
      data-testid={`node-${id}`}
      data-entity-id={id}
      aria-pressed={selectedId === id}
      onClick={() => select(id)}
      className={`entity-card tone-${tone} ${selectedId === id ? 'selected' : ''} ${compact ? 'compact' : ''} ${entity.kind === 'argument' ? `stance-${entity.stance}` : ''} ${className}`}
    >
      <div className="card-meta">
        <span className="entity-kind">
          {entity.kind === 'argument'
            ? `${entity.stance === 'supports' ? 'Supporting' : entity.stance === 'undermines' ? 'Undermining' : 'Qualifying'} argument`
            : entity.kind.replaceAll('_', ' ')}
        </span>
        <ArrowUpRight size={15} aria-hidden="true" />
      </div>
      <div className="entity-title">
        <span className="node-icon">
          <StatusIcon tone={tone} size={17} />
        </span>
        <h3>{entity.title}</h3>
      </div>
      {!compact && <p>{entity.summary}</p>}
      <div className="card-foot">
        <Badge tone={tone}>{state?.label ?? 'Illustrative'}</Badge>
        {!compact && (
          <span className="link-count" title="Linked reasoning items">
            <Link2 size={13} aria-hidden="true" />
            {entity.relatedIds.length}
          </span>
        )}
      </div>
    </button>
  );
}
export function EntityRow({ id, suffix }: { id: string; suffix?: string }) {
  const { select, evaluation, selectedId } = useWorkspace();
  const entity = entitiesById[id];
  if (!entity) return null;
  const state = evaluation.states[id];
  return (
    <button
      className={`entity-row ${selectedId === id ? 'selected' : ''}`}
      onClick={() => select(id)}
      aria-pressed={selectedId === id}
    >
      <span className={`row-icon tone-${state?.tone ?? 'neutral'}`}>
        <StatusIcon tone={state?.tone} />
      </span>
      <span>
        <strong>{entity.title}</strong>
        <small>{suffix ?? state?.label ?? 'Synthetic demo'}</small>
      </span>
      <ArrowUpRight size={16} aria-hidden="true" />
    </button>
  );
}
