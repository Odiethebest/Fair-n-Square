#!/bin/sh
# Re-runs RED and GREEN commits' unit tests in a temporary worktree.
# Usage: run.sh <repo> <worktree-dir> <red> <green> [<red> <green> ...]
set -u
REPO="$1"; WT="$2"; shift 2
git -C "$REPO" worktree add -q --detach "$WT" origin/main || exit 1
powershell -NoProfile -Command "New-Item -ItemType Junction -Path '$(cygpath -w "$WT/node_modules")' -Target '$(cygpath -w "$REPO/node_modules")' | Out-Null" || exit 1
[ -f "$WT/node_modules/vitest/package.json" ] || { echo "junction missing"; exit 1; }

while [ $# -ge 2 ]; do
  RED="$1"; GREEN="$2"; shift 2
  FILES=$(git -C "$REPO" show --name-only --format= "$RED" | grep '\.test\.ts$' | grep '^src/')
  echo "=== $(git -C "$REPO" log -1 --format='%h %s' "$RED" | cut -c1-80)"
  echo "    tests: $FILES"
  for SHA in "$RED" "$GREEN"; do
    git -C "$WT" checkout -q "$SHA"
    OUT=$(cd "$WT" && npx vitest run $FILES 2>&1)
    SUMMARY=$(printf '%s\n' "$OUT" | sed 's/\x1b\[[0-9;]*m//g' | grep -E '^ +Tests ' | head -1)
    ASSERT=$(printf '%s\n' "$OUT" | grep -c 'AssertionError')
    OTHER=$(printf '%s\n' "$OUT" | grep -cE 'SyntaxError|Cannot find module|TypeError:|ReferenceError')
    echo "    $(git -C "$REPO" log -1 --format='%h' "$SHA"):$SUMMARY | AssertionError lines: $ASSERT | syntax/import/type errors: $OTHER"
    [ -z "$SUMMARY" ] && printf '%s\n' "$OUT" | tail -5 | sed 's/^/      | /'
  done
done

# Remove the junction itself (never its target) before removing the worktree.
powershell -NoProfile -Command "(Get-Item '$(cygpath -w "$WT/node_modules")').Delete()"
git -C "$REPO" worktree remove --force "$WT"
git -C "$REPO" worktree prune
