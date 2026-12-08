import { EngineImportError, parseEngineText, type EngineSnapshot } from './index';

/** Frontend-owned adapter identity. This is NOT a version assigned by an external engine. */
export const SNAPSHOT_ADAPTER_ID = 'auctis-corwin-inspection/1' as const;

export interface SnapshotAdapter {
  readonly id: typeof SNAPSHOT_ADAPTER_ID;
  readonly backendSchemaVersion: null;
  parse(text: string, declaredBackendVersion?: string | null): EngineSnapshot;
}

/** Only the already-authorized unresolved, no-evidence export family is supported. */
export const approvedSnapshotAdapter: SnapshotAdapter = Object.freeze({
  id: SNAPSHOT_ADAPTER_ID,
  backendSchemaVersion: null,
  parse(text: string, declaredBackendVersion: string | null = null) {
    if (declaredBackendVersion !== null) {
      throw new EngineImportError(
        'schema',
        'This backend schema version has not been approved for inspection. Keep the previous result and obtain a supported export.',
      );
    }
    return parseEngineText(text);
  },
});
