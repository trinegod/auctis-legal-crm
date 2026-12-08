import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EngineImportError, MAX_ENGINE_BYTES, parseEngineText } from '../src/engine';
import {
  LOCAL_SNAPSHOT_ROUTE,
  SNAPSHOT_TIMEOUT_MS,
  SnapshotTransportError,
  requestLocalSnapshot,
  readLocalSnapshot,
} from '../src/features/engine-import/snapshot-transport';

import { neutralSnapshotFixture as transportFixture } from './fixtures/neutral-snapshot';

const encode = (text: string) => new TextEncoder().encode(text);
const signal = () => new AbortController().signal;
const serialize = (raw = transportFixture()) => JSON.stringify(raw, null, 2) + '\n';
function response(text: string, headers: HeadersInit = {}) {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encode(text));
        controller.close();
      },
    }),
    { headers: { 'Content-Type': 'application/json', ...headers } },
  );
}
function fetcher(value: Response) {
  return vi.fn<typeof fetch>().mockResolvedValue(value);
}
function streamResponse(chunks: Uint8Array[], extra: HeadersInit = {}) {
  const cancel = vi.fn();
  let position = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (position < chunks.length) controller.enqueue(chunks[position++]);
      else controller.close();
    },
    cancel,
  });
  return {
    value: new Response(body, { headers: { 'Content-Type': 'application/json', ...extra } }),
    cancel,
  };
}
function localFile(text: string, name = 'invented.json'): File {
  const bytes = encode(text);
  // jsdom lacks File.arrayBuffer; provide an actual byte-returning method without filesystem I/O.
  return { name, size: bytes.byteLength, arrayBuffer: async () => bytes.buffer } as File;
}
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('fixed local snapshot transport and source preservation', () => {
  it('requests only the same-origin route with explicit privacy and marker headers', async () => {
    const text = serialize();
    const mock = fetcher(response(text));
    const acquired = await requestLocalSnapshot(signal(), { fetcher: mock });
    expect(mock).toHaveBeenCalledTimes(1);
    const [url, options] = mock.mock.calls[0];
    expect(url).toBe(LOCAL_SNAPSHOT_ROUTE);
    expect(options).toEqual({
      method: 'GET',
      signal: expect.any(AbortSignal),
      mode: 'same-origin',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      headers: { Accept: 'application/json', 'X-Auctis-Local-Snapshot': '1' },
    });
    expect(acquired.origin).toBe('local-service');
    expect(acquired.name).toBe('Stored Python snapshot');
    expect(acquired.bytes).toBe(encode(text).byteLength);
    expect(Number.isFinite(Date.parse(acquired.receivedAt))).toBe(true);
  });
  it('returns the exact parser result with immutable raw properties and no metadata inserted into source', async () => {
    const raw = transportFixture();
    const text = serialize(raw);
    const before = structuredClone(raw);
    const acquired = await requestLocalSnapshot(signal(), { fetcher: fetcher(response(text)) });
    expect(acquired.snapshot).toEqual(parseEngineText(text));
    expect(acquired.snapshot.raw).toEqual(raw);
    expect(raw).toEqual(before);
    expect(Object.keys(acquired.snapshot.raw)).toEqual(Object.keys(raw));
    expect(Object.isFrozen(acquired)).toBe(true);
    expect(Object.isFrozen(acquired.snapshot.raw.decision_path.nodes[0])).toBe(true);
    expect(
      acquired.snapshot.nodes.every(
        (n) => n.status === 'unresolved' && n.legal_support.status === 'unreviewed',
      ),
    ).toBe(true);
    expect(acquired.snapshot.raw.matter_evidence).toEqual([]);
    expect(acquired.snapshot.raw.decision_path.final_standard).toBe('');
  });
  it('preserves UTF8 characters split between network chunks and every citation and mention field', async () => {
    const raw = transportFixture();
    raw.sections.Analysis = 'Invented α — 合成 🧭\n  Preserve spacing.';
    const bytes = encode(serialize(raw));
    const chunks = Array.from({ length: Math.ceil(bytes.length / 11) }, (_, i) =>
      bytes.slice(i * 11, (i + 1) * 11),
    );
    const streamed = streamResponse(chunks, { 'Content-Length': String(bytes.length) });
    const acquired = await requestLocalSnapshot(signal(), { fetcher: fetcher(streamed.value) });
    expect(acquired.snapshot).toEqual(parseEngineText(serialize(raw)));
    expect(acquired.snapshot.raw).toEqual(raw);
    expect(acquired.snapshot.mentions).toHaveLength(48);
  });
  it('does not trust response filename, verification or transport headers as source metadata', async () => {
    const text = serialize();
    const acquired = await requestLocalSnapshot(signal(), {
      fetcher: fetcher(
        response(text, {
          'X-Source-Verified': 'true',
          'X-Engine-Run': 'complete',
          'Content-Disposition': 'attachment; filename="unsafe-secret.json"',
        }),
      ),
    });
    expect(acquired.name).toBe('Stored Python snapshot');
    expect(acquired.snapshot).toEqual(parseEngineText(text));
    expect(JSON.stringify(acquired)).not.toContain('unsafe-secret');
  });
  it('manual file acquisition uses the same strict parser and leaves transport metadata outside raw data', async () => {
    const text = serialize();
    const result = await readLocalSnapshot(localFile(text), signal());
    expect(result.origin).toBe('local-file');
    expect(result.name).toBe('invented.json');
    expect(result.snapshot).toEqual(parseEngineText(text));
    expect(result.snapshot.raw).toEqual(JSON.parse(text));
  });
});

describe('safe HTTP rejection categories', () => {
  it.each([
    [401, 'forbidden'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [429, 'busy'],
    [500, 'server'],
    [503, 'server'],
    [200, 'response'],
    [201, 'response'],
    [301, 'response'],
    [302, 'response'],
    [204, 'response'],
  ] as const)('maps status%s to%s without reading diagnostic body', async (status, code) => {
    const body =
      status === 204
        ? null
        : new ReadableStream<Uint8Array>({
            pull() {
              throw new Error('server secret must not be read');
            },
          });
    const value = new Response(body, { status, headers: { 'Content-Type': 'text/html' } });
    await expect(requestLocalSnapshot(signal(), { fetcher: fetcher(value) })).rejects.toMatchObject(
      { name: 'SnapshotTransportError', code },
    );
  });
  it('rejects a redirected200 without accepting its valid source body', async () => {
    const value = response(serialize());
    Object.defineProperty(value, 'redirected', { value: true });
    await expect(requestLocalSnapshot(signal(), { fetcher: fetcher(value) })).rejects.toMatchObject(
      { code: 'response' },
    );
  });
  it.each([undefined, 'text/html', 'text/plain', 'application/problem+json'])(
    'rejects unsupported content type%s',
    async (mime) => {
      const value = response(serialize());
      if (mime) value.headers.set('content-type', mime);
      else value.headers.delete('content-type');
      await expect(
        requestLocalSnapshot(signal(), { fetcher: fetcher(value) }),
      ).rejects.toMatchObject({ code: 'response' });
    },
  );
  it('rejects200 with no body', async () => {
    await expect(
      requestLocalSnapshot(signal(), {
        fetcher: fetcher(new Response(null, { headers: { 'Content-Type': 'application/json' } })),
      }),
    ).rejects.toMatchObject({ code: 'response' });
  });
  it.each([
    '-1',
    '2.5',
    'NaN',
    'untrusted',
    String(MAX_ENGINE_BYTES + 1),
    '999999999999999999999999999999',
  ])('rejects unsupported or oversized advertised length%s', async (length) => {
    const value = response(serialize(), { 'Content-Length': length });
    await expect(requestLocalSnapshot(signal(), { fetcher: fetcher(value) })).rejects.toMatchObject(
      { code: 'size' },
    );
  });
  it('bounds streamed bytes without a Content-Length and cancels the reader when oversized', async () => {
    const stream = streamResponse([
      new Uint8Array(MAX_ENGINE_BYTES),
      new Uint8Array(1),
      new Uint8Array(1),
    ]);
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(stream.value) }),
    ).rejects.toMatchObject({ code: 'size' });
    expect(stream.cancel).toHaveBeenCalledTimes(1);
  });
  it.each([-1, 1])('rejects length mismatch offset%s', async (offset) => {
    const text = serialize();
    const value = response(text, { 'Content-Length': String(encode(text).byteLength + offset) });
    await expect(requestLocalSnapshot(signal(), { fetcher: fetcher(value) })).rejects.toMatchObject(
      { code: 'response' },
    );
  });
  it('does not let an understated Content-Length bypass the streamed byte cap', async () => {
    const stream = streamResponse([new Uint8Array(MAX_ENGINE_BYTES + 1)], {
      'Content-Length': '1',
    });
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(stream.value) }),
    ).rejects.toMatchObject({ code: 'size' });
  });
  it('rejects invalid UTF8 bytes instead of replacing source characters', async () => {
    const stream = streamResponse([new Uint8Array([0xc3, 0x28])]);
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(stream.value) }),
    ).rejects.toMatchObject({ code: 'encoding' });
  });
  it('network and stream exceptions cannot leak source text, paths, credentials or remote URLs', async () => {
    const sensitive = 'synthetic-secret /private/source.json https://untrusted.invalid/private';
    const failing = vi.fn<typeof fetch>().mockRejectedValue(new Error(sensitive));
    const broken = new Response(
      new ReadableStream<Uint8Array>({
        start(c) {
          c.error(new Error(sensitive));
        },
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
    for (const mock of [failing, fetcher(broken)]) {
      const error = await requestLocalSnapshot(signal(), { fetcher: mock }).catch((e) => e);
      expect(error).toBeInstanceOf(SnapshotTransportError);
      expect(error.code).toBe('network');
      expect(String(error)).not.toContain(sensitive);
      expect(error.cause).toBeUndefined();
    }
  });
});

describe('existing strict parser remains mandatory after HTTP success', () => {
  it.each(['{"question":', '{"x":1,"x":2}', '{"a":1,"\\u0061":2}', '{"__proto__":{}}'])(
    'rejects malformed or duplicate JSON%s',
    async (text) => {
      await expect(
        requestLocalSnapshot(signal(), { fetcher: fetcher(response(text)) }),
      ).rejects.toMatchObject({ code: 'json' });
    },
  );
  it('rejects excessive nesting through the existing structure limit', async () => {
    const text = '['.repeat(34) + 'null' + ']'.repeat(34);
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(response(text)) }),
    ).rejects.toMatchObject({ code: 'size' });
  });
  it('rejects unsupported schema without weakening unresolved/no-evidence requirements', async () => {
    const raw = transportFixture();
    raw.decision_path.nodes[0].status = 'resolved' as 'unresolved';
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(response(serialize(raw))) }),
    ).rejects.toMatchObject({ code: 'schema' });
  });
  it('rejects broken graph references with the same integrity error as manual parsing', async () => {
    const raw = transportFixture();
    raw.decision_path.edges[0].target = 'invented-missing-node';
    const text = serialize(raw);
    expect(() => parseEngineText(text)).toThrow(EngineImportError);
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(response(text)) }),
    ).rejects.toMatchObject({ code: 'integrity' });
  });
  it('rejects conflicting repeated proposition attribution rather than choosing a copy', async () => {
    const raw = transportFixture();
    raw.decision_path.nodes[4].legal_sources[0].speaker = 'Another invented speaker';
    await expect(
      requestLocalSnapshot(signal(), { fetcher: fetcher(response(serialize(raw))) }),
    ).rejects.toMatchObject({ code: 'integrity' });
  });
  it('manual malformed source still fails the engine parser', async () => {
    await expect(readLocalSnapshot(localFile('{"x":1,"x":2}'), signal())).rejects.toBeInstanceOf(
      EngineImportError,
    );
  });
});

describe('bounded cancellation and cleanup', () => {
  it('does not fetch when already cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = vi.fn<typeof fetch>();
    await expect(requestLocalSnapshot(controller.signal, { fetcher: mock })).rejects.toMatchObject({
      code: 'cancelled',
    });
    expect(mock).not.toHaveBeenCalled();
  });
  it('cancels a hanging fetch even when the fetch mock ignores its signal', async () => {
    const controller = new AbortController();
    const mock = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
    const pending = requestLocalSnapshot(controller.signal, { fetcher: mock });
    const assertion = expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    controller.abort();
    await assertion;
    expect(mock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it('times out a hanging fetch at the default deadline and releases its timer', async () => {
    vi.useFakeTimers();
    const mock = vi.fn<typeof fetch>().mockImplementation(() => new Promise(() => {}));
    const pending = requestLocalSnapshot(signal(), { fetcher: mock });
    const assertion = expect(pending).rejects.toMatchObject({ code: 'timeout' });
    await vi.advanceTimersByTimeAsync(SNAPSHOT_TIMEOUT_MS);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
    expect(mock.mock.calls[0][1]?.signal?.aborted).toBe(true);
  });
  it.each(['abort', 'timeout'] as const)(
    'interrupts a hanging response body through%s and cancels the reader',
    async (action) => {
      vi.useFakeTimers();
      const controller = new AbortController();
      const cancel = vi.fn();
      const value = new Response(new ReadableStream<Uint8Array>({ cancel }), {
        headers: { 'Content-Type': 'application/json' },
      });
      const pending = requestLocalSnapshot(controller.signal, {
        fetcher: fetcher(value),
        timeoutMs: 25,
      });
      const assertion = expect(pending).rejects.toMatchObject({
        code: action === 'abort' ? 'cancelled' : 'timeout',
      });
      await vi.advanceTimersByTimeAsync(0);
      if (action === 'abort') controller.abort();
      else await vi.advanceTimersByTimeAsync(25);
      await assertion;
      expect(cancel).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    },
  );
  it('abort takes priority over a fetch failure carrying sensitive diagnostics', async () => {
    const controller = new AbortController();
    const mock = vi.fn<typeof fetch>().mockImplementation(async () => {
      controller.abort();
      throw new Error('synthetic server secret');
    });
    await expect(requestLocalSnapshot(controller.signal, { fetcher: mock })).rejects.toMatchObject({
      code: 'cancelled',
    });
  });
  it('cleans up success without marking the completed request aborted', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, 'removeEventListener');
    const mock = fetcher(response(serialize()));
    await requestLocalSnapshot(controller.signal, { fetcher: mock });
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
    const fetchSignal = mock.mock.calls[0][1]?.signal;
    expect(fetchSignal?.aborted).toBe(false);
    controller.abort();
    expect(fetchSignal?.aborted).toBe(false);
  });
  it('manual acquisition rechecks cancellation after the asynchronous file read', async () => {
    const controller = new AbortController();
    const file = localFile(serialize());
    file.arrayBuffer = async () => {
      controller.abort();
      return encode(serialize()).buffer;
    };
    await expect(readLocalSnapshot(file, controller.signal)).rejects.toMatchObject({
      code: 'cancelled',
    });
  });
});

const samplePath = process.env.AUCTIS_ENGINE_SAMPLE;
it.skipIf(!samplePath)(
  'authorized external response retains every raw field and normalized record through both acquisition paths',
  async () => {
    const source = readFileSync(samplePath!);
    const text = source.toString('utf8');
    const expected = parseEngineText(text);
    const streamed = streamResponse([new Uint8Array(source)], {
      'Content-Length': String(source.length),
    });
    const acquired = await requestLocalSnapshot(signal(), { fetcher: fetcher(streamed.value) });
    const manual = await readLocalSnapshot(localFile(text), signal());
    // Boolean assertions avoid dumping source-bearing diffs into a failed public-CI log.
    expect(JSON.stringify(acquired.snapshot.raw) === JSON.stringify(JSON.parse(text))).toBe(true);
    expect(JSON.stringify(acquired.snapshot) === JSON.stringify(expected)).toBe(true);
    expect(JSON.stringify(manual.snapshot) === JSON.stringify(acquired.snapshot)).toBe(true);
    expect(acquired.snapshot.nodes).toHaveLength(5);
    expect(acquired.snapshot.edges).toHaveLength(7);
    expect(acquired.snapshot.propositions).toHaveLength(28);
    expect(acquired.snapshot.mentions).toHaveLength(48);
    expect(acquired.snapshot.missingRecords).toHaveLength(4);
    expect(acquired.bytes).toBe(source.length);
    expect(readFileSync(samplePath!).equals(source)).toBe(true);
  },
);
