#!/usr/bin/env bash
# Review round 2, E4: validate the evaluation's "before" emulation against the ACTUAL pre-1.7.0
# analytics code. Runs buildAnalytics of the production revision 49d6ddf (score-1.6.0) on the
# exact inputs of the P0-4 evaluation and pins its projected outputs in
# tests/fixtures/p0-4-pre-1.7.0-analytics.json, which tests/evaluation/p0-4-evaluation-r1.test.ts
# compares with the emulation. Read-only on the repository except for that fixture.
#
# Usage: bash scripts/provenance/pre-1.7.0-analytics.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
REV=49d6ddf
WORK="$(mktemp -d)"
trap 'git -C "$ROOT" worktree remove --force "$WORK/wt" >/dev/null 2>&1 || true; rm -rf "$WORK"' EXIT

# 1. The evaluation inputs, from the current tree (synthetic data only).
P0_4_DUMP_INPUTS="$WORK/inputs.json" npx --prefix "$ROOT" jest --rootDir "$ROOT" tests/evaluation/p0-4-evaluation-r1.test.ts >/dev/null

# 2. The historical analytics on those inputs.
git -C "$ROOT" worktree add -q --detach "$WORK/wt" "$REV"
ln -s "$ROOT/node_modules" "$WORK/wt/node_modules"
mkdir -p "$WORK/wt/tests/p04"
cp "$ROOT/scripts/provenance/analyticsProjection.ts" "$ROOT/scripts/provenance/pre-1.7.0-analytics.worktree.test.ts" "$WORK/wt/tests/p04/"
(cd "$WORK/wt" && P04_INPUTS="$WORK/inputs.json" P04_OUTPUT="$WORK/out.json" npx jest tests/p04 >/dev/null)

node -e '
const out = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
require("fs").writeFileSync(process.argv[2], JSON.stringify({ generatedBy: "scripts/provenance/pre-1.7.0-analytics.sh", revision: process.argv[3], datasets: out }, null, 1) + "\n");
' "$WORK/out.json" "$ROOT/tests/fixtures/p0-4-pre-1.7.0-analytics.json" "$REV"
echo "wrote tests/fixtures/p0-4-pre-1.7.0-analytics.json from $REV"
