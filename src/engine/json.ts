import { MAX_ENGINE_BYTES, MAX_ENGINE_DEPTH } from './schema';

export type EngineImportErrorCode = 'size' | 'json' | 'schema' | 'integrity';

/** Error text is authored locally; imported values and Zod payloads never enter it. */
export class EngineImportError extends Error {
  readonly code: EngineImportErrorCode;

  constructor(code: EngineImportErrorCode, message: string) {
    super(message);
    this.name = 'EngineImportError';
    this.code = code;
  }
}

const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);

/** Bounds also cover unknown forward-compatible metadata before schema traversal. */
export function assertBoundedJson(value: unknown): void {
  let entries = 0;
  let characters = 0;
  const seen = new WeakSet<object>();
  const visit = (item: unknown, depth: number): void => {
    if (++entries > 80_000 || depth > MAX_ENGINE_DEPTH) {
      throw new EngineImportError('size', 'The JSON structure exceeds the local import limits.');
    }
    if (typeof item === 'string') {
      characters += item.length;
      if (item.length > 250_000 || characters > MAX_ENGINE_BYTES) {
        throw new EngineImportError('size', 'The JSON text exceeds the local import limits.');
      }
      return;
    }
    if (item === null || typeof item === 'boolean') return;
    if (typeof item === 'number' && Number.isFinite(item)) return;
    if (typeof item !== 'object' || item === null) {
      throw new EngineImportError('json', 'Only JSON data values are accepted.');
    }
    if (seen.has(item)) {
      throw new EngineImportError('json', 'Cyclic or shared object references are not JSON data.');
    }
    seen.add(item);
    const proto: unknown = Object.getPrototypeOf(item);
    if (Array.isArray(item)) {
      if (proto !== Array.prototype || item.length > 10_000) {
        throw new EngineImportError('size', 'A JSON array exceeds the local import limits.');
      }
      for (const entry of item) visit(entry, depth + 1);
      return;
    }
    if (proto !== Object.prototype && proto !== null) {
      throw new EngineImportError('json', 'Only plain JSON objects are accepted.');
    }
    for (const [key, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(item))) {
      if (unsafeKeys.has(key) || !('value' in descriptor) || key.length > 256) {
        throw new EngineImportError('json', 'The JSON contains an unsupported object key.');
      }
      characters += key.length;
      visit(descriptor.value, depth + 1);
    }
  };
  visit(value, 0);
}

/** JSON.parse alone silently discards duplicate keys; detect them, including escaped keys. */
export function parseUniqueJson(text: string): unknown {
  if (new TextEncoder().encode(text).byteLength > MAX_ENGINE_BYTES) {
    throw new EngineImportError('size', 'Choose a JSON file no larger than 2 MiB.');
  }
  let cursor = 0;
  const fail = (): never => {
    throw new EngineImportError('json', 'The file is not valid JSON or contains duplicate keys.');
  };
  const whitespace = () => {
    while (/[\t\n\r ]/.test(text[cursor] ?? '\u0000')) cursor++;
  };
  const string = (): string => {
    const start = cursor++;
    while (cursor < text.length) {
      const ch = text[cursor++];
      if (ch === '\\') cursor++;
      else if (ch === '"') {
        try {
          return JSON.parse(text.slice(start, cursor)) as string;
        } catch {
          return fail();
        }
      }
    }
    return fail();
  };
  const value = (depth: number): void => {
    if (depth > MAX_ENGINE_DEPTH) {
      throw new EngineImportError('size', 'The JSON structure exceeds the local import limits.');
    }
    whitespace();
    const ch = text[cursor];
    if (ch === '"') {
      string();
      return;
    }
    if (ch === '{' || ch === '[') {
      cursor++;
      const end = ch === '{' ? '}' : ']';
      const keys = new Set<string>();
      whitespace();
      if (text[cursor] === end) {
        cursor++;
        return;
      }
      while (cursor < text.length) {
        if (ch === '{') {
          if (text[cursor] !== '"') fail();
          const key = string();
          if (keys.has(key)) fail();
          keys.add(key);
          whitespace();
          if (text[cursor++] !== ':') fail();
        }
        value(depth + 1);
        whitespace();
        const separator = text[cursor++];
        if (separator === end) return;
        if (separator !== ',') fail();
        whitespace();
      }
      fail();
    }
    const token = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(
      text.slice(cursor),
    );
    if (!token) fail();
    cursor += token![0].length;
  };
  value(0);
  whitespace();
  if (cursor !== text.length) fail();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return fail();
  }
}
