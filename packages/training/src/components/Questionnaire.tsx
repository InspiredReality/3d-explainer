import { useId } from 'react';
import type { Answers, QuestionnaireDefinition } from '../core';
import styles from './Questionnaire.module.css';

export interface QuestionnaireProps {
  definition: QuestionnaireDefinition;
  value: Answers;
  onChange: (answers: Answers) => void;
}

function pretty(option: string): string {
  return option.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

export function Questionnaire({ definition, value, onChange }: QuestionnaireProps) {
  const prefix = useId();
  const set = (id: string, v: Answers[string]) => onChange({ ...value, [id]: v });
  return (
    <form className={styles.root} onSubmit={(e) => e.preventDefault()} aria-label="Questionnaire">
      {definition.questions.map((q) => {
        const current = value[q.id] ?? q.default;
        const name = `${prefix}-${q.id}`;
        return (
          <fieldset key={q.id} className={styles.question}>
            <legend>{q.label}</legend>
            {q.type === 'boolean' ? (
              <label className={styles.option}>
                <input type="checkbox" checked={current === true} onChange={(e) => set(q.id, e.target.checked)} />
                <span>{current === true ? 'Yes' : 'No'}</span>
              </label>
            ) : null}
            {q.type === 'single'
              ? q.options.map((o) => (
                  <label key={o} className={styles.option}>
                    <input type="radio" name={name} checked={current === o} onChange={() => set(q.id, o)} />
                    <span>{pretty(o)}</span>
                  </label>
                ))
              : null}
            {q.type === 'multi'
              ? q.options.map((o) => {
                  const list = Array.isArray(current) ? current : [];
                  return (
                    <label key={o} className={styles.option}>
                      <input
                        type="checkbox"
                        checked={list.includes(o)}
                        onChange={(e) => set(q.id, e.target.checked ? q.options.filter((x) => x === o || list.includes(x)) : list.filter((x) => x !== o))}
                      />
                      <span>{pretty(o)}</span>
                    </label>
                  );
                })
              : null}
          </fieldset>
        );
      })}
    </form>
  );
}
