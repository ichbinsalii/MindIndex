/// <reference types="node" />
/**
 * Review round 2: the pre-registered P0-4 protocol (docs/PHASE5_P0-4_PROVENANCE.md sections 1–4,
 * revision 1, commit 56bbd1d) is frozen; later material is only appended as section 5. The pinned
 * hash is SHA-256 of `git show 56bbd1d:docs/PHASE5_P0-4_PROVENANCE.md`, which must equal every
 * byte of the current file before its section 5 heading.
 */
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';

const FROZEN_SHA256 = 'f9f1c79d3b3677b764905fbb072e5d8021f70ea49be37555a947a55f9672948b';

it('sections 1–4 of the P0-4 protocol are byte-identical to revision 1 (56bbd1d)', () => {
  const text = fs.readFileSync(path.join(__dirname, '..', '..', 'docs', 'PHASE5_P0-4_PROVENANCE.md'), 'utf8');
  const cut = text.indexOf('\n## 5.');
  expect(cut).toBeGreaterThan(0);
  expect(createHash('sha256').update(text.slice(0, cut)).digest('hex')).toBe(FROZEN_SHA256);
});
