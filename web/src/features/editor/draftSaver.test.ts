import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/shared/api/client';
import { createDraftSaver, readBackup } from './draftSaver';

const V1 = '2026-12-29T01:02:03.123456Z';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A server whose answers the test releases by hand. */
function setup() {
  const calls: {
    content: string;
    updatedAt: string;
    answer: (updatedAt: string) => void;
    fail: (e: unknown) => void;
  }[] = [];

  const saver = createDraftSaver<string>({
    id: 'a',
    updatedAt: V1,
    save: (content, updatedAt) =>
      new Promise((resolve, reject) =>
        calls.push({ content, updatedAt, answer: (v) => resolve(v), fail: reject }),
      ),
  });

  const tick = () => vi.advanceTimersByTimeAsync(0);

  return { calls, saver, tick };
}

describe('draft saver', () => {
  it('waits a second after the last change and sends the version string untouched', async () => {
    const { calls, saver } = setup();

    saver.change('m');
    await vi.advanceTimersByTimeAsync(900);
    saver.change('mưa');
    await vi.advanceTimersByTimeAsync(900);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(100);
    expect(calls).toMatchObject([{ content: 'mưa', updatedAt: V1 }]);
  });

  it('sends one request at a time, each with the version the previous one returned', async () => {
    const { calls, saver, tick } = setup();

    saver.change('1');
    void saver.flush();
    await tick();
    saver.change('2');
    void saver.flush();
    await tick();
    expect(calls).toHaveLength(1);
    calls[0].answer('V2');
    await tick();
    expect(calls[1]).toMatchObject({ content: '2', updatedAt: 'V2' });
    expect(saver.state()).toBe('saving');
    calls[1].answer('V3');
    await tick();
    expect(saver.state()).toBe('saved');
  });

  it('stops at a conflict and keeps the text on this device', async () => {
    const { calls, saver, tick } = setup();

    saver.change('của tôi');
    void saver.flush().catch(() => {});
    await tick();
    calls[0].fail(new ApiError(409, 'draft_conflict'));
    await tick();
    expect(saver.state()).toBe('conflict');
    saver.change('của tôi, viết thêm');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(1);
    expect(readBackup('a')).toMatchObject({ content: 'của tôi, viết thêm', updatedAt: V1 });
  });

  it('can replace the other version once the writer decides so', async () => {
    const { calls, saver, tick } = setup();

    saver.change('của tôi');
    void saver.flush().catch(() => {});
    await tick();
    calls[0].fail(new ApiError(409, 'draft_conflict'));
    await tick();
    void saver.overwrite('V9');
    await tick();
    expect(calls[1]).toMatchObject({ content: 'của tôi', updatedAt: 'V9' });
  });

  it('tries again by itself after losing the network, and drops the backup once saved', async () => {
    const { calls, saver, tick } = setup();

    saver.change('x');
    void saver.flush().catch(() => {});
    await tick();
    calls[0].fail(new TypeError('Failed to fetch'));
    await tick();
    expect(saver.state()).toBe('failed');
    expect(readBackup('a')).toMatchObject({ content: 'x' });
    await vi.advanceTimersByTimeAsync(15_000);
    calls[1].answer('V2');
    await tick();
    expect(saver.state()).toBe('saved');
    expect(readBackup('a')).toBeNull();
  });

  it('does not keep resending what the server refuses', async () => {
    const { calls, saver, tick } = setup();

    saver.change('x');
    void saver.flush().catch(() => {});
    await tick();
    calls[0].fail(new ApiError(400, 'invalid_body'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toHaveLength(1);
    expect(saver.state()).toBe('failed');
  });

  it('publishes only after the last words are saved, with their version', async () => {
    const { calls, saver, tick } = setup();
    const publish = vi.fn(async () => 'V3');

    saver.change('cuối');
    const done = saver.runAfterSave(publish);

    await tick();
    expect(publish).not.toHaveBeenCalled();
    calls[0].answer('V2');
    await done;
    expect(publish).toHaveBeenCalledWith('V2');
    saver.change('nữa');
    void saver.flush();
    await tick();
    expect(calls[1].updatedAt).toBe('V3');
  });

  it('does not publish when saving failed', async () => {
    const { calls, saver, tick } = setup();
    const publish = vi.fn(async () => 'V3');

    saver.change('cuối');

    const done = expect(saver.runAfterSave(publish)).rejects.toMatchObject({
      code: 'draft_conflict',
    });

    await tick();
    calls[0].fail(new ApiError(409, 'draft_conflict'));
    await done;
    expect(publish).not.toHaveBeenCalled();
  });
});
