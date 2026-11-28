import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mergeContent, resolve, resolveForCustomer, type Workflow } from './index';
import { createNodeRepository } from '../repository/node';

const repo = createNodeRepository(join(dirname(fileURLToPath(import.meta.url)), '../../../../content'));
const mod = (w: Workflow, id: string) => w.modules.find((m) => m.id === id)!;
const ids = (w: Workflow, id: string) => mod(w, id).steps.map((s) => s.id);

async function load(customerId: string) {
  const baseline = await repo.getBaseline();
  return resolveForCustomer(baseline, await repo.getCustomer(customerId));
}

describe('demo content', () => {
  it('baseline with default answers: no changes, no warnings, no errors', async () => {
    const baseline = await repo.getBaseline();
    const w = resolve(mergeContent(baseline), {});
    expect(w.errors).toEqual([]);
    expect(w.warnings).toEqual([]);
    expect(w.modules.map((m) => m.id)).toEqual(['scan-intake', 'prioritization', 'remediation-sla', 'ticketing']);
    for (const m of w.modules) {
      expect(m.verified).toBe(false);
      expect(m.steps.every((s) => s.origin.layer === 'baseline')).toBe(true);
      expect(Object.values(m.vars).every((v) => v.setBy === null && v.value === v.baseline)).toBe(true);
    }
    expect(ids(w, 'ticketing').at(-1)).toBe('create-ticket');
    expect(mod(w, 'prioritization').version).toBe(2);
  });

  it('Demo Bank', async () => {
    const w = await load('demo-bank');
    expect(w.errors).toEqual([]);
    expect(mod(w, 'remediation-sla').vars.criticalDays?.value).toBe(7);
    expect(mod(w, 'remediation-sla').vars.highDays?.value).toBe(30);
    const t = ids(w, 'ticketing');
    expect(t).toEqual(expect.arrayContaining(['group-findings', 'create-ticket', 'map-servicenow-fields', 'approve-change', 'attach-audit-evidence']));
    expect(t.indexOf('approve-change')).toBe(t.indexOf('create-ticket') + 1);
    expect(mod(w, 'ticketing').vars.ticketTool?.value).toBe('ServiceNow');
    expect(w.warnings).toEqual([]);
    expect(ids(w, 'prioritization')).toContain('boost-internet-facing');
    expect(ids(w, 'scan-intake')).not.toContain('import-code-scans');
  });

  it('Demo SaaS', async () => {
    const w = await load('demo-saas');
    expect(w.errors).toEqual([]);
    expect(mod(w, 'remediation-sla').vars.criticalDays?.value).toBe(15);
    expect(mod(w, 'remediation-sla').vars.highDays?.value).toBe(21);
    expect(mod(w, 'ticketing').vars.assignTo?.value).toBe('the asset owner');
    const codes = w.warnings.filter((x) => x.module === 'prioritization').map((x) => x.code).sort();
    expect(codes).toEqual(['dropped-extension', 'stale-change']);
    expect(ids(w, 'prioritization')).toEqual(['weekly-triage', 'assign-priority']);
    expect(ids(w, 'scan-intake')).toContain('import-code-scans');
    expect(ids(w, 'ticketing')).not.toContain('approve-change');
  });

  it('approval station only appears when needed', async () => {
    const stations = (w: Workflow) =>
      new Set(w.modules.flatMap((m) => m.steps.map((s) => s.scene?.node)).filter(Boolean));
    expect(stations(await load('demo-saas')).has('approval')).toBe(false);
    expect(stations(await load('demo-bank')).has('approval')).toBe(true);
  });

  it('is deterministic', async () => {
    expect(JSON.stringify(await load('demo-bank'))).toBe(JSON.stringify(await load('demo-bank')));
  });
});
