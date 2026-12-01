import { escapeHtml } from '@shared/utils/escapeHtml';
import { describe, expect, it } from 'vitest';

describe('escapeHtml', () => {
  it.each([
    ['&', '&amp;'],
    ['<', '&lt;'],
    ['>', '&gt;'],
    ['"', '&quot;'],
    ["'", '&#39;'],
  ])('escapes %s as %s', (char, entity) => {
    expect(escapeHtml(`a${char}b`)).toBe(`a${entity}b`);
  });

  it('escapes ampersands first so entities are never double-decoded', () => {
    expect(escapeHtml('&lt;')).toBe('&amp;lt;');
  });

  it('neutralises an attribute-breaking script payload', () => {
    const out = escapeHtml("\"><script>alert('x')</script>");
    expect(out).toBe('&quot;&gt;&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt;');
  });

  it('leaves safe text alone', () => {
    expect(escapeHtml('Hola, ¿qué tal? 42')).toBe('Hola, ¿qué tal? 42');
  });
});
