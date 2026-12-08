import { createContext, useContext } from 'react';
import type { ScenarioInputs } from '../domain';
import { evaluateScenario } from '../domain';

export type View =
  | 'workspace'
  | 'decision-path'
  | 'arguments'
  | 'authorities'
  | 'open-questions'
  | 'scenarios'
  | 'activity';
export const viewLabels: Record<View, string> = {
  workspace: 'Workspace',
  'decision-path': 'Decision Path',
  arguments: 'Arguments',
  authorities: 'Authorities',
  'open-questions': 'Open Questions',
  scenarios: 'Scenario Lab',
  activity: 'Activity',
};
export interface LocalEvent {
  id: string;
  time: string;
  title: string;
  before: ScenarioInputs;
  after: ScenarioInputs;
  affectedIds: string[];
}
export interface WorkspaceState {
  view: View;
  navigate: (view: View) => void;
  /** Temporary guide navigation; never changes scenario inputs or saved preferences. */
  previewNavigation: (view: View, selectedId?: string) => void;
  preserveNavigation: () => () => void;
  selectedId: string;
  select: (id: string) => void;
  selectBack: () => void;
  canSelectBack: boolean;
  inputs: ScenarioInputs;
  updateInputs: (inputs: ScenarioInputs, title: string) => void;
  undo: () => void;
  canUndo: boolean;
  reset: () => void;
  evaluation: ReturnType<typeof evaluateScenario>;
  baseline: ReturnType<typeof evaluateScenario>;
  events: LocalEvent[];
  storageMessage: string;
  announcement: string;
}
export const WorkspaceContext = createContext<WorkspaceState | null>(null);
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error('Workspace provider missing');
  return context;
}
export function readView(): View {
  const value = window.location.hash.replace('#/', '').split('?')[0];
  return Object.hasOwn(viewLabels, value) ? (value as View) : 'workspace';
}
