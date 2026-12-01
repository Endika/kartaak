import { LocalStorageApiKeyStorage } from '@infrastructure/storage/ApiKeyStorage';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

function storedEntries(): [string, string][] {
  return Object.keys(localStorage).map((k) => [k, localStorage.getItem(k) as string]);
}

describe('LocalStorageApiKeyStorage', () => {
  it('keeps a 53-character AQ. Gemini key exactly as typed', () => {
    const key = `AQ.${'Ab1-_x'.repeat(8)}zz`;
    const storage = new LocalStorageApiKeyStorage();
    storage.set('gemini', `  ${key}\n`);
    expect(storage.get('gemini')).toBe(key);
  });

  it('stores the key only under its own per-provider entry', () => {
    const storage = new LocalStorageApiKeyStorage();
    storage.set('openai', 'sk-secret');
    expect(storedEntries()).toEqual([['kartaak.api-key.openai', 'sk-secret']]);
  });

  it('reads only from its own per-provider entry', () => {
    localStorage.setItem('kartaak.api-key.anthropic', 'sk-ant');
    const storage = new LocalStorageApiKeyStorage();
    expect(storage.get('anthropic')).toBe('sk-ant');
    expect(storage.get('openai')).toBeNull();
  });

  it.each(['', '   \n'])('setting a blank key (%j) removes the stored one', (blank) => {
    const storage = new LocalStorageApiKeyStorage();
    storage.set('gemini', 'old');
    storage.set('gemini', blank);
    expect(storage.get('gemini')).toBeNull();
    expect(storedEntries()).toEqual([]);
  });

  it('clear removes only that provider', () => {
    const storage = new LocalStorageApiKeyStorage();
    storage.set('gemini', 'g');
    storage.set('openai', 'o');
    storage.clear('gemini');
    expect(storedEntries()).toEqual([['kartaak.api-key.openai', 'o']]);
  });

  it('never logs the key', () => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const storage = new LocalStorageApiKeyStorage();
    storage.set('gemini', 'sk-secret');
    storage.get('gemini');
    storage.clear('gemini');
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });
});
