import { useEffect, useMemo, useState } from 'react';
import {
  LessonPlayer,
  Questionnaire,
  WarningList,
  WorkflowDiff,
  createBundledRepository,
  mergeContent,
  resolve,
  type Answers,
  type BaselineContent,
  type CustomerContent,
  type CustomerSummary,
} from '@demo/training';
import styles from './App.module.css';

const repo = createBundledRepository();
type Selection = 'baseline' | 'custom' | string;

function defaultsOf(baseline: BaselineContent): Answers {
  return Object.fromEntries(baseline.questionnaire.questions.map((q) => [q.id, q.default]));
}

export function App() {
  const [baseline, setBaseline] = useState<BaselineContent | null>(null);
  const [customers, setCustomers] = useState<CustomerSummary[]>([]);
  const [loaded, setLoaded] = useState<Record<string, CustomerContent>>({});
  const [selection, setSelection] = useState<Selection>('baseline');
  const [answers, setAnswers] = useState<Answers>({});

  useEffect(() => {
    void (async () => {
      const b = await repo.getBaseline();
      const list = await repo.listCustomers();
      const entries = await Promise.all(list.map(async (c) => [c.id, await repo.getCustomer(c.id)] as const));
      setBaseline(b);
      setCustomers(list);
      setLoaded(Object.fromEntries(entries));
      setAnswers(defaultsOf(b));
    })();
  }, []);

  const customer = loaded[selection];
  const savedAnswers: Answers = useMemo(() => {
    if (!baseline) return {};
    return customer?.profile ? { ...defaultsOf(baseline), ...customer.profile.answers } : defaultsOf(baseline);
  }, [baseline, customer]);

  const workflow = useMemo(() => {
    if (!baseline) return null;
    const content = mergeContent(baseline, customer);
    const profile = customer?.profile;
    return resolve(content, answers, profile?.changes ?? [], profile ? { customerId: profile.id, baselineVersion: profile.baselineVersion } : {});
  }, [baseline, customer, answers]);

  if (!baseline || !workflow) return <p className={styles.loading}>Loading…</p>;

  const edited = JSON.stringify(answers) !== JSON.stringify(savedAnswers);
  const choose = (next: Selection) => {
    setSelection(next);
    if (next === 'custom') return; // keep the current answers, drop customer changes
    const c = loaded[next];
    setAnswers(c?.profile ? { ...defaultsOf(baseline), ...c.profile.answers } : defaultsOf(baseline));
  };
  const options: { id: Selection; label: string }[] = [
    { id: 'baseline', label: 'Baseline' },
    ...customers.map((c) => ({ id: c.id, label: c.name })),
    { id: 'custom', label: 'Custom' },
  ];

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1>Customer-adaptive training demo</h1>
        <p>Fictional customers, placeholder numbers, content not verified against product docs.</p>
      </header>
      <main className={styles.grid}>
        <section className={styles.panel} aria-label="Customer and questionnaire">
          <h2>Customer</h2>
          <div role="radiogroup" aria-label="Customer" className={styles.picker}>
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={selection === o.id}
                className={selection === o.id ? styles.selected : ''}
                onClick={() => choose(o.id)}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className={styles.hint}>
            {selection === 'custom'
              ? 'Custom: your answers, no customer-specific changes.'
              : customer?.profile
                ? `${customer.profile.changes.length} customer-specific change(s) applied.`
                : 'Shared best-practices baseline.'}
          </p>
          <h2>Questionnaire</h2>
          <Questionnaire definition={baseline.questionnaire} value={answers} onChange={setAnswers} />
          <div className={styles.reset}>
            {edited ? <span className={styles.edited}>Edited, preview only (nothing is saved)</span> : <span />}
            <button type="button" onClick={() => setAnswers(savedAnswers)} disabled={!edited}>Reset</button>
          </div>
        </section>

        <section className={styles.center} aria-label="Lesson">
          <LessonPlayer key={selection} workflow={workflow} />
        </section>

        <section className={styles.panel} aria-label="Differences and warnings">
          <h2>What differs from baseline</h2>
          <WorkflowDiff workflow={workflow} />
          <WarningList warnings={workflow.warnings} errors={workflow.errors} />
        </section>
      </main>
    </div>
  );
}
