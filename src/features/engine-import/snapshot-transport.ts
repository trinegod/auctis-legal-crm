import { EngineImportError, MAX_ENGINE_BYTES, type EngineSnapshot } from '../../engine';
import { approvedSnapshotAdapter } from '../../engine/snapshot-adapter';

export const LOCAL_SNAPSHOT_ROUTE = '/api/dev/corwin-snapshot';
export const SNAPSHOT_TIMEOUT_MS = 15_000;
export type SnapshotOrigin = 'local-file' | 'local-service';
export type AcquiredSnapshot = {
  readonly snapshot: EngineSnapshot;
  readonly origin: SnapshotOrigin;
  readonly name: string;
  readonly bytes: number;
  readonly receivedAt: string;
};
export type TransportErrorCode =
  | 'cancelled'
  | 'timeout'
  | 'network'
  | 'not-found'
  | 'forbidden'
  | 'busy'
  | 'server'
  | 'response'
  | 'size'
  | 'encoding'
  | 'json'
  | 'schema'
  | 'integrity';
const messages: Record<TransportErrorCode, string> = {
  cancelled: 'The local snapshot request was cancelled.',
  timeout: 'The local snapshot request timed out. Check the service and try again.',
  network:
    'The local snapshot service could not be reached. Start the local service and try again.',
  'not-found': 'The local snapshot route is unavailable. Check the local service configuration.',
  forbidden:
    'The local service refused this request. Check its allowed local origin and configuration.',
  busy: 'The local service is busy. Wait briefly, then try again.',
  server:
    'The stored snapshot is unavailable. Check the local service configuration and try again.',
  response: 'The service did not return a complete supported JSON response.',
  size: 'The service response exceeds the 2 MiB or JSON structure limits.',
  encoding: 'The service response is not valid UTF-8 JSON.',
  json: 'The service response is invalid JSON or contains duplicate or unsupported keys.',
  schema:
    'Unsupported output version or structure. This workspace accepts the supported unresolved, no-evidence snapshot only.',
  integrity:
    'The service response has inconsistent identities, source spans or internal references.',
};
/** Transport errors never contain response bodies, URLs, exception stacks or source content. */
export class SnapshotTransportError extends Error {
  constructor(readonly code: TransportErrorCode) {
    super(messages[code]);
    this.name = 'SnapshotTransportError';
  }
}
function cancelled(signal: AbortSignal) {
  if (signal.aborted) throw new SnapshotTransportError('cancelled');
}
function result(
  snapshot: EngineSnapshot,
  origin: SnapshotOrigin,
  name: string,
  bytes: number,
): AcquiredSnapshot {
  return Object.freeze({ snapshot, origin, name, bytes, receivedAt: new Date().toISOString() });
}
/** The same bounded parser used by HTTP acquisition. No transport metadata enters raw output. */
export async function readLocalSnapshot(
  file: File,
  signal: AbortSignal,
): Promise<AcquiredSnapshot> {
  cancelled(signal);
  if (file.size > MAX_ENGINE_BYTES) throw new Error('size');
  if (!file.name.toLowerCase().endsWith('.json')) throw new Error('extension');
  const bytes = await file.arrayBuffer();
  cancelled(signal);
  const snapshot = approvedSnapshotAdapter.parse(
    new TextDecoder('utf-8', { fatal: true }).decode(bytes),
  );
  cancelled(signal);
  return result(snapshot, 'local-file', file.name, bytes.byteLength);
}

type RequestOptions = { fetcher?: typeof fetch; timeoutMs?: number };
/** Fixed same-origin route only. Future live reasoning requires a separately approved provider. */
export async function requestLocalSnapshot(
  signal: AbortSignal,
  options: RequestOptions = {},
): Promise<AcquiredSnapshot> {
  cancelled(signal);
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort();
  signal.addEventListener('abort', abort, { once: true });
  let rejectAbort: (() => void) | undefined;
  const interrupted = new Promise<never>((_, reject) => {
    rejectAbort = () => reject(new SnapshotTransportError(timedOut ? 'timeout' : 'cancelled'));
    controller.signal.addEventListener('abort', rejectAbort, { once: true });
  });
  const timeoutMs = options.timeoutMs ?? SNAPSHOT_TIMEOUT_MS;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  let completed = false;
  const perform = async () => {
    const response = await (options.fetcher ?? fetch)(LOCAL_SNAPSHOT_ROUTE, {
      method: 'GET',
      signal: controller.signal,
      mode: 'same-origin',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json', 'X-Auctis-Local-Snapshot': '1' },
    });
    cancelled(controller.signal);
    if (response.redirected || response.status !== 200) {
      const code =
        response.status === 404
          ? 'not-found'
          : [401, 403].includes(response.status)
            ? 'forbidden'
            : response.status === 429
              ? 'busy'
              : response.status >= 500
                ? 'server'
                : 'response';
      throw new SnapshotTransportError(code);
    }
    const mime = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (mime !== 'application/json' || !response.body) throw new SnapshotTransportError('response');
    const length = response.headers.get('content-length');
    if (length !== null && (!/^\d+$/.test(length) || Number(length) > MAX_ENGINE_BYTES)) {
      throw new SnapshotTransportError('size');
    }
    reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      cancelled(controller.signal);
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ENGINE_BYTES) throw new SnapshotTransportError('size');
      chunks.push(value);
    }
    if (length !== null && size !== Number(length)) throw new SnapshotTransportError('response');
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    let text: string;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new SnapshotTransportError('encoding');
    }
    const snapshot = approvedSnapshotAdapter.parse(text);
    cancelled(controller.signal);
    return result(snapshot, 'local-service', 'Stored Python snapshot', size);
  };
  try {
    const acquired = await Promise.race([perform(), interrupted]);
    completed = true;
    return acquired;
  } catch (error) {
    if (controller.signal.aborted)
      throw new SnapshotTransportError(timedOut ? 'timeout' : 'cancelled');
    if (error instanceof SnapshotTransportError) throw error;
    if (error instanceof EngineImportError) throw new SnapshotTransportError(error.code);
    throw new SnapshotTransportError('network');
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
    if (rejectAbort) controller.signal.removeEventListener('abort', rejectAbort);
    if (!completed) {
      void reader?.cancel().catch(() => {});
      controller.abort();
    }
  }
}
