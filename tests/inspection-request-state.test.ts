import { describe, expect, it } from 'vitest';
import { parseEngineResult } from '../src/engine';
import { SNAPSHOT_ADAPTER_ID } from '../src/engine/snapshot-adapter';
import {
  INSPECTION_RESULT_VERSION,
  type InspectionResult,
} from '../src/providers/engine-inspection';
import {
  initialRequestState,
  inspectionRequestReducer as reduce,
} from '../src/features/engine-import/request-state';
import { neutralSnapshotFixture } from './fixtures/neutral-snapshot';

const source = 'connected-stored-snapshot' as const;
function result(requestId: number): InspectionResult {
  return Object.freeze({
    version: INSPECTION_RESULT_VERSION,
    requestId,
    adapterId: SNAPSHOT_ADAPTER_ID,
    backendSchemaVersion: null,
    execution: 'not-executed',
    acquired: Object.freeze({
      snapshot: parseEngineResult(neutralSnapshotFixture()),
      origin: 'local-service',
      name: 'Neutral fixture',
      bytes: 1,
      receivedAt: '2026-12-03T00:00:00Z',
    }),
  });
}
function accepted() {
  const state = reduce(initialRequestState, { type: 'start', requestId: 1, source });
  return reduce(state, { type: 'accept', requestId: 1, result: result(1) });
}
describe('explicit request lifecycle and last accepted workspace', () => {
  it.each(['error', 'timeout', 'rejected'] as const)(
    'preserves the accepted object through %s and a late completion',
    (phase) => {
      const before = accepted();
      const pending = reduce(before, { type: 'start', requestId: 2, source });
      const failed = reduce(pending, { type: 'fail', requestId: 2, phase });
      expect(failed.accepted).toBe(before.accepted);
      expect(failed.phase).toBe(phase);
      expect(reduce(failed, { type: 'accept', requestId: 2, result: result(2) })).toBe(failed);
    },
  );
  it('cancels on exit and discards all late accept/failure events', () => {
    const before = accepted();
    const pending = reduce(before, { type: 'start', requestId: 2, source });
    const cancelled = reduce(pending, { type: 'invalidate', requestId: 3 });
    expect(cancelled.phase).toBe('cancelled');
    expect(cancelled.accepted).toBe(before.accepted);
    expect(reduce(cancelled, { type: 'accept', requestId: 2, result: result(2) })).toBe(cancelled);
    expect(reduce(cancelled, { type: 'fail', requestId: 2, phase: 'error' })).toBe(cancelled);
  });
  it('clear removes accepted output and cannot be reversed by a late result', () => {
    const pending = reduce(accepted(), { type: 'start', requestId: 2, source });
    const cleared = reduce(pending, { type: 'invalidate', requestId: 3, clear: true });
    expect(cleared).toEqual({ phase: 'idle', requestId: 3, source: null, accepted: null });
    expect(reduce(cleared, { type: 'accept', requestId: 2, result: result(2) })).toBe(cleared);
  });
  it('retry requires a fresh request identity and only that request can replace the result', () => {
    const before = accepted();
    const pending = reduce(before, { type: 'start', requestId: 2, source });
    const failure = reduce(pending, { type: 'fail', requestId: 2, phase: 'error' });
    expect(reduce(failure, { type: 'start', requestId: 2, source })).toBe(failure);
    const retry = reduce(failure, { type: 'start', requestId: 3, source });
    expect(reduce(retry, { type: 'accept', requestId: 2, result: result(2) })).toBe(retry);
    const next = result(3);
    expect(reduce(retry, { type: 'accept', requestId: 3, result: next }).accepted).toBe(next);
  });
  it.each([
    { version: 'unsupported' },
    { requestId: 99 },
    { adapterId: 'unknown' },
    { backendSchemaVersion: 'unapproved' },
    { execution: 'live' },
  ])('rejects an incompatible response envelope without replacing valid data', (mutation) => {
    const before = accepted();
    const pending = reduce(before, { type: 'start', requestId: 2, source });
    const rejected = reduce(pending, {
      type: 'accept',
      requestId: 2,
      result: { ...result(2), ...mutation } as InspectionResult,
    });
    expect(rejected.phase).toBe('rejected');
    expect(rejected.accepted).toBe(before.accepted);
  });
  it('rejects an origin mismatch without relabeling accepted output', () => {
    const before = accepted();
    const pending = reduce(before, { type: 'start', requestId: 2, source: 'manual-import' });
    const rejected = reduce(pending, { type: 'accept', requestId: 2, result: result(2) });
    expect(rejected.phase).toBe('rejected');
    expect(rejected.accepted).toBe(before.accepted);
  });
  it('ignores stale, repeated, negative, nonintegral and unsafe request identities', () => {
    const before = accepted();
    for (const requestId of [-1, 0, 1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      expect(reduce(before, { type: 'start', requestId, source })).toBe(before);
      expect(reduce(before, { type: 'invalidate', requestId, clear: true })).toBe(before);
    }
  });
  it('uses immutable state and preserves accepted source metadata during pending replacement', () => {
    const before = accepted();
    const pending = reduce(before, { type: 'start', requestId: 2, source: 'manual-import' });
    expect(Object.isFrozen(pending)).toBe(true);
    expect(before.phase).toBe('accepted');
    expect(pending.accepted?.acquired.origin).toBe('local-service');
  });
});
