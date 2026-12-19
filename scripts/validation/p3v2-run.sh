#!/usr/bin/env bash
# Protocol v2 runner launcher (docs/STATISTICAL_ENGINE_PHASE3_1.md §12).
#
#   scripts/validation/p3v2-run.sh <smoke|pilot|targets> [shards=4]
#
# Starts the stage, or resumes it with the same code, seeds and shard count. Shards run detached
# (setsid nohup), independent of the interactive session, and append one checkpoint line per job to
# validation-runs/p3v2/<stage>/. The code commit is pinned in run.json on the first start; a resume
# is refused if src/, tests/, scripts/ or the package/config files differ from that commit.
set -euo pipefail
stage=${1:?stage: smoke, pilot or targets}
case "$stage" in smoke|pilot|targets) ;; *) echo "unknown stage $stage" >&2; exit 2 ;; esac
root=$(git rev-parse --show-toplevel)
cd "$root"
out="validation-runs/p3v2/$stage"
mkdir -p "$out"
code_paths=(src tests scripts package.json package-lock.json tsconfig.json jest.config.js babel.config.js)
existing=()
for p in "${code_paths[@]}"; do [ -e "$p" ] && existing+=("$p"); done
if [ -n "$(git status --porcelain -- "${existing[@]}")" ]; then
  echo "uncommitted changes in code paths; commit them before running" >&2
  exit 1
fi
if [ -f "$out/run.json" ]; then
  commit=$(sed -n 's/.*"commit": *"\([0-9a-f]\{40\}\)".*/\1/p' "$out/run.json")
  shards=$(sed -n 's/.*"shards": *\([0-9]*\).*/\1/p' "$out/run.json")
  if [ -n "${2:-}" ] && [ "$2" != "$shards" ]; then echo "run.json pins $shards shards" >&2; exit 1; fi
  if ! git diff --quiet "$commit" HEAD -- "${existing[@]}"; then
    echo "code changed since $commit; refusing to resume with different code" >&2
    exit 1
  fi
  echo "resuming $stage at code $commit with $shards shards"
else
  shards=${2:-4}
  commit=$(git rev-parse HEAD)
  printf '{"stage": "%s", "commit": "%s", "shards": %s, "started": "%s"}\n' "$stage" "$commit" "$shards" "$(date -u +%FT%TZ)" > "$out/run.json"
  echo "starting $stage at code $commit with $shards shards"
fi
for ((k = 0; k < shards; k++)); do
  pidfile="$out/shard$k.pid"
  if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    echo "shard $k already running (pid $(cat "$pidfile"))"
    continue
  fi
  P3V2_STAGE="$stage" P3V2_SHARD="$k/$shards" P3V2_OUT="$root/$out" P3V2_COMMIT="$commit" \
    setsid nohup npx jest tests/unit/scoring/multivariable-v2-validation.test.ts --runInBand \
    -t 'protocol v2 simulation shard' >> "$out/shard$k.log" 2>&1 < /dev/null &
  echo $! > "$pidfile"
  echo "shard $k started (pid $!)"
done
