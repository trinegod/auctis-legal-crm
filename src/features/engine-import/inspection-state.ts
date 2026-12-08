import type { EngineView } from './EngineViews';

/** Volatile navigation context, never legal review or source verification state. */
export type Origin = { nodeId: string; mentionId?: string };
export type Selection = {
  kind: 'node' | 'proposition';
  id: string;
  origin?: Origin;
};
export type SourceFilters = {
  query: string;
  role: string;
  support: string;
  condition: string;
};
export type InspectorSection = 'overview' | 'candidates' | 'context' | 'records' | 'passages';
export type InspectionLocation = {
  view: EngineView;
  selection: Selection | null;
  filters: SourceFilters;
  layout: 'graph' | 'outline';
  inspectorSection?: InspectorSection;
};
export type InspectionHistory = {
  current: InspectionLocation;
  history: InspectionLocation[];
};

const HISTORY_LIMIT = 50;

export function defaultSourceFilters(): SourceFilters {
  return { query: '', role: 'all', support: 'all', condition: 'all' };
}

/** A canonical proposition can have distinct condition-level occurrences. */
export function selectionEquals(left: Selection | null, right: Selection | null): boolean {
  if (!left || !right) return left === right;
  return (
    left.kind === right.kind &&
    left.id === right.id &&
    left.origin?.nodeId === right.origin?.nodeId &&
    left.origin?.mentionId === right.origin?.mentionId
  );
}

/**
 * Copy only UI fields. IDs and search text stay exact and in memory; this is not a
 * persistence format. DOM focus targets and the engine snapshot belong to callers.
 */
export function snapshotLocation(location: InspectionLocation): InspectionLocation {
  const selection = location.selection;
  return {
    view: location.view,
    selection: selection
      ? {
          kind: selection.kind,
          id: selection.id,
          ...(selection.origin
            ? {
                origin: {
                  nodeId: selection.origin.nodeId,
                  ...(selection.origin.mentionId !== undefined
                    ? { mentionId: selection.origin.mentionId }
                    : {}),
                },
              }
            : {}),
        }
      : null,
    filters: {
      query: location.filters.query,
      role: location.filters.role,
      support: location.filters.support,
      condition: location.filters.condition,
    },
    layout: location.layout,
    ...(location.inspectorSection !== undefined
      ? { inspectorSection: location.inspectorSection }
      : {}),
  };
}

function locationEquals(left: InspectionLocation, right: InspectionLocation): boolean {
  return (
    left.view === right.view &&
    selectionEquals(left.selection, right.selection) &&
    left.layout === right.layout &&
    (left.inspectorSection ?? 'overview') === (right.inspectorSection ?? 'overview') &&
    left.filters.query === right.filters.query &&
    left.filters.role === right.filters.role &&
    left.filters.support === right.filters.support &&
    left.filters.condition === right.filters.condition
  );
}

/** Start a new import session, or reset it after a successful replacement/clear. */
export function createInspectionHistory(location: InspectionLocation): InspectionHistory {
  return { current: snapshotLocation(location), history: [] };
}

/** Record an intentional navigation step. Identical locations do not add Back entries. */
export function nextInspectionLocation(
  state: InspectionHistory,
  next: InspectionLocation,
): InspectionHistory {
  if (locationEquals(state.current, next)) return state;
  return {
    current: snapshotLocation(next),
    history: [...state.history.slice(-(HISTORY_LIMIT - 1)), state.current].map(snapshotLocation),
  };
}

/** Restore the whole prior UI context, not just a canonical proposition identifier. */
export function backInspectionLocation(state: InspectionHistory): InspectionHistory {
  const previous = state.history.at(-1);
  if (!previous) return state;
  return {
    current: snapshotLocation(previous),
    history: state.history.slice(0, -1).map(snapshotLocation),
  };
}

/** Update the current context without creating a Back entry; prior entries remain intact. */
export function replaceInspectionLocation(
  state: InspectionHistory,
  next: InspectionLocation,
): InspectionHistory {
  if (locationEquals(state.current, next)) return state;
  return {
    current: snapshotLocation(next),
    history: state.history.map(snapshotLocation),
  };
}
