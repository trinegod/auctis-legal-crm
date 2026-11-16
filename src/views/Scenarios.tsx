import { useState } from 'react';
import {
  ArrowUpRight,
  ArrowRight,
  RotateCcw,
  Undo2,
  GitCompareArrows,
  FlaskConical,
  LockKeyhole,
} from 'lucide-react';
import { entitiesById } from '../data/fixture';
import type { ScenarioInputs } from '../domain';
import { useWorkspace } from '../state/workspace';
import { Badge, SectionTitle } from '../components/primitives';
const controllerLabels = {
  unknown: 'Unknown',
  assumed_controller: 'Assumed controller',
  assumed_noncontroller: 'Assumed non-controller',
};
const disclosureLabels = {
  unknown: 'Unknown',
  synthetic_adverse: 'Synthetic adverse information',
  synthetic_complete: 'Synthetic complete information',
};
export function Scenarios() {
  const {
    inputs,
    updateInputs,
    reset,
    undo,
    canUndo,
    evaluation,
    baseline,
    select,
    storageMessage,
  } = useWorkspace();
  const [compare, setCompare] = useState(false);
  const modified =
    inputs.controllerStatus !== 'unknown' || inputs.materialDisclosureEvidence !== 'unknown';
  return (
    <div className="padded-view scenario-view">
      <SectionTitle eyebrow="TEST AN ASSUMPTION" title="Scenario Lab">
        <Badge tone="blue">Illustrative logic</Badge>
      </SectionTitle>
      <p className="view-intro">
        Change a fictional input. See the reasoning change. Keep the original assessment in view.
      </p>
      <div className="scenario-presets">
        <span>TRY AN EXAMPLE</span>
        <button
          className="button"
          onClick={() =>
            updateInputs(
              { controllerStatus: 'unknown', materialDisclosureEvidence: 'synthetic_adverse' },
              'Applied adverse disclosure scenario',
            )
          }
        >
          Adverse disclosure
          <ArrowUpRight size={14} />
        </button>
        <button
          className="button"
          onClick={() =>
            updateInputs(
              {
                controllerStatus: 'assumed_noncontroller',
                materialDisclosureEvidence: 'synthetic_complete',
              },
              'Applied alternate branch scenario',
            )
          }
        >
          Alternate branch
          <ArrowUpRight size={14} />
        </button>
      </div>
      <section className="scenario-inputs" aria-labelledby="fictional-facts">
        <div className="panel-top">
          <h3 id="fictional-facts">
            <FlaskConical size={17} />
            Fictional facts
          </h3>
          <span>Two independent inputs</span>
        </div>
        <div className="field-grid">
          <label>
            Controller status
            <select
              aria-label="Controller status"
              value={inputs.controllerStatus}
              onChange={(event) =>
                updateInputs(
                  {
                    ...inputs,
                    controllerStatus: event.target.value as ScenarioInputs['controllerStatus'],
                  },
                  'Changed controller assumption',
                )
              }
            >
              {Object.entries(controllerLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <small>Changes which analytical branch can be explored.</small>
          </label>
          <label>
            Disclosure evidence
            <select
              aria-label="Disclosure evidence"
              value={inputs.materialDisclosureEvidence}
              onChange={(event) =>
                updateInputs(
                  {
                    ...inputs,
                    materialDisclosureEvidence: event.target
                      .value as ScenarioInputs['materialDisclosureEvidence'],
                  },
                  'Changed fictional disclosure evidence',
                )
              }
            >
              {Object.entries(disclosureLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <small>Changes the concern; does not verify legal adequacy.</small>
          </label>
        </div>
        <div className="scenario-actionbar">
          <span>
            <span className={`small-dot tone-${modified ? 'blue' : 'neutral'}`} />
            {modified ? 'Fictional inputs modified' : 'Original baseline'}
          </span>
          <button className="text-button" disabled={!canUndo} onClick={undo}>
            <Undo2 size={16} />
            Undo change
          </button>
          <button className="text-button" disabled={!modified} onClick={reset}>
            <RotateCcw size={15} />
            Restore baseline
          </button>
        </div>
      </section>
      <section className="scenario-assessment">
        <div>
          <span className="eyebrow">CURRENT PROVISIONAL ASSESSMENT</span>
          <h3>Undetermined</h3>
          <p>{evaluation.assessment.explanation}</p>
        </div>
        <Badge tone="amber">Attorney review required</Badge>
      </section>
      <div className="comparison-heading">
        <h3>What changed</h3>
        <button
          className={`button ${compare ? 'is-active' : ''}`}
          aria-pressed={compare}
          onClick={() => setCompare((value) => !value)}
        >
          <GitCompareArrows size={17} />
          Compare baseline
        </button>
      </div>
      {compare && (
        <section className="comparison" aria-label="Baseline comparison">
          <div className="comparison-table" role="table" aria-label="Baseline and current scenario">
            <div role="row" className="comparison-row comparison-header">
              <span role="columnheader">Condition</span>
              <span role="columnheader">Baseline</span>
              <span role="columnheader">Current scenario</span>
            </div>
            <CompareRow
              label="Controller status"
              before="Unknown"
              after={controllerLabels[inputs.controllerStatus]}
            />
            <CompareRow
              label="Disclosure evidence"
              before="Unknown"
              after={disclosureLabels[inputs.materialDisclosureEvidence]}
            />
            {['branch_mfw_review', 'branch_corwin_candidate', 'cond_stockholder_vote'].map((id) => (
              <CompareRow
                key={id}
                label={entitiesById[id].title}
                before={baseline.states[id].label}
                after={evaluation.states[id].label}
              />
            ))}
            <CompareRow label="Overall assessment" before="Undetermined" after="Undetermined" />
          </div>
        </section>
      )}
      {evaluation.changes.length ? (
        <div className="changes-list">
          {evaluation.changes.map((change) => (
            <section className="change-card" key={change.id}>
              <span className="change-symbol">
                <ArrowRight size={17} />
              </span>
              <div>
                <h4>
                  {change.field === 'controllerStatus'
                    ? 'Controller assumption'
                    : 'Disclosure information'}
                </h4>
                <p>{change.explanation}</p>
                <div className="affected-links">
                  {change.affectedIds.map((id) => (
                    <button onClick={() => select(id)} key={id} title={id}>
                      {entitiesById[id]?.title ?? id}
                      <ArrowUpRight size={12} />
                    </button>
                  ))}
                </div>
                <details className="ids-details">
                  <summary>Inspect affected IDs</summary>
                  <code>{change.affectedIds.join('\n')}</code>
                </details>
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="baseline-empty">
          <GitCompareArrows size={23} />
          <div>
            <strong>You’re looking at the baseline.</strong>
            <p>Change either input above to reveal affected reasoning and compare scenarios.</p>
          </div>
        </div>
      )}
      <div className="scenario-storage">
        <LockKeyhole size={14} />
        <span>{storageMessage}</span>
      </div>
      <p className="view-footnote">
        This engine demonstrates conditional navigation. It does not evaluate real legal claims or
        predict outcomes.
      </p>
    </div>
  );
}
function CompareRow({ label, before, after }: { label: string; before: string; after: string }) {
  return (
    <div className={`comparison-row ${before !== after ? 'changed' : ''}`} role="row">
      <span role="cell">{label}</span>
      <span role="cell">{before}</span>
      <span role="cell">
        {after}
        {before !== after && <span className="changed-label">Changed</span>}
      </span>
    </div>
  );
}
