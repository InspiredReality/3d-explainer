import type { NodeId, Workflow } from './core';
import { NODE_IDS } from './core';

export const STATION_LABELS: Record<NodeId, string> = {
  scanner: 'Scanners',
  intake: 'Intake',
  prioritize: 'Prioritize',
  sla: 'Deadlines',
  ticket: 'Tickets',
  approval: 'Approval gate',
};

export interface FlatStep {
  key: string;
  index: number;
  moduleId: string;
  moduleTitle: string;
  moduleVerified: boolean;
  step: Workflow['modules'][number]['steps'][number];
}

export function flattenSteps(workflow: Workflow): FlatStep[] {
  const out: FlatStep[] = [];
  for (const m of workflow.modules) {
    for (const step of m.steps) {
      out.push({ key: `${m.id}/${step.id}`, index: out.length, moduleId: m.id, moduleTitle: m.title, moduleVerified: m.verified, step });
    }
  }
  return out;
}

/** Stations the resolved workflow actually uses, in pipeline order. */
export function usedStations(workflow: Workflow): NodeId[] {
  const used = new Set<NodeId>();
  for (const m of workflow.modules) for (const s of m.steps) if (s.scene) used.add(s.scene.node);
  return NODE_IDS.filter((n) => used.has(n));
}
