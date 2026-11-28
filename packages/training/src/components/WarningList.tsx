import type { Issue } from '../core';
import styles from './WarningList.module.css';

export interface WarningListProps {
  warnings: Issue[];
  errors: Issue[];
}

const EXPLAIN: Record<string, string> = {
  'stale-change': 'Customer change was written against an older module version. It was still applied; review it.',
  'dropped-extension': 'An extension from a lower layer was dropped because a higher layer replaced the module.',
  conflict: 'Two changes at the same level disagree. Priority decided the winner.',
  'baseline-mismatch': 'The profile was written for a different baseline version.',
  'missing-anchor': 'A step asked to go after a step that does not exist, so it was added at the end.',
};

function Item({ issue, kind }: { issue: Issue; kind: 'warning' | 'error' }) {
  return (
    <li className={`${styles.item} ${kind === 'error' ? styles.error : styles.warning}`}>
      <div>
        <span className={styles.code}>{issue.code}</span>
        {issue.module ? <span className={styles.module}>{issue.module}</span> : null}
      </div>
      <p className={styles.message}>{issue.message}</p>
      {EXPLAIN[issue.code] ? <p className={styles.explain}>{EXPLAIN[issue.code]}</p> : null}
      {issue.path ? <p className={styles.path}>{issue.path}</p> : null}
    </li>
  );
}

export function WarningList({ warnings, errors }: WarningListProps) {
  if (warnings.length === 0 && errors.length === 0) {
    return <p className={styles.none}>No warnings or errors.</p>;
  }
  return (
    <div className={styles.root}>
      {errors.length > 0 ? (
        <section aria-label="Errors" role="alert">
          <h3 className={styles.heading}>Errors ({errors.length})</h3>
          <ul className={styles.list}>{errors.map((e, i) => <Item key={i} issue={e} kind="error" />)}</ul>
        </section>
      ) : null}
      {warnings.length > 0 ? (
        <section aria-label="Warnings">
          <h3 className={styles.heading}>Warnings ({warnings.length})</h3>
          <ul className={styles.list}>{warnings.map((w, i) => <Item key={i} issue={w} kind="warning" />)}</ul>
        </section>
      ) : null}
    </div>
  );
}
