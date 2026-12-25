// GitHub does not run a workflow file it cannot read, and then no check appears on the pull request.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { load } from 'js-yaml';

const root = new URL('../../.github/', import.meta.url);

for (const name of readdirSync(new URL('workflows/', root))) {
  test(`${name} is valid YAML and every step does something`, () => {
    const workflow = load(readFileSync(new URL(`workflows/${name}`, root), 'utf8'));
    const jobs = Object.entries(workflow.jobs);
    assert.ok(jobs.length > 0);
    for (const [id, job] of jobs) {
      assert.ok(job['runs-on'], `${id} has no runner`);
      for (const step of job.steps) assert.equal(typeof (step.run ?? step.uses), 'string', `${id}: ${JSON.stringify(step)}`);
    }
  });
}

test('dependabot.yml is valid YAML', () => {
  assert.equal(load(readFileSync(new URL('dependabot.yml', root), 'utf8')).version, 2);
});
