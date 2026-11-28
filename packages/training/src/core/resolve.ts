import {
  interpolate,
  type BaselineContent,
  type ContentIssue,
  type CustomerContent,
  type Doc,
  type ModuleDoc,
  type Step,
} from './parser';
import type { Answer, Answers, Change, QuestionnaireDefinition, Quiz, Rule, Scene, VarValue } from './schemas';

export type LayerName = 'baseline' | 'rule' | 'customer';

/** Everything resolve() needs: the baseline plus any customer files, merged by path. */
export interface ResolveContent {
  manifest: BaselineContent['manifest'];
  questionnaire: BaselineContent['questionnaire'];
  rules: BaselineContent['rules'];
  modules: Record<string, ModuleDoc>;
  docs: Record<string, Doc>;
  errors: ContentIssue[];
}

export function mergeContent(baseline: BaselineContent, customer?: CustomerContent | null): ResolveContent {
  return {
    manifest: baseline.manifest,
    questionnaire: baseline.questionnaire,
    rules: baseline.rules,
    modules: baseline.modules,
    docs: { ...baseline.docs, ...(customer?.docs ?? {}) },
    errors: [...baseline.errors, ...(customer?.errors ?? [])],
  };
}

export interface Origin {
  layer: LayerName;
  ruleOrFile: string;
  why: string;
}

export interface ResolvedVar {
  value: VarValue;
  /** Value in the baseline module, or null if the baseline module has no such variable. */
  baseline: VarValue | null;
  setBy: { layer: LayerName; ruleOrFile: string } | null;
  why: string | null;
}

export interface ResolvedStep {
  id: string;
  title: string;
  markdown: string;
  scene?: Scene;
  quiz?: Quiz;
  origin: Origin;
  verified: boolean;
}

export interface ResolvedModule {
  id: string;
  title: string;
  version: number;
  verified: boolean;
  sources: string[];
  vars: Record<string, ResolvedVar>;
  steps: ResolvedStep[];
  /** Set when the whole module body was replaced; lists the baseline step ids that were swapped out. */
  replaced?: { origin: Origin; baselineStepIds: string[] };
}

export interface Issue {
  code: string;
  module: string | null;
  message: string;
  path?: string;
}

export interface Workflow {
  baselineVersion: number;
  customerId: string | null;
  modules: ResolvedModule[];
  warnings: Issue[];
  errors: Issue[];
}

export interface ResolveMeta {
  customerId?: string | null;
  /** The baselineVersion the profile was written against. */
  baselineVersion?: number;
}

const RANK: Record<LayerName, number> = { baseline: 0, rule: 1, customer: 2 };

interface Op {
  layer: LayerName;
  order: number;
  source: string;
  why: string;
  /** Undefined for customer changes: any collision there is an error. */
  priority: number | undefined;
  change: Change;
}

const BASELINE_WHY = 'Baseline best practice';

function sameAnswer(a: Answer, b: Answer): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Check answers against the questionnaire and fill defaults. */
export function normalizeAnswers(questionnaire: QuestionnaireDefinition, answers: Answers): { answers: Answers; errors: Issue[] } {
  const errors: Issue[] = [];
  const out: Answers = {};
  const known = new Map(questionnaire.questions.map((q) => [q.id, q]));
  for (const key of Object.keys(answers).sort()) {
    if (!known.has(key)) errors.push({ code: 'unknown-answer', module: null, message: `answer "${key}" is not a questionnaire question` });
  }
  for (const q of questionnaire.questions) {
    const given = answers[q.id];
    if (given === undefined) {
      out[q.id] = q.default;
      continue;
    }
    let ok = false;
    if (q.type === 'boolean') ok = typeof given === 'boolean';
    else if (q.type === 'single') ok = typeof given === 'string' && q.options.includes(given);
    else ok = Array.isArray(given) && given.every((g) => q.options.includes(g));
    if (!ok) {
      errors.push({ code: 'invalid-answer', module: null, message: `answer for "${q.id}" is not valid for a ${q.type} question` });
      out[q.id] = q.default;
    } else {
      out[q.id] = given;
    }
  }
  return { answers: out, errors };
}

function ruleMatches(rule: Rule, answers: Answers): boolean {
  return Object.entries(rule.when).every(([key, expected]) => {
    const actual = answers[key];
    if (actual === undefined) return false;
    if (typeof expected === 'object') return Array.isArray(actual) && actual.includes(expected.includes);
    return !Array.isArray(actual) && actual === expected;
  });
}

function toIssue(i: ContentIssue): Issue {
  return { code: i.code, module: null, message: i.message, path: i.path };
}

/**
 * Pure, deterministic. Layers from lowest to highest: baseline, rules (matched against answers), customer changes.
 */
export function resolve(
  content: ResolveContent,
  answersIn: Answers,
  customerChanges: Change[] = [],
  meta: ResolveMeta = {},
): Workflow {
  const warnings: Issue[] = [];
  const errors: Issue[] = content.errors.map(toIssue);
  const warn = (code: string, module: string | null, message: string, path?: string) =>
    warnings.push(path ? { code, module, message, path } : { code, module, message });
  const fail = (code: string, module: string | null, message: string, path?: string) =>
    errors.push(path ? { code, module, message, path } : { code, module, message });

  const moduleIds = content.manifest.modules;
  const baselineVersion = content.manifest.baselineVersion;

  if (meta.baselineVersion !== undefined && meta.baselineVersion !== baselineVersion) {
    warn(
      'baseline-mismatch',
      null,
      `profile was written for baseline v${meta.baselineVersion} but the current baseline is v${baselineVersion}`,
    );
  }

  const normalized = normalizeAnswers(content.questionnaire, answersIn);
  errors.push(...normalized.errors);
  const answers = normalized.answers;

  // Collect operations.
  const questionIds = new Set(content.questionnaire.questions.map((q) => q.id));
  const ops: Op[] = [];
  let order = 0;
  for (const rule of content.rules.rules) {
    for (const key of Object.keys(rule.when)) {
      if (!questionIds.has(key)) {
        fail('unknown-question', null, `rule "${rule.id}" tests "${key}", which is not a questionnaire question`, 'baseline/rules.json');
      }
    }
    if (!ruleMatches(rule, answers)) continue;
    for (const change of rule.changes) {
      ops.push({ layer: 'rule', order: order++, source: rule.id, why: rule.why, priority: rule.priority ?? 0, change });
    }
  }
  customerChanges.forEach((change, i) => {
    const source = change.op === 'set' ? `customer change #${i + 1} (set ${change.module})` : change.file;
    ops.push({ layer: 'customer', order: order++, source, why: change.why ?? '', priority: undefined, change });
  });
  ops.sort((a, b) => RANK[a.layer] - RANK[b.layer] || a.order - b.order);

  for (const op of ops) {
    if (!moduleIds.includes(op.change.module)) {
      fail('unknown-module', op.change.module, `${op.layer} change "${op.source}" targets module "${op.change.module}", which is not in the manifest`);
    }
  }

  const modules: ResolvedModule[] = [];
  for (const moduleId of moduleIds) {
    const base = content.modules[moduleId];
    if (!base) {
      fail('missing-module', moduleId, `module "${moduleId}" is listed in the manifest but has no file in baseline/modules/`);
      continue;
    }
    const moduleOps = ops.filter((o) => o.change.module === moduleId);
    const resolved = resolveModule(content, base, moduleOps, { warn, fail });
    modules.push(resolved);
  }

  return { baselineVersion, customerId: meta.customerId ?? null, modules, warnings, errors };
}

interface Reporters {
  warn: (code: string, module: string | null, message: string, path?: string) => void;
  fail: (code: string, module: string | null, message: string, path?: string) => void;
}

/** Pick the winner among colliding ops: customer layer or equal priority is an error, otherwise higher priority wins. */
function pickWinner(
  group: Op[],
  moduleId: string,
  what: string,
  { warn, fail }: Reporters,
): Op {
  const first = group[0] as Op;
  if (group.length === 1) return first;
  const names = group.map((g) => `"${g.source}"`).join(' and ');
  if (first.layer === 'customer') {
    fail('conflict', moduleId, `customer changes collide on ${what}: ${names}; customer changes have no priority`);
    return first;
  }
  const top = Math.max(...group.map((g) => g.priority ?? 0));
  const winners = group.filter((g) => (g.priority ?? 0) === top);
  if (winners.length > 1) {
    fail('conflict', moduleId, `rules ${names} collide on ${what} with equal priority ${top}; set different priorities`);
    return winners[0] as Op;
  }
  const winner = winners[0] as Op;
  warn('conflict', moduleId, `rules ${names} collide on ${what}; "${winner.source}" wins with priority ${top}`);
  return winner;
}

function resolveModule(content: ResolveContent, base: ModuleDoc, ops: Op[], rep: Reporters): ResolvedModule {
  const { warn, fail } = rep;
  const moduleId = base.id;

  // Stale customer changes (still applied).
  for (const op of ops) {
    if (op.layer !== 'customer' || op.change.op === 'set') continue;
    const bv = op.change.baseVersion;
    if (bv !== undefined && bv !== base.version) {
      warn(
        'stale-change',
        moduleId,
        `"${op.source}" was written against ${moduleId} v${bv} but the baseline is now v${base.version}; review it`,
        op.change.file,
      );
    }
  }

  // Choose the content: highest-layer replace.
  let doc: ModuleDoc = base;
  let chosen: Op | null = null;
  const replaces = ops.filter((o) => o.change.op === 'replace');
  if (replaces.length > 0) {
    const topRank = Math.max(...replaces.map((o) => RANK[o.layer]));
    const group = replaces.filter((o) => RANK[o.layer] === topRank);
    const winner = pickWinner(group, moduleId, `replacing module "${moduleId}"`, rep);
    const file = (winner.change as { file: string }).file;
    const replacement = content.docs[file];
    if (!replacement) {
      fail('missing-file', moduleId, `replacement file "${file}" was not found or has errors`, file);
    } else if (replacement.kind !== 'module' || replacement.id !== moduleId) {
      fail('wrong-target', moduleId, `"${file}" must be kind: module with id: ${moduleId}`, file);
    } else {
      doc = replacement;
      chosen = winner;
    }
  }

  const chosenRank = chosen ? RANK[chosen.layer] : -1;
  const origin = (op: Op): Origin => ({ layer: op.layer, ruleOrFile: op.source, why: op.why });
  const baseOrigin: Origin = { layer: 'baseline', ruleOrFile: base.path, why: BASELINE_WHY };

  interface WorkStep {
    step: Step;
    path: string;
    verified: boolean;
    origin: Origin;
  }
  const work: WorkStep[] = doc.steps.map((step) => ({
    step,
    path: doc.path,
    verified: doc.verified,
    origin: chosen ? origin(chosen) : baseOrigin,
  }));
  const usedDocs: Doc[] = [doc];

  // Extensions: from the chosen replace's layer or higher.
  for (const op of ops) {
    if (op.change.op !== 'extend') continue;
    if (RANK[op.layer] < chosenRank) {
      warn(
        'dropped-extension',
        moduleId,
        `extension "${op.source}" (${op.layer} layer) was dropped because "${chosen?.source}" replaces ${moduleId} at a higher layer`,
        op.change.file,
      );
      continue;
    }
    const file = op.change.file;
    const ext = content.docs[file];
    if (!ext) {
      fail('missing-file', moduleId, `extension file "${file}" was not found or has errors`, file);
      continue;
    }
    if (ext.kind !== 'extension' || ext.target !== moduleId) {
      fail('wrong-target', moduleId, `"${file}" must be kind: extension with target: ${moduleId}`, file);
      continue;
    }
    usedDocs.push(ext);
    for (const step of ext.steps) {
      if (work.some((w) => w.step.id === step.id)) {
        fail('duplicate-step', moduleId, `step id "${step.id}" from "${file}" already exists in ${moduleId}`, file);
        continue;
      }
      const item: WorkStep = { step, path: file, verified: ext.verified, origin: origin(op) };
      if (step.after !== undefined) {
        const idx = work.findIndex((w) => w.step.id === step.after);
        if (idx >= 0) {
          work.splice(idx + 1, 0, item);
          continue;
        }
        warn('missing-anchor', moduleId, `step "${step.id}" in "${file}" comes after "${step.after}", which does not exist; appended instead`, file);
      }
      work.push(item);
    }
  }

  // Variables: final module's vars, then `set` in layer order.
  const vars: Record<string, ResolvedVar> = {};
  for (const [name, value] of Object.entries(doc.vars)) {
    vars[name] = { value, baseline: base.vars[name] ?? null, setBy: null, why: null };
  }
  for (const layer of ['rule', 'customer'] as const) {
    const byVar = new Map<string, { op: Op; value: VarValue }[]>();
    for (const op of ops) {
      if (op.layer !== layer || op.change.op !== 'set') continue;
      for (const [name, value] of Object.entries(op.change.vars)) {
        if (!Object.prototype.hasOwnProperty.call(vars, name)) {
          fail('unknown-var', moduleId, `"${op.source}" sets "${name}", which ${moduleId} does not declare`);
          continue;
        }
        byVar.set(name, [...(byVar.get(name) ?? []), { op, value }]);
      }
    }
    for (const [name, list] of byVar) {
      const distinct = list.filter((x, i) => list.findIndex((y) => y.value === x.value) === i);
      let winner = list[0] as { op: Op; value: VarValue };
      if (distinct.length > 1) {
        const w = pickWinner(distinct.map((d) => d.op), moduleId, `variable "${name}" (${distinct.map((d) => JSON.stringify(d.value)).join(' vs ')})`, rep);
        winner = distinct.find((d) => d.op === w) as typeof winner;
      }
      const target = vars[name] as ResolvedVar;
      target.value = winner.value;
      target.setBy = { layer: winner.op.layer, ruleOrFile: winner.op.source };
      target.why = winner.op.why || null;
    }
  }

  // Interpolate once everything is applied.
  const values: Record<string, VarValue> = {};
  for (const [name, v] of Object.entries(vars)) values[name] = v.value;
  const sub = (text: string, path: string): string =>
    interpolate(text, values, (name) =>
      fail('unknown-variable', moduleId, `"{{${name}}}" is not a variable of ${moduleId}`, path),
    );

  const steps: ResolvedStep[] = work.map((w) => {
    const out: ResolvedStep = {
      id: w.step.id,
      title: sub(w.step.title, w.path),
      markdown: sub(w.step.markdown, w.path),
      origin: w.origin,
      verified: w.verified,
    };
    if (w.step.scene) {
      out.scene = { ...w.step.scene };
      if (w.step.scene.label !== undefined) out.scene.label = sub(w.step.scene.label, w.path);
    }
    if (w.step.quiz) {
      out.quiz = {
        question: sub(w.step.quiz.question, w.path),
        options: w.step.quiz.options.map((o) => sub(o, w.path)),
        answer: w.step.quiz.answer,
      };
    }
    return out;
  });

  const sources = [...new Set(usedDocs.flatMap((d) => d.sources))].sort();
  const result: ResolvedModule = {
    id: moduleId,
    title: sub(doc.title, doc.path),
    version: doc.version,
    verified: usedDocs.every((d) => d.verified) && steps.every((s) => s.verified),
    sources,
    vars,
    steps,
  };
  if (chosen) result.replaced = { origin: origin(chosen), baselineStepIds: base.steps.map((s) => s.id) };
  return result;
}

/** Convenience for the common case: resolve a customer profile, optionally with previewed answers. */
export function resolveForCustomer(
  baseline: BaselineContent,
  customer: CustomerContent,
  answersOverride?: Answers,
): Workflow {
  const profile = customer.profile;
  const content = mergeContent(baseline, customer);
  if (!profile) {
    return resolve(content, answersOverride ?? {}, [], {});
  }
  return resolve(content, answersOverride ?? profile.answers, profile.changes, {
    customerId: profile.id,
    baselineVersion: profile.baselineVersion,
  });
}
