import { describe, expect, it } from 'vitest';
import { fixtureFiles } from './fixtures';
import { mergeContent, parseBaseline, parseCustomer, resolve, type Change, type FileMap } from './index';

function run(opts: { files?: FileMap; rules?: unknown; answers?: Record<string, never | boolean | string | string[]>; changes?: Change[]; baselineVersion?: number } = {}) {
  const files = { ...fixtureFiles(), ...(opts.files ?? {}) };
  if (opts.rules) files['baseline/rules.json'] = JSON.stringify({ rules: opts.rules });
  const baseline = parseBaseline(files);
  const customer = parseCustomer('c1', files);
  const meta = opts.baselineVersion === undefined ? {} : { baselineVersion: opts.baselineVersion };
  return resolve(mergeContent(baseline, customer), opts.answers ?? {}, opts.changes ?? [], meta);
}

const alpha = (w: ReturnType<typeof run>) => w.modules.find((m) => m.id === 'alpha')!;

describe('baseline', () => {
  it('resolves with defaults, no warnings or errors', () => {
    const w = run();
    expect(w.errors).toEqual([]);
    expect(w.warnings).toEqual([]);
    expect(alpha(w).steps.map((s) => s.id)).toEqual(['one', 'two']);
    expect(alpha(w).vars.days).toMatchObject({ value: 10, baseline: 10, setBy: null });
    expect(alpha(w).steps[0]?.scene?.label).toBe('10 days');
    expect(alpha(w).steps[0]?.quiz?.options).toEqual(['10', '99']);
  });

  it('is deterministic', () => {
    const rules = [{ id: 'r', when: { flag: true }, why: 'w', changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] }];
    const a = JSON.stringify(run({ rules, answers: { flag: true } }));
    const b = JSON.stringify(run({ rules, answers: { flag: true } }));
    expect(a).toBe(b);
    expect(a).not.toMatch(/20\d\d-\d\d-\d\dT/);
  });
});

describe('rules', () => {
  it('sets vars and records why', () => {
    const rules = [{ id: 'r', when: { flag: true }, why: 'Because', changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] }];
    const w = run({ rules, answers: { flag: true } });
    expect(alpha(w).vars.days).toEqual({ value: 5, baseline: 10, setBy: { layer: 'rule', ruleOrFile: 'r' }, why: 'Because' });
    expect(alpha(w).steps[0]?.markdown).toBe('Due in 5 days.');
  });

  it('matches includes on multi answers and ANDs all keys', () => {
    const rules = [
      { id: 'r', when: { kinds: { includes: 'y' }, flag: true }, why: 'w', changes: [{ module: 'alpha', op: 'extend', file: 'baseline/variants/ext-a.md' }] },
    ];
    expect(alpha(run({ rules, answers: { kinds: ['x', 'y'] } })).steps.map((s) => s.id)).toEqual(['one', 'two']);
    expect(alpha(run({ rules, answers: { kinds: ['x', 'y'], flag: true } })).steps.map((s) => s.id)).toEqual(['one', 'extra', 'two']);
  });

  it('appends a step with a missing anchor and warns', () => {
    const rules = [{ id: 'r', when: { flag: true }, why: 'w', changes: [{ module: 'alpha', op: 'extend', file: 'baseline/variants/ext-b.md' }] }];
    const w = run({ rules, answers: { flag: true } });
    expect(alpha(w).steps.map((s) => s.id)).toEqual(['one', 'two', 'tail']);
    expect(w.warnings.map((x) => x.code)).toEqual(['missing-anchor']);
  });

  it('higher priority wins a same-layer var conflict with a warning', () => {
    const rules = [
      { id: 'lo', when: { flag: true }, why: 'lo', priority: 1, changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] },
      { id: 'hi', when: { flag2: true }, why: 'hi', priority: 2, changes: [{ module: 'alpha', op: 'set', vars: { days: 6 } }] },
    ];
    const w = run({ rules, answers: { flag: true, flag2: true } });
    expect(alpha(w).vars.days?.value).toBe(6);
    expect(w.warnings.map((x) => x.code)).toEqual(['conflict']);
    expect(w.errors).toEqual([]);
  });

  it('equal priority conflict is an error', () => {
    const rules = [
      { id: 'a', when: { flag: true }, why: 'a', changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] },
      { id: 'b', when: { flag2: true }, why: 'b', changes: [{ module: 'alpha', op: 'set', vars: { days: 6 } }] },
    ];
    const w = run({ rules, answers: { flag: true, flag2: true } });
    expect(w.errors.map((x) => x.code)).toContain('conflict');
  });

  it('same value from two rules is not a conflict', () => {
    const rules = [
      { id: 'a', when: { flag: true }, why: 'a', changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] },
      { id: 'b', when: { flag2: true }, why: 'b', changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] },
    ];
    const w = run({ rules, answers: { flag: true, flag2: true } });
    expect(w.errors).toEqual([]);
    expect(w.warnings).toEqual([]);
  });

  it('two replaces at equal priority is an error; different priority is a warning', () => {
    const rep = (id: string, priority?: number) => ({ id, when: { flag: true }, why: id, ...(priority === undefined ? {} : { priority }), changes: [{ module: 'alpha', op: 'replace', file: 'customers/c1/replace-alpha.md' }] });
    expect(run({ rules: [rep('a'), rep('b')], answers: { flag: true } }).errors.map((x) => x.code)).toContain('conflict');
    const w = run({ rules: [rep('a', 1), rep('b', 2)], answers: { flag: true } });
    expect(w.errors).toEqual([]);
    expect(w.warnings.map((x) => x.code)).toContain('conflict');
  });
});

describe('customer layer', () => {
  it('customer set beats rule set', () => {
    const rules = [{ id: 'r', when: { flag: true }, why: 'rule', changes: [{ module: 'alpha', op: 'set', vars: { days: 5 } }] }];
    const w = run({ rules, answers: { flag: true }, changes: [{ module: 'alpha', op: 'set', vars: { days: 21 }, why: 'policy' }] });
    expect(alpha(w).vars.days).toMatchObject({ value: 21, baseline: 10, why: 'policy' });
    expect(w.warnings).toEqual([]);
  });

  it('two customer sets with different values is an error', () => {
    const w = run({ changes: [{ module: 'alpha', op: 'set', vars: { days: 1 } }, { module: 'alpha', op: 'set', vars: { days: 2 } }] });
    expect(w.errors.map((x) => x.code)).toContain('conflict');
  });

  it('replace swaps the module and drops lower-layer extensions', () => {
    const rules = [{ id: 'r', when: { flag: true }, why: 'rule', changes: [{ module: 'alpha', op: 'extend', file: 'baseline/variants/ext-a.md' }] }];
    const w = run({
      rules,
      answers: { flag: true },
      changes: [
        { module: 'alpha', op: 'replace', file: 'customers/c1/replace-alpha.md', baseVersion: 1, why: 'own process' },
        { module: 'alpha', op: 'extend', file: 'customers/c1/ext.md', baseVersion: 2 },
      ],
    });
    expect(alpha(w).steps.map((s) => s.id)).toEqual(['custom', 'audit']);
    expect(alpha(w).vars.days).toMatchObject({ value: 3, baseline: 10 });
    expect(alpha(w).replaced?.baselineStepIds).toEqual(['one', 'two']);
    expect(w.warnings.map((x) => x.code).sort()).toEqual(['dropped-extension', 'stale-change']);
    expect(w.errors).toEqual([]);
  });

  it('stale-change still applies the change', () => {
    const w = run({ changes: [{ module: 'alpha', op: 'extend', file: 'customers/c1/ext.md', baseVersion: 1 }] });
    expect(alpha(w).steps.map((s) => s.id)).toEqual(['one', 'two', 'audit']);
    expect(w.warnings.map((x) => x.code)).toEqual(['stale-change']);
  });

  it('flags a baseline mismatch', () => {
    expect(run({ baselineVersion: 7 }).warnings.map((x) => x.code)).toEqual(['baseline-mismatch']);
  });
});

describe('errors', () => {
  it('unknown var in set is an error', () => {
    const w = run({ changes: [{ module: 'alpha', op: 'set', vars: { nope: 1 } }] });
    expect(w.errors.map((x) => x.code)).toContain('unknown-var');
  });

  it('unknown variable in text is an error with the file path', () => {
    const files = { 'baseline/modules/beta.md': fixtureFiles()['baseline/modules/beta.md']!.replace('{{who}}', '{{whom}}') };
    const w = run({ files });
    const e = w.errors.find((x) => x.code === 'unknown-variable');
    expect(e?.path).toBe('baseline/modules/beta.md');
  });

  it('bad step ids and headings are errors with the file path', () => {
    const bad = fixtureFiles()['baseline/modules/beta.md']!.replace('{#only}', '');
    const w = run({ files: { 'baseline/modules/beta.md': bad } });
    expect(w.errors.map((x) => x.code)).toEqual(expect.arrayContaining(['bad-step-heading', 'step-missing-body']));
    expect(w.errors.every((x) => x.path === 'baseline/modules/beta.md' || x.module === 'beta')).toBe(true);
    expect(w.errors.some((x) => x.code === 'missing-module')).toBe(true);
  });

  it('a heading id that is not in front matter is an error', () => {
    const bad = fixtureFiles()['baseline/modules/beta.md']!.replace('{#only}', '{#other}');
    const codes = run({ files: { 'baseline/modules/beta.md': bad } }).errors.map((x) => x.code);
    expect(codes).toEqual(expect.arrayContaining(['step-missing-body', 'step-missing-meta']));
  });

  it('invalid JSON is reported with the path', () => {
    const w = run({ files: { 'baseline/rules.json': '{ nope' } });
    expect(w.errors).toContainEqual(expect.objectContaining({ code: 'invalid-json', path: 'baseline/rules.json' }));
  });

  it('schema violations are reported with the path', () => {
    const w = run({ files: { 'baseline/manifest.json': JSON.stringify({ baselineVersion: 'x', modules: [] }) } });
    expect(w.errors).toContainEqual(expect.objectContaining({ code: 'invalid-schema', path: 'baseline/manifest.json' }));
  });

  it('an invalid answer is an error', () => {
    expect(run({ answers: { tool: 'zzz' } }).errors.map((x) => x.code)).toContain('invalid-answer');
    expect(run({ answers: { nope: true } as never }).errors.map((x) => x.code)).toContain('unknown-answer');
  });

  it('a missing extension file is an error', () => {
    const rules = [{ id: 'r', when: { flag: true }, why: 'w', changes: [{ module: 'alpha', op: 'extend', file: 'baseline/variants/none.md' }] }];
    expect(run({ rules, answers: { flag: true } }).errors.map((x) => x.code)).toContain('missing-file');
  });

  it('a quiz answer out of range is an error', () => {
    const bad = fixtureFiles()['baseline/modules/alpha.md']!.replace('answer: 0', 'answer: 5');
    expect(run({ files: { 'baseline/modules/alpha.md': bad } }).errors.map((x) => x.code)).toContain('invalid-schema');
  });
});
