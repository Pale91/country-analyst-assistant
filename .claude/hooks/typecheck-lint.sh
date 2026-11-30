#!/usr/bin/env bash
# Stop hook: run TypeScript and ESLint before Claude finishes.
# Exit 2 sends the errors back to Claude so it keeps working to fix them.
cd "$CLAUDE_PROJECT_DIR" || exit 0

input=$(cat)
# Avoid endless loops: if we already blocked once this turn, let it stop.
if echo "$input" | grep -q '"stop_hook_active": *true'; then
  exit 0
fi

out=""
if ! tsc_out=$(npx --no-install tsc --noEmit 2>&1); then
  out+=$'TypeScript errors:\n'"$tsc_out"$'\n\n'
fi
if ! lint_out=$(npx --no-install eslint . 2>&1); then
  out+=$'ESLint errors:\n'"$lint_out"$'\n'
fi

if [ -n "$out" ]; then
  echo "$out" | head -c 20000 >&2
  exit 2
fi
exit 0
