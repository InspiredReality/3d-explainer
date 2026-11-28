// Vite-only: bundles the repo's content/ folder into the browser build.
import type { FileMap } from '../core';
import { createRepositoryFromFiles } from './fromFiles';
import type { ContentRepository } from './types';

const raw = import.meta.glob('../../../../content/**/*.{json,md}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export function bundledFiles(): FileMap {
  const files: FileMap = {};
  for (const [key, text] of Object.entries(raw)) {
    const idx = key.indexOf('/content/');
    files[key.slice(idx + '/content/'.length)] = text;
  }
  return files;
}

export function createBundledRepository(): ContentRepository {
  return createRepositoryFromFiles(bundledFiles());
}
