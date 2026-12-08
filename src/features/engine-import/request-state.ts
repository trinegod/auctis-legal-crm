import {
  isCompatibleInspectionResult,
  type InspectionInput,
  type InspectionResult,
} from '../../providers/engine-inspection';

export type RequestPhase =
  'idle' | 'loading' | 'accepted' | 'cancelled' | 'timeout' | 'rejected' | 'error';
export type InspectionRequestState = {
  readonly phase: RequestPhase;
  readonly requestId: number;
  readonly source: InspectionInput['kind'] | null;
  readonly accepted: InspectionResult | null;
};
export type RequestEvent =
  | { type: 'start'; requestId: number; source: InspectionInput['kind'] }
  | { type: 'accept'; requestId: number; result: InspectionResult }
  | { type: 'fail'; requestId: number; phase: 'timeout' | 'rejected' | 'error' }
  | { type: 'invalidate'; requestId: number; clear?: boolean };

export const initialRequestState: InspectionRequestState = Object.freeze({
  phase: 'idle',
  requestId: 0,
  source: null,
  accepted: null,
});

/** Pure lifecycle: request order is local; neither acceptance nor transport establishes legal support. */
export function inspectionRequestReducer(
  state: InspectionRequestState,
  event: RequestEvent,
): InspectionRequestState {
  if (!Number.isSafeInteger(event.requestId) || event.requestId < 1) return state;
  if (event.type === 'start' || event.type === 'invalidate') {
    if (event.requestId <= state.requestId) return state;
    if (event.type === 'start')
      return Object.freeze({
        ...state,
        phase: 'loading',
        requestId: event.requestId,
        source: event.source,
      });
    return Object.freeze({
      ...state,
      requestId: event.requestId,
      phase: event.clear ? 'idle' : state.phase === 'loading' ? 'cancelled' : state.phase,
      accepted: event.clear ? null : state.accepted,
      source: event.clear ? null : state.source,
    });
  }
  if (state.phase !== 'loading' || event.requestId !== state.requestId) return state;
  if (event.type === 'fail') return Object.freeze({ ...state, phase: event.phase });
  const result = event.result;
  if (!isCompatibleInspectionResult(result, state.requestId, state.source))
    return Object.freeze({ ...state, phase: 'rejected' });
  return Object.freeze({ ...state, phase: 'accepted', accepted: result });
}
