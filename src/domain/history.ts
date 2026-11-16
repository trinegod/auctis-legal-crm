import { baselineInputs } from './inputs';
import { ScenarioInputsSchema, type ScenarioInputs } from './schema';

export interface ScenarioHistory {
  present: ScenarioInputs;
  past: ScenarioInputs[];
}
export type ScenarioAction =
  { type: 'set'; inputs: ScenarioInputs } | { type: 'undo' } | { type: 'reset' };

export function createScenarioHistory(inputs: ScenarioInputs = baselineInputs): ScenarioHistory {
  return { present: ScenarioInputsSchema.parse(inputs), past: [] };
}

/** No timestamps or side effects: the UI supplies its separate, nonpersistent session activity. */
export function scenarioHistoryReducer(
  history: ScenarioHistory,
  action: ScenarioAction,
): ScenarioHistory {
  if (action.type === 'undo') {
    const previous = history.past.at(-1);
    return previous ? { present: { ...previous }, past: history.past.slice(0, -1) } : history;
  }
  const next =
    action.type === 'reset' ? { ...baselineInputs } : ScenarioInputsSchema.parse(action.inputs);
  if (
    next.controllerStatus === history.present.controllerStatus &&
    next.materialDisclosureEvidence === history.present.materialDisclosureEvidence
  )
    return history;
  return { present: next, past: [...history.past, { ...history.present }].slice(-50) };
}
