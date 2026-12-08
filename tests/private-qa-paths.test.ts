import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { assertPrivateQaPath } from './private-qa-paths';

let base: string;
let repository: string;
let outside: string;
beforeEach(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), 'auctis-private-path-test-')));
  repository = join(base, 'repository');
  outside = join(base, 'private-evidence');
  mkdirSync(repository);
  mkdirSync(outside);
});
afterEach(() => rmSync(base, { recursive: true, force: true }));

describe('private source and evidence path boundary', () => {
  it('rejects the repository, normal children and children whose names begin with two dots', () => {
    for (const path of [
      repository,
      join(repository, 'capture'),
      join(repository, '..private'),
      join(repository, '..private', 'nested'),
    ]) {
      expect(() => assertPrivateQaPath(path, repository)).toThrow(/outside the repository/);
      if (path !== repository) expect(existsSync(path)).toBe(false);
    }
  });
  it('accepts an external existing sample and a future evidence directory without creating it', () => {
    const file = join(outside, 'invented.json');
    writeFileSync(file, '{"invented":true}');
    expect(assertPrivateQaPath(file, repository)).toBe(file);
    const future = join(outside, 'future', 'report');
    expect(assertPrivateQaPath(future, repository)).toBe(future);
    expect(existsSync(future)).toBe(false);
  });
  it('rejects existing and future evidence through an external symlink into the repository', () => {
    const link = join(outside, 'alias');
    symlinkSync(repository, link, 'dir');
    for (const path of [link, join(link, 'future'), join(link, 'future', 'trace')])
      expect(() => assertPrivateQaPath(path, repository)).toThrow(/outside the repository/);
  });
  it('rejects an outside file alias pointing to a repository file', () => {
    const file = join(repository, 'invented.json');
    writeFileSync(file, '{}');
    const alias = join(outside, 'sample.json');
    symlinkSync(file, alias);
    expect(() => assertPrivateQaPath(alias, repository)).toThrow(/outside the repository/);
  });
  it('handles repository aliases and permits a distinct sibling sharing the repository prefix', () => {
    const repoAlias = join(base, 'repository-alias');
    symlinkSync(repository, repoAlias, 'dir');
    expect(() => assertPrivateQaPath(join(repository, 'future'), repoAlias)).toThrow();
    const sibling = join(base, 'repository-private', 'future');
    expect(assertPrivateQaPath(sibling, repoAlias)).toBe(sibling);
  });
  it('normalizes allowed external aliases while rejecting relative, dangling and non-directory paths safely', () => {
    const link = join(base, 'allowed-alias');
    symlinkSync(outside, link, 'dir');
    expect(assertPrivateQaPath(join(link, 'future'), repository)).toBe(join(outside, 'future'));
    const dangling = join(base, 'dangling');
    symlinkSync(join(base, 'absent'), dangling);
    const file = join(outside, 'file');
    writeFileSync(file, 'invented');
    for (const path of [
      'relative-evidence',
      dangling,
      join(dangling, 'future'),
      join(file, 'future'),
    ])
      expect(() => assertPrivateQaPath(path, repository)).toThrow(
        'Real source material and QA artifacts must remain outside the repository.',
      );
  });
});
