import { type Draft, readDraft, workflowFromDraft } from '@presentation/pages/add-more-cards/draft';
import { describe, expect, it } from 'vitest';

const current: Draft = {
  topicsRaw: 'old',
  instructions: 'old text',
  quantity: 8,
  aiModel: 'gemini',
};

function rootWith(html: string): HTMLElement {
  const root = document.createElement('div');
  root.innerHTML = html;
  return root;
}

describe('readDraft', () => {
  it('reads every field from the form', () => {
    const root = rootWith(`
      <input id="topics" value="a, b" />
      <textarea id="instructions">be brief</textarea>
      <input id="quantity" value="12" />
      <input id="ai-model" value="openai" />`);
    expect(readDraft(root, current)).toEqual({
      topicsRaw: 'a, b',
      instructions: 'be brief',
      quantity: 12,
      aiModel: 'openai',
    });
  });

  it('keeps the current draft for fields missing from the form', () => {
    expect(readDraft(rootWith(''), current)).toEqual(current);
  });

  it('keeps empty text values instead of falling back', () => {
    const root = rootWith('<input id="topics" value="" /><textarea id="instructions"></textarea>');
    expect(readDraft(root, current)).toMatchObject({ topicsRaw: '', instructions: '' });
  });

  it.each(['', '0', 'abc'])('keeps the current quantity when the field holds %j', (value) => {
    const root = rootWith(`<input id="quantity" value="${value}" />`);
    expect(readDraft(root, current).quantity).toBe(8);
  });
});

describe('workflowFromDraft', () => {
  it('builds a workflow from the theme, the draft and the image flag', () => {
    const workflow = workflowFromDraft(
      'Geography',
      {
        topicsRaw: ' Europe ,, Asia ',
        instructions: ' be brief ',
        quantity: 6,
        aiModel: 'anthropic',
      },
      true,
    );
    expect(workflow).toEqual({
      theme: 'Geography',
      topics: ['Europe', 'Asia'],
      instructions: 'be brief',
      quantity: 6,
      includeImages: true,
      aiModel: 'anthropic',
    });
  });

  it('gives no topics for an empty field', () => {
    expect(workflowFromDraft('Geography', { ...current, topicsRaw: '' }, false).topics).toEqual([]);
  });
});
