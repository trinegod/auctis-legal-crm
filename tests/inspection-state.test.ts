import { describe, expect, it } from 'vitest';
import {
  backInspectionLocation,
  createInspectionHistory,
  defaultSourceFilters,
  nextInspectionLocation,
  replaceInspectionLocation,
  selectionEquals,
  snapshotLocation,
  type InspectionLocation,
  type Selection,
} from '../src/features/engine-import/inspection-state';

const inventedSelection: Selection = {
  kind: 'proposition',
  id: 'invented-source:statement-a',
  origin: { nodeId: 'invented-condition-03', mentionId: 'invented-candidate-occurrence-2' },
};
function location(overrides: Partial<InspectionLocation> = {}): InspectionLocation {
  return {
    view: 'Source Library',
    selection: {
      ...inventedSelection,
      origin: { ...inventedSelection.origin! },
    },
    filters: {
      query: '  Invented statement — α  ',
      role: 'COURT_RULE',
      support: 'unreviewed',
      condition: 'invented-condition-03',
    },
    layout: 'outline',
    ...overrides,
  };
}

describe('volatile imported inspection context', () => {
  it('creates independent, empty source filters without shared mutable defaults', () => {
    const first = defaultSourceFilters();
    first.query = 'invented text';
    first.condition = 'invented-node';
    expect(defaultSourceFilters()).toEqual({
      query: '',
      role: 'all',
      support: 'all',
      condition: 'all',
    });
  });

  it('distinguishes node identity from the same opaque proposition identifier', () => {
    expect(
      selectionEquals({ kind: 'node', id: 'a:b-c' }, { kind: 'proposition', id: 'a:b-c' }),
    ).toBe(false);
    expect(selectionEquals({ kind: 'node', id: 'a:b-c' }, { kind: 'node', id: 'a:b_c' })).toBe(
      false,
    );
  });

  it('treats the same proposition in different conditions as distinct inspection origins', () => {
    expect(
      selectionEquals(inventedSelection, {
        ...inventedSelection,
        origin: { ...inventedSelection.origin!, nodeId: 'invented-condition-04' },
      }),
    ).toBe(false);
  });

  it('distinguishes candidate and context occurrences within the same condition', () => {
    expect(
      selectionEquals(inventedSelection, {
        ...inventedSelection,
        origin: { ...inventedSelection.origin!, mentionId: 'invented-context-occurrence-2' },
      }),
    ).toBe(false);
  });

  it('does not infer a mention origin from a canonical library selection', () => {
    expect(
      selectionEquals(inventedSelection, {
        kind: inventedSelection.kind,
        id: inventedSelection.id,
      }),
    ).toBe(false);
    expect(
      selectionEquals(
        { kind: 'proposition', id: 'invented:a', origin: { nodeId: 'invented-condition' } },
        {
          kind: 'proposition',
          id: 'invented:a',
          origin: { nodeId: 'invented-condition', mentionId: undefined },
        },
      ),
    ).toBe(true);
  });

  it('supports an empty import context without manufacturing a selection', () => {
    expect(selectionEquals(null, null)).toBe(true);
    expect(selectionEquals(null, inventedSelection)).toBe(false);
    expect(selectionEquals(inventedSelection, null)).toBe(false);
    expect(snapshotLocation(location({ selection: null })).selection).toBeNull();
  });

  it('detaches filters, selection and mention origin while preserving exact UI strings', () => {
    const input = location();
    const saved = snapshotLocation(input);
    expect(saved).toEqual(input);
    expect(saved.filters).not.toBe(input.filters);
    expect(saved.selection).not.toBe(input.selection);
    expect(saved.selection?.origin).not.toBe(input.selection?.origin);
    input.filters.query = 'changed';
    input.selection!.origin!.mentionId = 'changed';
    expect(saved.filters.query).toBe('  Invented statement — α  ');
    expect(saved.selection?.origin?.mentionId).toBe('invented-candidate-occurrence-2');
  });

  it('copies only the specified UI fields rather than an attached engine payload', () => {
    const input = { ...location(), snapshot: { question: 'invented attached payload' } };
    expect(snapshotLocation(input)).not.toHaveProperty('snapshot');
  });
});

describe('inspection history journeys', () => {
  it('returns from a passage to the exact condition section used to open it', () => {
    const condition = location({
      selection: { kind: 'node', id: 'invented-condition-03' },
      inspectorSection: 'candidates',
    });
    const state = nextInspectionLocation(
      createInspectionHistory(condition),
      location({ inspectorSection: 'passages' }),
    );
    expect(state.current.inspectorSection).toBe('passages');
    expect(backInspectionLocation(state).current).toEqual(condition);
  });

  it('treats an omitted section as overview without creating an extra Back step', () => {
    const state = createInspectionHistory(location());
    expect(nextInspectionLocation(state, location({ inspectorSection: 'overview' }))).toBe(state);
    expect(
      nextInspectionLocation(state, location({ inspectorSection: 'context' })).history,
    ).toHaveLength(1);
    expect(snapshotLocation(location({ inspectorSection: 'records' })).inspectorSection).toBe(
      'records',
    );
  });

  it('returns to the exact source query, filters, route, layout and occurrence', () => {
    const original = location();
    let state = createInspectionHistory(original);
    state = nextInspectionLocation(
      state,
      location({
        view: 'Decision Path',
        selection: { kind: 'node', id: 'invented-condition-04' },
        filters: defaultSourceFilters(),
        layout: 'graph',
      }),
    );
    state = nextInspectionLocation(
      state,
      location({
        view: 'Missing Records',
        selection: { kind: 'node', id: 'invented-disposition' },
      }),
    );
    const once = backInspectionLocation(state);
    expect(once.current.view).toBe('Decision Path');
    expect(once.current.layout).toBe('graph');
    const twice = backInspectionLocation(once);
    expect(twice.current).toEqual(original);
    expect(twice.history).toEqual([]);
    expect(state.current.view).toBe('Missing Records');
    expect(state.history).toHaveLength(2);
  });

  it('records a different mention of the same canonical proposition', () => {
    const initial = createInspectionHistory(location());
    const changed = nextInspectionLocation(
      initial,
      location({
        selection: {
          ...inventedSelection,
          origin: { nodeId: 'invented-condition-03', mentionId: 'invented-context-occurrence-2' },
        },
      }),
    );
    expect(changed.history).toHaveLength(1);
    expect(backInspectionLocation(changed).current.selection).toEqual(inventedSelection);
  });

  it('leaves empty Back and repeated identical selection as no-ops', () => {
    const state = createInspectionHistory(location());
    expect(backInspectionLocation(state)).toBe(state);
    expect(nextInspectionLocation(state, snapshotLocation(state.current))).toBe(state);
    expect(replaceInspectionLocation(state, snapshotLocation(state.current))).toBe(state);
    expect(state.history).toEqual([]);
  });

  it.each(['view', 'filters', 'layout'] as const)(
    'retains a changed %s context in Back history',
    (field) => {
      const next = location();
      if (field === 'view') next.view = 'Workspace';
      if (field === 'filters') next.filters.query = 'different invented query';
      if (field === 'layout') next.layout = 'graph';
      const state = nextInspectionLocation(createInspectionHistory(location()), next);
      expect(state.history).toHaveLength(1);
      expect(backInspectionLocation(state).current).toEqual(location());
    },
  );

  it('keeps only the 50 most recent return locations after a long review session', () => {
    let state = createInspectionHistory(
      location({ selection: { kind: 'node', id: 'invented-0' } }),
    );
    for (let index = 1; index <= 65; index += 1) {
      state = nextInspectionLocation(
        state,
        location({ selection: { kind: 'node', id: `invented-${index}` } }),
      );
    }
    expect(state.history).toHaveLength(50);
    expect(state.history[0].selection?.id).toBe('invented-15');
    expect(state.history.at(-1)?.selection?.id).toBe('invented-64');
    expect(state.current.selection?.id).toBe('invented-65');
  });

  it('updates filters without inserting a Back entry or altering saved previous context', () => {
    const initial = createInspectionHistory(location());
    const visited = nextInspectionLocation(initial, location({ view: 'Workspace' }));
    const edited = location({ view: 'Workspace', filters: defaultSourceFilters() });
    const replaced = replaceInspectionLocation(visited, edited);
    edited.filters.query = 'later external mutation';
    expect(replaced.current.filters.query).toBe('');
    expect(replaced.history).toHaveLength(1);
    expect(backInspectionLocation(replaced).current).toEqual(initial.current);
    expect(visited.current.filters.query).toBe('  Invented statement — α  ');
  });

  it('starts a replacement session without stale origins or prior snapshot history', () => {
    const oldState = nextInspectionLocation(
      createInspectionHistory(location()),
      location({ view: 'Missing Records' }),
    );
    const nextSession = createInspectionHistory({
      view: 'Workspace',
      selection: { kind: 'node', id: 'different-invented-import-node' },
      filters: defaultSourceFilters(),
      layout: 'graph',
    });
    expect(nextSession.history).toEqual([]);
    expect(nextSession.current.selection).not.toHaveProperty('origin');
    expect(nextSession.current.filters.query).toBe('');
    expect(oldState.history).toHaveLength(1);
    expect(oldState.current.selection?.origin?.nodeId).toBe('invented-condition-03');
  });
});
