import type { Scene } from '../core';
import type { NodeId } from '../core';
import { STATION_LABELS } from '../stations';
import styles from './StepDiagram.module.css';

export interface StepDiagramProps {
  stations: NodeId[];
  scene?: Scene;
  /** Shown above the diagram, e.g. when the 3D view could not start. */
  notice?: string;
}

/** Flat 2D version of the pipeline. Used as the default view and as the fallback for the 3D scene. */
export function StepDiagram({ stations, scene, notice }: StepDiagramProps) {
  const activeIndex = scene ? stations.indexOf(scene.node) : -1;
  return (
    <figure className={styles.root} aria-label="Pipeline diagram">
      {notice ? <p className={styles.notice}>{notice}</p> : null}
      <ol className={styles.row}>
        {stations.map((id, i) => {
          const active = i === activeIndex;
          const flowing = scene?.action === 'flow' && (i === activeIndex || i === activeIndex - 1);
          return (
            <li key={id} className={styles.cell} aria-current={active ? 'step' : undefined}>
              <div className={`${styles.station} ${active ? styles.active : ''} ${active && scene?.action === 'pulse' ? styles.pulse : ''}`}>
                {STATION_LABELS[id]}
              </div>
              {active && scene?.label ? <div className={styles.label}>{scene.label}</div> : null}
              {i < stations.length - 1 ? (
                <span className={`${styles.arrow} ${flowing ? styles.flow : ''}`} aria-hidden="true" />
              ) : null}
            </li>
          );
        })}
      </ol>
      <figcaption className={styles.caption}>Illustrative diagram, not product UI</figcaption>
    </figure>
  );
}
