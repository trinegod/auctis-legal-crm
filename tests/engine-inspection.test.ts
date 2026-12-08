import { afterEach, describe, expect, it, vi } from 'vitest';
import { EngineImportError, MAX_ENGINE_BYTES } from '../src/engine';
import { approvedSnapshotAdapter, SNAPSHOT_ADAPTER_ID } from '../src/engine/snapshot-adapter';
import {
  createEngineInspectionProvider,
  createInspectionRequest,
  InspectionBoundaryError,
  INSPECTION_RESULT_VERSION,
  type InspectionRequest,
} from '../src/providers/engine-inspection';
import { neutralSnapshotFixture } from './fixtures/neutral-snapshot';

const signal = () => new AbortController().signal;
function file(text: string) {
  const bytes = new TextEncoder().encode(text);
  const result = new File([bytes], 'neutral-test.json', { type: 'application/json' });
  Object.defineProperty(result, 'arrayBuffer', { value: async () => bytes.buffer });
  return result;
}
const parse = (value: unknown) => approvedSnapshotAdapter.parse(JSON.stringify(value));
afterEach(() => vi.unstubAllGlobals());

describe('frontend-owned inspection contract and approved adapter', () => {
  it('preserves the complete raw result and provenance without assigning an engine version', async () => {
    const raw = neutralSnapshotFixture();
    const provider = createEngineInspectionProvider(false);
    const result = await provider.acquire(
      createInspectionRequest(1, { kind: 'manual-import', file: file(JSON.stringify(raw)) }),
      signal(),
    );
    expect(result.version).toBe(INSPECTION_RESULT_VERSION);
    expect(result.adapterId).toBe(SNAPSHOT_ADAPTER_ID);
    expect(result.backendSchemaVersion).toBeNull();
    expect(result.execution).toBe('not-executed');
    expect(result.acquired.snapshot.raw).toEqual(raw);
    expect(result.acquired.origin).toBe('local-file');
    expect(result.acquired.snapshot.propositions).toHaveLength(28);
    expect(result.acquired.snapshot.mentions).toHaveLength(48);
    expect(Object.isFrozen(result.acquired.snapshot.raw.decision_path.nodes[0])).toBe(true);
    expect(Object.isFrozen(result)).toBe(true);
    expect(provider.capabilities.liveEngine).toBe(false);
  });
  it.each(['1', 'v2', '', 'auctis-inspection-result/1'])(
    'rejects unapproved declared backend version %j',
    (version) => {
      expect(() =>
        approvedSnapshotAdapter.parse(JSON.stringify(neutralSnapshotFixture()), version),
      ).toThrow(EngineImportError);
    },
  );
  it('keeps absent propositions absent without inventing source support or matter records', () => {
    const raw = neutralSnapshotFixture();
    for (const node of raw.decision_path.nodes) {
      node.legal_sources = [];
      node.legal_context = [];
      node.legal_support.proposition_ids = [];
    }
    const result = parse(raw);
    expect(result.propositions).toEqual([]);
    expect(result.mentions).toEqual([]);
    expect(result.raw.matter_evidence).toEqual([]);
    expect(result.missingRecords).toHaveLength(4);
    expect(result.nodes.every((node) => node.status === 'unresolved')).toBe(true);
    expect(result.nodes.every((node) => node.legal_support.status === 'unreviewed')).toBe(true);
  });
  it.each([
    'partial',
    'missing-excerpt',
    'contradictory-attribution',
    'rejected',
    'unknown-status',
  ] as const)('fails safely for a neutral %s result', (kind) => {
    const raw = neutralSnapshotFixture();
    const value: Record<string, unknown> = raw;
    if (kind === 'partial') delete value.decision_path;
    if (kind === 'missing-excerpt') raw.decision_path.nodes[0].legal_sources[0].citations = [];
    if (kind === 'contradictory-attribution')
      raw.decision_path.nodes[0].legal_sources[0].attributed_actor =
        'Different invented attribution';
    if (kind === 'rejected') {
      delete value.decision_path;
      value.rejected = true;
      value.error = 'Invented rejection';
    }
    if (kind === 'unknown-status')
      (raw.decision_path.nodes[0] as Record<string, unknown>).status = 'approved';
    expect(() => parse(value)).toThrow(EngineImportError);
  });
  it.each(['{"question":1,"question":2}', '{invalid', 'null', '{}'])(
    'retains strict JSON and shape rejection',
    (text) => {
      expect(() => approvedSnapshotAdapter.parse(text)).toThrow(EngineImportError);
    },
  );
  it('enforces byte bounds before adapting', () => {
    expect(() => approvedSnapshotAdapter.parse(' '.repeat(MAX_ENGINE_BYTES + 1))).toThrow(
      EngineImportError,
    );
  });
  it('preserves Unicode and line spacing with supplied code-point spans', () => {
    const raw = neutralSnapshotFixture();
    for (const node of raw.decision_path.nodes)
      for (const p of [...node.legal_sources, ...node.legal_context]) {
        if (p.id === 'p0') {
          const text = '  Neutral 🧭 fragment.\n  Second line.  ';
          p.citations[0].verbatim = text;
          p.citations[0].char_end = p.citations[0].char_start + Array.from(text).length;
        }
      }
    expect(parse(raw).raw).toEqual(raw);
  });
  it('does not allow connected acquisition without explicit capability or make an automatic request', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const provider = createEngineInspectionProvider(false);
    expect(fetcher).not.toHaveBeenCalled();
    await expect(
      provider.acquire(createInspectionRequest(1, { kind: 'connected-stored-snapshot' }), signal()),
    ).rejects.toThrow(InspectionBoundaryError);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it.each([
    { version: 'python-v1', requestId: 1, input: { kind: 'connected-stored-snapshot' } },
    {
      version: 'auctis-inspection-request/1',
      requestId: 0,
      input: { kind: 'connected-stored-snapshot' },
    },
    {
      version: 'auctis-inspection-request/1',
      requestId: 1,
      input: { kind: 'live-engine', question: 'Neutral test' },
    },
    {
      version: 'auctis-inspection-request/1',
      requestId: 1,
      input: { kind: 'manual-import', file: {} },
    },
  ])('rejects unsupported acquisition before I/O', async (request) => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    await expect(
      createEngineInspectionProvider(true).acquire(request as InspectionRequest, signal()),
    ).rejects.toThrow(InspectionBoundaryError);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('passes stored output through the same adapter without modifying transport origin or body', async () => {
    const raw = neutralSnapshotFixture();
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(raw), { headers: { 'content-type': 'application/json' } }),
      );
    vi.stubGlobal('fetch', fetcher);
    const result = await createEngineInspectionProvider(true).acquire(
      createInspectionRequest(4, { kind: 'connected-stored-snapshot' }),
      signal(),
    );
    expect(result.requestId).toBe(4);
    expect(result.acquired.origin).toBe('local-service');
    expect(result.acquired.snapshot.raw).toEqual(raw);
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
