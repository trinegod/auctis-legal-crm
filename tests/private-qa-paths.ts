import { lstatSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';

const safeMessage = 'Real source material and QA artifacts must remain outside the repository.';

function contained(root: string, candidate: string) {
  const suffix = relative(root, candidate);
  return (
    suffix === '' || (suffix !== '..' && !suffix.startsWith(`..${sep}`) && !isAbsolute(suffix))
  );
}

/** Validate before creating reports: resolve existing ancestors, including symlink aliases. */
export function assertPrivateQaPath(path: string, repository = process.cwd()): string {
  try {
    if (!isAbsolute(path)) throw new Error(safeMessage);
    const absolute = resolve(path);
    if (contained(resolve(repository), absolute)) throw new Error(safeMessage);
    const root = realpathSync(repository);
    let ancestor = absolute;
    const missing: string[] = [];
    for (;;) {
      try {
        lstatSync(ancestor);
        break;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        const parent = dirname(ancestor);
        if (parent === ancestor) throw error;
        missing.unshift(basename(ancestor));
        ancestor = parent;
      }
    }
    if (missing.length && !statSync(ancestor).isDirectory()) throw new Error(safeMessage);
    const canonical = resolve(realpathSync(ancestor), ...missing);
    if (contained(root, canonical)) throw new Error(safeMessage);
    return canonical;
  } catch {
    throw new Error(safeMessage);
  }
}
