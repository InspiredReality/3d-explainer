import { Component, Suspense, lazy, useMemo, type ReactNode } from 'react';
import type { NodeId, Scene } from '../core';
import { StepDiagram } from './StepDiagram';
import { hasWebGL, prefersReducedMotion } from './webgl';

// The 3D scene (three.js) is a separate chunk, loaded only when needed.
const PipelineScene = lazy(() => import('../scene/PipelineScene'));

export interface SceneViewProps {
  stations: NodeId[];
  scene?: Scene;
  view: '2d' | '3d';
}

class SceneBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.warn('3D scene failed, showing the 2D diagram instead.', error);
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function SceneView({ stations, scene, view }: SceneViewProps) {
  const webgl = useMemo(() => hasWebGL(), []);
  const reducedMotion = prefersReducedMotion();
  if (view === '2d') return <StepDiagram stations={stations} scene={scene} />;
  if (!webgl) {
    return <StepDiagram stations={stations} scene={scene} notice="3D view is unavailable here (no WebGL). Showing the 2D diagram." />;
  }
  const fallback = <StepDiagram stations={stations} scene={scene} notice="The 3D view could not start. Showing the 2D diagram." />;
  return (
    <SceneBoundary fallback={fallback}>
      <Suspense fallback={<StepDiagram stations={stations} scene={scene} notice="Loading 3D view…" />}>
        <PipelineScene stations={stations} scene={scene} reducedMotion={reducedMotion} />
      </Suspense>
    </SceneBoundary>
  );
}
