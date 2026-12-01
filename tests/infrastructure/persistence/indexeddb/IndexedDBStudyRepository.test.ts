import { IndexedDBStudyRepository } from '@infrastructure/persistence/indexeddb/IndexedDBStudyRepository';
import { AppError } from '@shared/errors/AppError';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { aCard, aStudy } from '../../../helpers/studyFixtures';

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface FakeRequest {
  error: unknown;
  onerror: (() => void) | null;
}

function fakeRequest(): FakeRequest {
  return { error: null, onerror: null };
}

describe('IndexedDBStudyRepository', () => {
  it('returns null for an unknown id and an empty list for an empty database', async () => {
    const repo = new IndexedDBStudyRepository();
    expect(await repo.findById('ghost')).toBeNull();
    expect(await repo.findAll()).toEqual([]);
  });

  it('saves and reads back a study with all its fields', async () => {
    const repo = new IndexedDBStudyRepository();
    const study = aStudy([aCard({ front: 'a' }), aCard({ front: 'b' })]);
    await repo.save(study);
    expect(await repo.findById(study.id)).toEqual(study);
  });

  it('overwrites a study saved under the same id', async () => {
    const repo = new IndexedDBStudyRepository();
    const study = aStudy();
    await repo.save(study);
    await repo.save({ ...study, name: 'renamed' });
    expect((await repo.findAll()).map((s) => s.name)).toEqual(['renamed']);
  });

  it('lists every study and deletes only the requested one', async () => {
    const repo = new IndexedDBStudyRepository();
    const first = aStudy();
    const second = aStudy();
    await repo.save(first);
    await repo.save(second);
    expect((await repo.findAll()).map((s) => s.id).sort()).toEqual([first.id, second.id].sort());

    await repo.delete(first.id);

    expect(await repo.findById(first.id)).toBeNull();
    expect((await repo.findAll()).map((s) => s.id)).toEqual([second.id]);
  });

  it('shares data across instances and creates the studies store keyed by id', async () => {
    const study = aStudy();
    await new IndexedDBStudyRepository().save(study);
    expect(await new IndexedDBStudyRepository().findById(study.id)).toEqual(study);

    const db = await new Promise<IDBDatabase>((resolve) => {
      const request = indexedDB.open('kartaak', 1);
      request.onsuccess = () => resolve(request.result);
    });
    const store = db.transaction('studies', 'readonly').objectStore('studies');
    expect(store.keyPath).toBe('id');
    db.close();
  });

  it('opens the database only once per repository', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const repo = new IndexedDBStudyRepository();
    await repo.save(aStudy());
    await repo.findAll();
    expect(open).toHaveBeenCalledTimes(1);
  });

  it('wraps an open failure in an AppError with the cause', async () => {
    const request = fakeRequest();
    vi.spyOn(indexedDB, 'open').mockReturnValue(request as unknown as IDBOpenDBRequest);
    const pending = new IndexedDBStudyRepository().findAll();
    const failure = new Error('denied');
    request.error = failure;
    request.onerror?.();

    const error = await pending.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ message: 'Failed to open IndexedDB', cause: failure });
  });

  it('wraps a failed request in an AppError with the cause', async () => {
    const repo = new IndexedDBStudyRepository();
    await repo.save(aStudy());
    const request = fakeRequest();
    const fakeStore = { getAll: () => request } as unknown as IDBObjectStore;
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockReturnValue({
      objectStore: () => fakeStore,
    } as unknown as IDBTransaction);

    const pending = repo.findAll();
    await Promise.resolve();
    await Promise.resolve();
    const failure = new Error('aborted');
    request.error = failure;
    request.onerror?.();

    const error = await pending.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ message: 'IndexedDB transaction failed', cause: failure });
  });
});
