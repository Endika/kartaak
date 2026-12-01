import { createWorkflow, workflowDisplayName } from '@domain/study/value-objects/StudyWorkflow';
import { ValidationError } from '@shared/errors/AppError';
import { describe, expect, it } from 'vitest';

const base = {
  theme: 'History',
  topics: [] as string[],
  instructions: '',
  quantity: 10,
  includeImages: false,
  aiModel: 'gemini' as const,
};

describe('createWorkflow', () => {
  it('rejects themes shorter than the minimum after trimming', () => {
    expect(() => createWorkflow({ ...base, theme: ' a ' })).toThrow(ValidationError);
  });

  it('rejects quantities below the minimum', () => {
    expect(() => createWorkflow({ ...base, quantity: 1 })).toThrow(ValidationError);
  });

  it('rejects quantities above the maximum', () => {
    expect(() => createWorkflow({ ...base, quantity: 1001 })).toThrow(ValidationError);
  });

  it('rejects non-finite quantities', () => {
    expect(() => createWorkflow({ ...base, quantity: Number.NaN })).toThrow(ValidationError);
  });

  it('trims theme and topics, drops empty topics, floors quantity', () => {
    const w = createWorkflow({
      ...base,
      theme: '  Geography  ',
      topics: [' Europe ', '', '  ', 'Asia'],
      quantity: 25.7,
    });
    expect(w.theme).toBe('Geography');
    expect(w.topics).toEqual(['Europe', 'Asia']);
    expect(w.quantity).toBe(25);
  });
});

describe('createWorkflow boundaries', () => {
  it.each([
    ['theme of the minimum length', { theme: ' ab ' }],
    ['the minimum quantity', { quantity: 4 }],
    ['the maximum quantity', { quantity: 1000 }],
  ])('accepts %s', (_label, override) => {
    expect(() => createWorkflow({ ...base, ...override })).not.toThrow();
  });

  it.each([
    ['one-character theme', { theme: ' a ' }],
    ['quantity below the minimum', { quantity: 3 }],
    ['quantity above the maximum', { quantity: 1001 }],
  ])('rejects %s', (_label, override) => {
    expect(() => createWorkflow({ ...base, ...override })).toThrow(ValidationError);
  });

  it('trims the instructions', () => {
    expect(createWorkflow({ ...base, instructions: '  be brief \n' }).instructions).toBe(
      'be brief',
    );
  });
});

describe('workflowDisplayName', () => {
  it.each([
    [[], 'History'],
    [['Rome'], 'History — Rome'],
    [['Rome', 'Greece', 'Egypt', 'China'], 'History — Rome, Greece, Egypt'],
  ])('topics %j give %j', (topics, expected) => {
    expect(workflowDisplayName(createWorkflow({ ...base, topics }))).toBe(expected);
  });
});
