import type { Workflow } from '../core';
import styles from './WorkflowDiff.module.css';

export interface WorkflowDiffProps {
  workflow: Workflow;
}

const LAYER_LABEL = { baseline: 'Baseline', rule: 'Questionnaire rule', customer: 'Customer change' } as const;

export function WorkflowDiff({ workflow }: WorkflowDiffProps) {
  const blocks = workflow.modules
    .map((m) => {
      const changedVars = Object.entries(m.vars).filter(([, v]) => v.baseline === null || v.value !== v.baseline);
      const changedSteps = m.steps.filter((s) => s.origin.layer !== 'baseline');
      return { m, changedVars, changedSteps };
    })
    .filter((b) => b.changedVars.length > 0 || b.changedSteps.length > 0 || b.m.replaced);

  if (blocks.length === 0) return <p className={styles.none}>Identical to the baseline.</p>;

  return (
    <div className={styles.root}>
      {blocks.map(({ m, changedVars, changedSteps }) => (
        <section key={m.id} className={styles.module} aria-label={`Changes in ${m.title}`}>
          <h3 className={styles.title}>{m.title}</h3>
          {m.replaced ? (
            <p className={styles.replaced}>
              <strong>Replaced.</strong> The whole module comes from {m.replaced.origin.ruleOrFile}
              {m.replaced.origin.why ? ` (${m.replaced.origin.why})` : ''}. Baseline steps swapped out: {m.replaced.baselineStepIds.length}.
            </p>
          ) : null}
          {changedVars.length > 0 ? (
            <ul className={styles.list} aria-label="Changed values">
              {changedVars.map(([name, v]) => (
                <li key={name}>
                  <code>{name}</code>: <span className={styles.old}>{v.baseline === null ? '(none)' : String(v.baseline)}</span>
                  {' → '}<strong>{String(v.value)}</strong>
                  {v.setBy ? <span className={styles.why}> Why: {v.why || v.setBy.ruleOrFile} ({LAYER_LABEL[v.setBy.layer]})</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
          {changedSteps.length > 0 ? (
            <ul className={styles.list} aria-label={m.replaced ? 'Replacement steps' : 'Added steps'}>
              {changedSteps.map((s) => (
                <li key={s.id}>
                  <strong>{m.replaced ? 'Replacement step' : 'Added step'}:</strong> {s.title}
                  <span className={styles.why}> Why: {s.origin.why || s.origin.ruleOrFile} ({LAYER_LABEL[s.origin.layer]})</span>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}
    </div>
  );
}
