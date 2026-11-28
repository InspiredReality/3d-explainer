import { parse as parseYaml } from 'yaml';
import { z } from 'zod';
import {
  ExtensionFrontMatterSchema,
  ManifestSchema,
  ModuleFrontMatterSchema,
  ProfileSchema,
  QuestionnaireSchema,
  RulesFileSchema,
  type Manifest,
  type Profile,
  type QuestionnaireDefinition,
  type Quiz,
  type RulesFile,
  type Scene,
  type VarValue,
} from './schemas';

/** A file map: content-relative path (e.g. "baseline/manifest.json") to file text. */
export type FileMap = Record<string, string>;

export interface ContentIssue {
  code: string;
  path: string;
  message: string;
}

export interface Step {
  id: string;
  title: string;
  markdown: string;
  scene?: Scene;
  quiz?: Quiz;
  after?: string;
}

export interface ModuleDoc {
  path: string;
  kind: 'module';
  id: string;
  version: number;
  title: string;
  vars: Record<string, VarValue>;
  sources: string[];
  verified: boolean;
  steps: Step[];
}

export interface ExtensionDoc {
  path: string;
  kind: 'extension';
  id: string;
  target: string;
  sources: string[];
  verified: boolean;
  steps: Step[];
}

export type Doc = ModuleDoc | ExtensionDoc;

export interface BaselineContent {
  manifest: Manifest;
  questionnaire: QuestionnaireDefinition;
  rules: RulesFile;
  modules: Record<string, ModuleDoc>;
  docs: Record<string, Doc>;
  errors: ContentIssue[];
}

export interface CustomerContent {
  profile: Profile | null;
  docs: Record<string, Doc>;
  errors: ContentIssue[];
}

export interface CustomerSummary {
  id: string;
  name: string;
}

const VAR_PATTERN = /\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;

/** Replace `{{name}}` using vars. Unknown names are reported through onUnknown and left as-is. */
export function interpolate(
  text: string,
  vars: Record<string, VarValue>,
  onUnknown: (name: string) => void,
): string {
  return text.replace(VAR_PATTERN, (match, name: string) => {
    if (Object.prototype.hasOwnProperty.call(vars, name)) return String(vars[name]);
    onUnknown(name);
    return match;
  });
}

export function findVariables(text: string): string[] {
  return [...text.matchAll(VAR_PATTERN)].map((m) => m[1] as string);
}

function formatZod(error: z.ZodError): string {
  return error.issues
    .map((i) => `${i.path.length ? i.path.join('.') : '(root)'}: ${i.message}`)
    .join('; ');
}

function parseJson<T>(path: string, text: string | undefined, schema: z.ZodType<T>, issues: ContentIssue[]): T | null {
  if (text === undefined) {
    issues.push({ code: 'missing-file', path, message: 'file not found' });
    return null;
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    issues.push({ code: 'invalid-json', path, message: `invalid JSON: ${(e as Error).message}` });
    return null;
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    issues.push({ code: 'invalid-schema', path, message: formatZod(result.error) });
    return null;
  }
  return result.data;
}

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n([\s\S]*))?$/;
const STEP_HEADING = /^##\s+(.*?)\s*\{#([^}\s]+)\}\s*$/;

interface RawBodyStep {
  id: string;
  title: string;
  markdown: string;
}

function parseBody(path: string, body: string, issues: ContentIssue[]): RawBodyStep[] {
  const steps: RawBodyStep[] = [];
  let current: { id: string; title: string; lines: string[] } | null = null;
  let strayLines: string[] = [];
  let inFence = false;

  const flush = () => {
    if (current) steps.push({ id: current.id, title: current.title, markdown: current.lines.join('\n').trim() });
    current = null;
  };

  for (const line of body.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (!inFence && /^##\s/.test(line)) {
      const m = STEP_HEADING.exec(line);
      if (!m) {
        issues.push({
          code: 'bad-step-heading',
          path,
          message: `heading "${line.trim()}" has no {#step-id}; every "##" heading must be a step like "## Title {#step-id}"`,
        });
        continue;
      }
      flush();
      current = { id: m[2] as string, title: m[1] as string, lines: [] };
      continue;
    }
    if (current) current.lines.push(line);
    else strayLines.push(line);
  }
  flush();
  if (strayLines.join('').trim() !== '') {
    issues.push({ code: 'stray-content', path, message: 'text found before the first step heading' });
  }
  strayLines = [];
  return steps;
}

/** Parse one module or extension Markdown file. Problems are pushed to issues; returns null if unusable. */
export function parseDoc(path: string, text: string, issues: ContentIssue[]): Doc | null {
  const normalized = text.replace(/^﻿/, '');
  const match = FRONT_MATTER.exec(normalized);
  if (!match) {
    issues.push({ code: 'missing-front-matter', path, message: 'file must start with a --- YAML front matter block' });
    return null;
  }
  let data: unknown;
  try {
    data = parseYaml(match[1] as string);
  } catch (e) {
    issues.push({ code: 'invalid-yaml', path, message: `invalid YAML front matter: ${(e as Error).message}` });
    return null;
  }
  const kind = typeof data === 'object' && data !== null ? (data as { kind?: unknown }).kind : undefined;
  const schema =
    kind === 'module' ? ModuleFrontMatterSchema : kind === 'extension' ? ExtensionFrontMatterSchema : null;
  if (!schema) {
    issues.push({ code: 'invalid-schema', path, message: 'front matter "kind" must be "module" or "extension"' });
    return null;
  }
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    issues.push({ code: 'invalid-schema', path, message: formatZod(parsed.error) });
    return null;
  }
  const fm = parsed.data;

  const before = issues.length;
  const bodySteps = parseBody(path, match[2] ?? '', issues);

  const bodyIds = new Set<string>();
  for (const s of bodySteps) {
    if (bodyIds.has(s.id)) issues.push({ code: 'duplicate-step', path, message: `step id "${s.id}" appears twice in the body` });
    bodyIds.add(s.id);
  }
  const metaIds = new Set<string>();
  for (const s of fm.steps) {
    if (metaIds.has(s.id)) issues.push({ code: 'duplicate-step', path, message: `step id "${s.id}" appears twice in front matter` });
    metaIds.add(s.id);
    if (!bodyIds.has(s.id)) {
      issues.push({ code: 'step-missing-body', path, message: `front matter step "${s.id}" has no "## ... {#${s.id}}" heading` });
    }
  }
  for (const s of bodySteps) {
    if (!metaIds.has(s.id)) {
      issues.push({ code: 'step-missing-meta', path, message: `heading step "${s.id}" is not listed in front matter steps` });
    }
    if (!/^[a-z0-9][a-z0-9-]*$/.test(s.id)) {
      issues.push({ code: 'bad-step-id', path, message: `step id "${s.id}" must be lowercase letters, digits and dashes` });
    }
  }
  if (issues.length > before) return null;

  const steps: Step[] = bodySteps.map((b) => {
    const meta = fm.steps.find((m) => m.id === b.id);
    const step: Step = { id: b.id, title: b.title, markdown: b.markdown };
    if (meta?.scene) step.scene = meta.scene;
    if (meta?.quiz) step.quiz = meta.quiz;
    if (meta?.after) step.after = meta.after;
    return step;
  });

  if (fm.kind === 'module') {
    return {
      path,
      kind: 'module',
      id: fm.id,
      version: fm.version,
      title: fm.title,
      vars: fm.vars,
      sources: fm.sources,
      verified: fm.verified,
      steps,
    };
  }
  return { path, kind: 'extension', id: fm.id, target: fm.target, sources: fm.sources, verified: fm.verified, steps };
}

function parseDocsUnder(prefix: string, files: FileMap, issues: ContentIssue[]): Record<string, Doc> {
  const docs: Record<string, Doc> = {};
  for (const path of Object.keys(files).sort()) {
    if (!path.startsWith(prefix) || !path.endsWith('.md')) continue;
    const doc = parseDoc(path, files[path] as string, issues);
    if (doc) docs[path] = doc;
  }
  return docs;
}

export function parseBaseline(files: FileMap): BaselineContent {
  const errors: ContentIssue[] = [];
  const manifest = parseJson('baseline/manifest.json', files['baseline/manifest.json'], ManifestSchema, errors);
  const questionnaire = parseJson(
    'baseline/questionnaire.json',
    files['baseline/questionnaire.json'],
    QuestionnaireSchema,
    errors,
  );
  const rules = parseJson('baseline/rules.json', files['baseline/rules.json'], RulesFileSchema, errors);
  const docs = parseDocsUnder('baseline/', files, errors);

  const modules: Record<string, ModuleDoc> = {};
  for (const doc of Object.values(docs)) {
    if (doc.kind !== 'module') continue;
    if (!doc.path.startsWith('baseline/modules/')) {
      errors.push({ code: 'misplaced-module', path: doc.path, message: 'baseline modules must live in baseline/modules/' });
      continue;
    }
    if (modules[doc.id]) {
      errors.push({ code: 'duplicate-module', path: doc.path, message: `module id "${doc.id}" is already defined in ${modules[doc.id]?.path}` });
      continue;
    }
    modules[doc.id] = doc;
  }

  return {
    manifest: manifest ?? { baselineVersion: 1, modules: [] as string[] } as unknown as Manifest,
    questionnaire: questionnaire ?? { version: 1, questions: [] },
    rules: rules ?? { rules: [] },
    modules,
    docs,
    errors,
  };
}

export function parseCustomer(id: string, files: FileMap): CustomerContent {
  const errors: ContentIssue[] = [];
  const profilePath = `customers/${id}/profile.json`;
  const profile = parseJson(profilePath, files[profilePath], ProfileSchema, errors);
  if (profile && profile.id !== id) {
    errors.push({ code: 'invalid-schema', path: profilePath, message: `profile id "${profile.id}" does not match folder "${id}"` });
  }
  const docs = parseDocsUnder(`customers/${id}/`, files, errors);
  return { profile, docs, errors };
}

/** List customer ids and names. Broken profiles are listed by id so the problem stays visible. */
export function listCustomerSummaries(files: FileMap): CustomerSummary[] {
  const out: CustomerSummary[] = [];
  for (const path of Object.keys(files).sort()) {
    const m = /^customers\/([^/]+)\/profile\.json$/.exec(path);
    if (!m) continue;
    const id = m[1] as string;
    let name = id;
    try {
      const raw = JSON.parse(files[path] as string) as { name?: unknown };
      if (typeof raw.name === 'string') name = raw.name;
    } catch {
      /* the error is reported when the customer is loaded */
    }
    out.push({ id, name });
  }
  return out;
}
