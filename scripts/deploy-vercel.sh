#!/usr/bin/env bash
set -euo pipefail

if command -v vc >/dev/null 2>&1; then
  if whoami_output=$(vc whoami 2>&1); then
    if echo "$whoami_output" | grep -q "mikelneonedwin"; then
      echo "Deploying to Vercel production for mikelneonedwin..."
      vc build --prod
      vc deploy --prod --prebuilt
    else
      echo "Vercel user is not mikelneonedwin. Skipping deploy."
      bun run build
    fi
  else
    echo "vc whoami failed. Skipping deploy."
    bun run build
  fi
else
  echo "vc CLI not found. Skipping deploy."
  bun run build
fi
