import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import Markdown from 'react-markdown';
import type { Workflow } from '../core';
import { flattenSteps, usedStations } from '../stations';
import { SceneView } from './SceneView';
import styles from './LessonPlayer.module.css';

export interface StepChangeInfo {
  index: number;
  total: number;
  moduleId: string;
  stepId: string;
}

export interface LessonPlayerProps {
  workflow: Workflow;
  onStepChange?: (info: StepChangeInfo) => void;
  onComplete?: () => void;
  /** Time per step while playing. Default 6000. */
  stepDurationMs?: number;
  /** Start in presentation mode (autoplay, larger text, quiz answers revealed). */
  defaultPresentation?: boolean;
  /** Initial view. Default '3d', which falls back to 2D when WebGL is unavailable. */
  defaultView?: '2d' | '3d';
}

function Quiz({ quiz, reveal, resetKey }: { quiz: NonNullable<ReturnType<typeof flattenSteps>[number]['step']['quiz']>; reveal: boolean; resetKey: string }) {
  const name = useId();
  const [picked, setPicked] = useState<number | null>(null);
  useEffect(() => setPicked(null), [resetKey]);
  const shown = reveal ? quiz.answer : picked;
  return (
    <fieldset className={styles.quiz}>
      <legend>{quiz.question}</legend>
      {quiz.options.map((option, i) => (
        <label key={i} className={styles.option}>
          <input type="radio" name={name} checked={shown === i} disabled={reveal} onChange={() => setPicked(i)} />
          <span>{option}</span>
        </label>
      ))}
      <p className={styles.feedback} role="status">
        {shown === null ? '' : shown === quiz.answer ? 'Correct.' : 'Not quite. Try another answer.'}
      </p>
    </fieldset>
  );
}

export function LessonPlayer({ workflow, onStepChange, onComplete, stepDurationMs = 6000, defaultPresentation = false, defaultView = '3d' }: LessonPlayerProps) {
  const [view, setView] = useState<'2d' | '3d'>(defaultView);
  const flat = useMemo(() => flattenSteps(workflow), [workflow]);
  const stations = useMemo(() => usedStations(workflow), [workflow]);
  const [pos, setPos] = useState({ key: '', idx: 0 });
  const [playing, setPlaying] = useState(defaultPresentation);
  const [presentation, setPresentation] = useState(defaultPresentation);
  const progressId = useId();

  // Keep the learner on the same step when the workflow changes under them (live edits).
  const found = flat.findIndex((f) => f.key === pos.key);
  const index = flat.length === 0 ? 0 : found >= 0 ? found : Math.min(pos.idx, flat.length - 1);
  const current = flat[index];

  const goTo = useCallback(
    (i: number) => {
      const target = flat[Math.max(0, Math.min(flat.length - 1, i))];
      if (target) setPos({ key: target.key, idx: target.index });
    },
    [flat],
  );

  const onStepChangeRef = useRef(onStepChange);
  const onCompleteRef = useRef(onComplete);
  onStepChangeRef.current = onStepChange;
  onCompleteRef.current = onComplete;

  const currentKey = current?.key;
  useEffect(() => {
    if (!current) return;
    onStepChangeRef.current?.({ index: current.index, total: flat.length, moduleId: current.moduleId, stepId: current.step.id });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey]);

  const atEnd = index >= flat.length - 1;
  const next = useCallback(() => {
    if (atEnd) {
      setPlaying(false);
      onCompleteRef.current?.();
    } else goTo(index + 1);
  }, [atEnd, goTo, index]);

  useEffect(() => {
    if (!playing || flat.length === 0) return;
    const t = setTimeout(next, stepDurationMs);
    return () => clearTimeout(t);
  }, [playing, next, stepDurationMs, flat.length, currentKey]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); }
    else if (e.key === ' ' && target === e.currentTarget) { e.preventDefault(); setPlaying((p) => !p); }
  };

  if (!current) {
    return <div className={styles.root}><p>No steps to play. Check the warnings and errors.</p></div>;
  }

  const unverified = !current.moduleVerified || !current.step.verified;
  return (
    <div
      className={`${styles.root} ${presentation ? styles.presentation : ''}`}
      tabIndex={0}
      role="group"
      aria-label="Lesson player. Left and right arrows change step, space plays or pauses."
      onKeyDown={onKeyDown}
    >
      <div className={styles.header}>
        <span className={styles.module}>{current.moduleTitle}</span>
        {unverified ? <span className={styles.badge}>Placeholder, unverified</span> : null}
      </div>

      <SceneView stations={stations} scene={current.step.scene} view={view} />

      <div className={styles.body} aria-live="polite">
        <h3 className={styles.title}>{current.step.title}</h3>
        <div className={styles.text}><Markdown>{current.step.markdown}</Markdown></div>
        <p className={styles.originNote}>
          {current.step.origin.layer === 'baseline' ? 'Baseline step' : `Changed: ${current.step.origin.why || current.step.origin.ruleOrFile}`}
        </p>
      </div>

      {current.step.quiz ? <Quiz quiz={current.step.quiz} reveal={presentation} resetKey={current.key} /> : null}

      <div className={styles.progress}>
        <label htmlFor={progressId}>Step {index + 1} of {flat.length}</label>
        <progress id={progressId} value={index + 1} max={flat.length} />
      </div>

      <div className={styles.controls}>
        <button type="button" onClick={() => goTo(index - 1)} disabled={index === 0}>Previous</button>
        <button type="button" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>{playing ? 'Pause' : 'Play'}</button>
        <button type="button" onClick={next}>{atEnd ? 'Finish' : 'Next'}</button>
        <button
          type="button"
          aria-pressed={presentation}
          onClick={() => {
            const on = !presentation;
            setPresentation(on);
            setPlaying(on);
          }}
        >
          Presentation mode
        </button>
        <button type="button" onClick={() => setView((v) => (v === '3d' ? '2d' : '3d'))}>
          {view === '3d' ? 'Show 2D view' : 'Show 3D view'}
        </button>
      </div>
    </div>
  );
}
