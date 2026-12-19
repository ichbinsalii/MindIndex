import { serializeWrite } from '@/services/database/writeQueue';

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

it('runs queued tasks one at a time, in call order', async () => {
  const events: string[] = [];
  const task = (name: string, steps: number) => async () => {
    events.push(`${name}:start`);
    for (let i = 0; i < steps; i++) await tick();
    events.push(`${name}:end`);
    return name;
  };
  const results = await Promise.all([serializeWrite(task('a', 3)), serializeWrite(task('b', 1)), serializeWrite(task('c', 2))]);
  expect(results).toEqual(['a', 'b', 'c']);
  expect(events).toEqual(['a:start', 'a:end', 'b:start', 'b:end', 'c:start', 'c:end']);
});

it('keeps going after a failed task and passes its error to that caller only', async () => {
  const failed = serializeWrite(async () => {
    await tick();
    throw new Error('boom');
  });
  const next = serializeWrite(async () => 'ok');
  await expect(failed).rejects.toThrow('boom');
  await expect(next).resolves.toBe('ok');
});

it('does not start a task before the previous one has settled', async () => {
  let running = 0;
  let maxRunning = 0;
  await Promise.allSettled(
    Array.from({ length: 20 }, (_, i) =>
      serializeWrite(async () => {
        running += 1;
        maxRunning = Math.max(maxRunning, running);
        await tick();
        running -= 1;
        if (i % 3 === 0) throw new Error('fail');
      }),
    ),
  );
  expect(maxRunning).toBe(1);
});
