// Node-only. Do not import from browser code.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import type { FileMap } from '../core';
import { createRepositoryFromFiles } from './fromFiles';
import type { ContentRepository } from './types';

function walk(dir: string, out: string[]): void {
  for (const name of readdirSync(dir).sort()) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (name.endsWith('.json') || name.endsWith('.md')) out.push(full);
  }
}

/** Read every .json and .md under contentDir into a file map keyed by content-relative path. */
export function readContentFiles(contentDir: string): FileMap {
  const paths: string[] = [];
  walk(contentDir, paths);
  const files: FileMap = {};
  for (const p of paths) files[relative(contentDir, p).split(sep).join('/')] = readFileSync(p, 'utf8');
  return files;
}

export function createNodeRepository(contentDir: string): ContentRepository {
  return createRepositoryFromFiles(readContentFiles(contentDir));
}
