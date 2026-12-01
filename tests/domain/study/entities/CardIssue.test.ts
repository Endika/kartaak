import { createIssue, dismissIssue, resolveIssue } from '@domain/study/entities/CardIssue';
import { describe, expect, it } from 'vitest';

describe('CardIssue', () => {
  it('createIssue trims the description and starts pending without a resolution date', () => {
    const issue = createIssue({ type: 'typo', description: '  wrong word  ' });
    expect(issue).toMatchObject({ type: 'typo', description: 'wrong word', status: 'pending' });
    expect(issue.resolvedAt).toBeUndefined();
  });

  it.each([
    ['resolveIssue', resolveIssue, 'resolved'],
    ['dismissIssue', dismissIssue, 'dismissed'],
  ] as const)('%s sets status %s and stamps resolvedAt', (_name, close, status) => {
    const open = createIssue({ type: 'other', description: 'x' });
    const closed = close(open);
    expect(closed).toMatchObject({ id: open.id, description: 'x', status });
    expect(closed.resolvedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(open.status).toBe('pending');
  });
});
