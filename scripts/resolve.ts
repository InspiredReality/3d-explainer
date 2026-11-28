import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeContent, resolve, resolveForCustomer } from '../packages/training/src/core/index.ts';
import { createNodeRepository } from '../packages/training/src/repository/node.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = createNodeRepository(join(root, 'content'));

function write(id: string, workflow: unknown): void {
  const dir = join(root, 'generated', id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'workflow.json'), JSON.stringify(workflow, null, 2) + '\n');
}

const baseline = await repo.getBaseline();
const results: { id: string; errors: number; warnings: number }[] = [];

const base = resolve(mergeContent(baseline), {});
write('baseline', base);
results.push({ id: 'baseline', errors: base.errors.length, warnings: base.warnings.length });

for (const { id } of await repo.listCustomers()) {
  const customer = await repo.getCustomer(id);
  const wf = resolveForCustomer(baseline, customer);
  write(id, wf);
  results.push({ id, errors: wf.errors.length, warnings: wf.warnings.length });
  for (const e of wf.errors) console.error(`  error [${e.code}] ${e.path ?? ''} ${e.message}`);
}
for (const e of base.errors) console.error(`  error [${e.code}] ${e.path ?? ''} ${e.message}`);

for (const r of results) console.log(`${r.id.padEnd(12)} errors=${r.errors} warnings=${r.warnings} -> generated/${r.id}/workflow.json`);
if (results.some((r) => r.errors > 0)) process.exit(1);
