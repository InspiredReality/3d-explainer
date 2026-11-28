// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { mergeContent, resolve, type BaselineContent, type Workflow } from '../core';
import { createNodeRepository } from '../repository/node';
import { LessonPlayer } from './LessonPlayer';
import { Questionnaire } from './Questionnaire';
import { WarningList } from './WarningList';
import { WorkflowDiff } from './WorkflowDiff';

afterEach(cleanup);

let baseline: BaselineContent;
let wf: Workflow;
beforeAll(async () => {
  baseline = await createNodeRepository(join(dirname(fileURLToPath(import.meta.url)), '../../../../content')).getBaseline();
  wf = resolve(mergeContent(baseline), {});
});

describe('LessonPlayer', () => {
  it('steps with the buttons and reports changes', async () => {
    const onStepChange = vi.fn();
    render(<LessonPlayer workflow={wf} onStepChange={onStepChange} />);
    expect(screen.getByText('Step 1 of 9')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous' })).toHaveProperty('disabled', true);
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Step 2 of 9')).toBeTruthy();
    expect(onStepChange).toHaveBeenLastCalledWith(expect.objectContaining({ index: 1, stepId: 'ingest-results' }));
  });

  it('supports arrow keys and calls onComplete on the last step', () => {
    const onComplete = vi.fn();
    render(<LessonPlayer workflow={wf} onComplete={onComplete} />);
    const player = screen.getByRole('group');
    for (let i = 0; i < 8; i++) fireEvent.keyDown(player, { key: 'ArrowRight' });
    expect(screen.getByText('Step 9 of 9')).toBeTruthy();
    expect(onComplete).not.toHaveBeenCalled();
    fireEvent.keyDown(player, { key: 'ArrowRight' });
    expect(onComplete).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(player, { key: 'ArrowLeft' });
    expect(screen.getByText('Step 8 of 9')).toBeTruthy();
  });

  it('shows the unverified badge and a quiz with feedback', async () => {
    render(<LessonPlayer workflow={wf} />);
    expect(screen.getByText('Placeholder, unverified')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    await userEvent.click(screen.getByLabelText('never'));
    expect(screen.getByRole('status').textContent).toMatch(/Not quite/);
    await userEvent.click(screen.getByLabelText('daily'));
    expect(screen.getByRole('status').textContent).toBe('Correct.');
  });

  it('only shows the approval station when the workflow uses it', () => {
    const { unmount } = render(<LessonPlayer workflow={wf} />);
    expect(screen.queryByText('Approval gate')).toBeNull();
    unmount();
    const withApproval = resolve(mergeContent(baseline), { requiresChangeApproval: true }, []);
    render(<LessonPlayer workflow={withApproval} />);
    expect(screen.getByText('Approval gate')).toBeTruthy();
  });

  it('autoplays in presentation mode', () => {
    vi.useFakeTimers();
    try {
      render(<LessonPlayer workflow={wf} defaultPresentation stepDurationMs={1000} />);
      expect(screen.getByText('Step 1 of 9')).toBeTruthy();
      act(() => { vi.advanceTimersByTime(1000); });
      expect(screen.getByText('Step 2 of 9')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Questionnaire', () => {
  it('reports changes for each question type', async () => {
    const onChange = vi.fn();
    render(<Questionnaire definition={baseline.questionnaire} value={{}} onChange={onChange} />);
    await userEvent.click(screen.getAllByRole('checkbox')[0]!);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ pciScope: true }));
    await userEvent.click(screen.getByLabelText('Servicenow'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ ticketingTool: 'servicenow' }));
    await userEvent.click(screen.getByLabelText('Code'));
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ scannerTypes: ['infrastructure', 'code'] }));
  });
});

describe('WarningList and WorkflowDiff', () => {
  it('renders issues with codes and paths', () => {
    render(
      <WarningList
        warnings={[{ code: 'stale-change', module: 'prioritization', message: 'old', path: 'customers/x/p.md' }]}
        errors={[{ code: 'invalid-json', module: null, message: 'bad', path: 'baseline/rules.json' }]}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain('baseline/rules.json');
    expect(screen.getByText('stale-change')).toBeTruthy();
  });

  it('says identical when there are no changes, and lists reasons otherwise', () => {
    const { unmount } = render(<WorkflowDiff workflow={wf} />);
    expect(screen.getByText('Identical to the baseline.')).toBeTruthy();
    unmount();
    render(<WorkflowDiff workflow={resolve(mergeContent(baseline), { pciScope: true })} />);
    expect(screen.getByText(/Assets are in PCI scope/)).toBeTruthy();
  });
});
