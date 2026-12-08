import { useState } from 'react';
import { Network, List, ArrowUpRight, CircleHelp, GitBranch } from 'lucide-react';
import { EntityCard, EntityRow } from '../components/EntityCard';
import { SectionTitle } from '../components/primitives';
import { useWorkspace } from '../state/workspace';
import { fixture, entitiesById } from '../data/fixture';
const graphIds = [
  'assessment_standard_review',
  'cond_controller_status',
  'cond_disclosure_adequacy',
  'cond_stockholder_vote',
  'arg_disclosure_completeness',
  'arg_disclosure_vulnerability',
];
export function Workspace({
  outline: suppliedOutline,
  onOutlineChange,
}: { outline?: boolean; onOutlineChange?: (outline: boolean) => void } = {}) {
  const { navigate, evaluation } = useWorkspace();
  const [localOutline, setLocalOutline] = useState(false);
  const outline = suppliedOutline ?? localOutline;
  const setOutline = onOutlineChange ?? setLocalOutline;
  return (
    <div className="workspace-view">
      <div className="canvas-toolbar">
        <div>
          <Network size={17} />
          <h2>Reasoning map</h2>
          <span className="muted count-label">6 connected items</span>
        </div>
        <div className="segmented" aria-label="Reasoning display">
          <button aria-pressed={!outline} onClick={() => setOutline(false)}>
            <Network size={15} />
            Graph
          </button>
          <button aria-pressed={outline} onClick={() => setOutline(true)}>
            <List size={16} />
            Outline
          </button>
        </div>
      </div>
      <div
        className={`reasoning-canvas ${outline ? 'outline-mode' : ''}`}
        aria-label={outline ? 'Reasoning outline' : 'Interactive reasoning map'}
      >
        {outline ? (
          <>
            <div className="outline-grid">
              {graphIds.map((id) => (
                <EntityCard key={id} id={id} />
              ))}
            </div>
            <div className="outline-relations">
              <h3>Connections</h3>
              <ul>
                {fixture.edges
                  .filter((edge) => graphIds.includes(edge.fromId) && graphIds.includes(edge.toId))
                  .map((edge) => (
                    <li key={edge.id}>
                      {entitiesById[edge.fromId].title}{' '}
                      <strong>{edge.relationship.replaceAll('-', ' ')}</strong>{' '}
                      {entitiesById[edge.toId].title}.
                    </li>
                  ))}
              </ul>
            </div>
          </>
        ) : (
          <div className="graph-layout">
            <svg
              className="graph-edges"
              viewBox="0 0 900 400"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="4"
                  markerHeight="4"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                </marker>
              </defs>
              <path d="M450 105 V116 Q450 124 430 124 H165 Q150 124 150 137 V145" />
              <path d="M450 105 V145" />
              <path d="M450 105 V116 Q450 124 470 124 H735 Q750 124 750 137 V145" />
              <path
                className="edge-green"
                d="M245 295 V282 Q245 274 260 274 H430 Q450 274 450 263 V252"
              />
              <path
                className="edge-coral"
                d="M655 295 V282 Q655 274 640 274 H470 Q450 274 450 263 V252"
              />
            </svg>
            <span className="graph-note note-conditions">DEPENDS ON</span>
            <span className="graph-note note-arguments">COMPETING REASONING</span>
            <div className="graph-root">
              <EntityCard id="assessment_standard_review" compact />
            </div>
            <div className="graph-conditions">
              {graphIds.slice(1, 4).map((id) => (
                <EntityCard key={id} id={id} compact />
              ))}
            </div>
            <div className="graph-arguments">
              {graphIds.slice(4).map((id) => (
                <EntityCard key={id} id={id} compact />
              ))}
            </div>
          </div>
        )}
        <div className="canvas-caption">
          <span>
            <span className="legend-line" />
            Dependency
          </span>
          <span>
            <span className="legend-dot green" />
            Support
          </span>
          <span>
            <span className="legend-dot coral" />
            Challenge
          </span>
          <span className="caption-instruction">
            Select an item to inspect its reasoning <ArrowUpRight size={13} />
          </span>
        </div>
      </div>
      <div className="workspace-lower">
        <section className="panel questions-preview">
          <SectionTitle title="Questions that matter">
            <button className="text-button" onClick={() => navigate('open-questions')}>
              View all
              <ArrowUpRight size={15} />
            </button>
          </SectionTitle>
          {evaluation.openQuestionIds.slice(0, 2).map((id) => (
            <EntityRow key={id} id={id} />
          ))}
        </section>
        <section className="next-step">
          <span className="next-step-icon">
            <GitBranch size={20} />
          </span>
          <h3>One question. Distinct paths.</h3>
          <p>
            Follow the controller and non-controller branches without collapsing their conditions.
          </p>
          <button className="text-button" onClick={() => navigate('decision-path')}>
            Open Decision Path
            <ArrowUpRight size={15} />
          </button>
        </section>
      </div>
      <p className="view-footnote">
        <CircleHelp size={13} />
        Connections illustrate the fixture’s reasoning structure. They do not establish legal
        support.
      </p>
    </div>
  );
}
