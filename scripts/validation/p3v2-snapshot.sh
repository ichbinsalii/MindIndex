#!/usr/bin/env bash
# Commits and pushes the checkpoint files of a protocol v2 stage so that a lost container can resume
# from git. Only validation-runs/p3v2/<stage>/ is staged.
#
#   scripts/validation/p3v2-snapshot.sh <stage>            # one snapshot
#   scripts/validation/p3v2-snapshot.sh <stage> --loop 45  # every 45 minutes while shards run
set -uo pipefail
stage=${1:?stage}
root=$(git rev-parse --show-toplevel)
cd "$root"
out="validation-runs/p3v2/$stage"
snapshot() {
  local done total
  done=$(cat "$out"/*.jsonl 2>/dev/null | grep -c '}$' || true)
  total=$(sed -n 's/.*"jobs":\[\(.*\)\]}$/\1/p' "$out/$stage-manifest.json" 2>/dev/null | grep -o '"id"' | wc -l)
  (
    flock -w 600 9 || exit 1
    git add -- "$out"/*.jsonl "$out"/*.json "$out"/*.txt 2>/dev/null
    if ! git diff --cached --quiet -- "$out"; then
      git commit -q -m "Phase 3.1 $stage checkpoint snapshot ($done/$total jobs)" \
        -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" \
        -m "Claude-Session: https://claude.ai/code/session_019NnDBvSP2HJqHPMGe1mz72" -- "$out"
      for i in 1 2 3 4; do git push -q origin HEAD && break; sleep $((i * 15)); done
    fi
  ) 9> /tmp/p3v2-git.lock
}
running() {
  for f in "$out"/shard*.pid; do [ -f "$f" ] && kill -0 "$(cat "$f")" 2>/dev/null && return 0; done
  return 1
}
if [ "${2:-}" = "--loop" ]; then
  minutes=${3:-45}
  while running; do sleep $((minutes * 60)); snapshot; done
  snapshot
else
  snapshot
fi
