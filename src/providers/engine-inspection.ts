import { SNAPSHOT_ADAPTER_ID } from '../engine/snapshot-adapter';
import { isValidatedEngineSnapshot, MAX_ENGINE_BYTES } from '../engine';
import {
  readLocalSnapshot,
  requestLocalSnapshot,
  type AcquiredSnapshot,
} from '../features/engine-import/snapshot-transport';

/** Independently versioned frontend contracts, never Python API/schema version claims. */
export const INSPECTION_REQUEST_VERSION = 'auctis-inspection-request/1' as const;
export const INSPECTION_RESULT_VERSION = 'auctis-inspection-result/1' as const;
export type InspectionInput =
  | { readonly kind: 'manual-import'; readonly file: File }
  | { readonly kind: 'connected-stored-snapshot' };
export type InspectionRequest = {
  readonly version: typeof INSPECTION_REQUEST_VERSION;
  readonly requestId: number;
  readonly input: InspectionInput;
};
export type InspectionResult = {
  readonly version: typeof INSPECTION_RESULT_VERSION;
  readonly requestId: number;
  readonly adapterId: typeof SNAPSHOT_ADAPTER_ID;
  readonly backendSchemaVersion: null;
  readonly execution: 'not-executed';
  readonly acquired: AcquiredSnapshot;
};
export interface EngineInspectionProvider {
  readonly capabilities: {
    readonly manualImport: true;
    readonly connectedStoredSnapshot: boolean;
    readonly liveEngine: false;
  };
  acquire(request: InspectionRequest, signal: AbortSignal): Promise<InspectionResult>;
}

export class InspectionBoundaryError extends Error {
  constructor() {
    super(
      'This acquisition is not supported. Use manual import or the configured stored snapshot. Live Python execution is unavailable.',
    );
    this.name = 'InspectionBoundaryError';
  }
}

/** Raw data must already have passed our parser; no field-based imitation bypasses that gate. */
export function isCompatibleInspectionResult(
  value: unknown,
  requestId: number,
  source: InspectionInput['kind'] | null,
): boolean {
  if (!value || typeof value !== 'object') return false;
  const result = value as Partial<InspectionResult>;
  return (
    result.version === INSPECTION_RESULT_VERSION &&
    result.requestId === requestId &&
    result.adapterId === SNAPSHOT_ADAPTER_ID &&
    result.backendSchemaVersion === null &&
    result.execution === 'not-executed' &&
    !!result.acquired &&
    typeof result.acquired === 'object' &&
    isValidatedEngineSnapshot(result.acquired.snapshot) &&
    typeof result.acquired.name === 'string' &&
    result.acquired.name.length > 0 &&
    Number.isSafeInteger(result.acquired.bytes) &&
    result.acquired.bytes > 0 &&
    result.acquired.bytes <= MAX_ENGINE_BYTES &&
    typeof result.acquired.receivedAt === 'string' &&
    Number.isFinite(Date.parse(result.acquired.receivedAt)) &&
    (source === 'manual-import' || source === 'connected-stored-snapshot') &&
    result.acquired.origin === (source === 'manual-import' ? 'local-file' : 'local-service')
  );
}

export function createInspectionRequest(
  requestId: number,
  input: InspectionInput,
): InspectionRequest {
  return Object.freeze({
    version: INSPECTION_REQUEST_VERSION,
    requestId,
    input: Object.freeze({ ...input }),
  });
}

/** No question submission, external endpoint, synthetic fallback, or engine execution exists here. */
export function createEngineInspectionProvider(
  connectedStoredSnapshot: boolean,
): EngineInspectionProvider {
  return Object.freeze({
    capabilities: Object.freeze({
      manualImport: true as const,
      connectedStoredSnapshot,
      liveEngine: false as const,
    }),
    async acquire(request: InspectionRequest, signal: AbortSignal): Promise<InspectionResult> {
      if (
        request?.version !== INSPECTION_REQUEST_VERSION ||
        !Number.isSafeInteger(request.requestId) ||
        request.requestId < 1 ||
        !request.input ||
        !['manual-import', 'connected-stored-snapshot'].includes(request.input.kind) ||
        (request.input.kind === 'connected-stored-snapshot' && !connectedStoredSnapshot) ||
        (request.input.kind === 'manual-import' && !(request.input.file instanceof File))
      )
        throw new InspectionBoundaryError();
      const { requestId, input } = request;
      const acquired =
        input.kind === 'manual-import'
          ? await readLocalSnapshot(input.file, signal)
          : await requestLocalSnapshot(signal);
      return Object.freeze({
        version: INSPECTION_RESULT_VERSION,
        requestId,
        adapterId: SNAPSHOT_ADAPTER_ID,
        backendSchemaVersion: null,
        execution: 'not-executed',
        acquired,
      });
    },
  });
}
