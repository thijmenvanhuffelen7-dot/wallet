#!/usr/bin/env bash
# Faalt als server-secrets in app-code terechtkomen (CLAUDE.md: nooit geheime keys in de app).
set -euo pipefail
fail=0

# 1. Server-only namen mogen niet in app/ of src/ voorkomen.
if grep -rnE 'HELIUS_API_KEY|BIRDEYE_API_KEY|PRIVY_APP_SECRET|SUPABASE_SERVICE_ROLE_KEY|HELIUS_WEBHOOK_SECRET' app src index.ts 2>/dev/null; then
  echo "✗ Server-secret genoemd in app-code (hierboven)."; fail=1
fi

# 2. Geen EXPO_PUBLIC_-variabele met SECRET/PRIVATE/SERVICE_ROLE in de naam.
if grep -rnoE 'EXPO_PUBLIC_[A-Z_]*(SECRET|PRIVATE|SERVICE_ROLE|HELIUS|BIRDEYE)[A-Z_]*' app src index.ts .env.example 2>/dev/null; then
  echo "✗ Verdachte EXPO_PUBLIC_-variabele (wordt in de app gebundeld)."; fail=1
fi

# 3. Geen Helius-URL met api-key in de app.
if grep -rnE 'helius-rpc\.com/\?api-key=|api-key=[0-9a-f-]{20,}' app src 2>/dev/null; then
  echo "✗ Helius-key in app-code."; fail=1
fi

# 4. Geen echte .env-bestanden in git.
if git ls-files | grep -E '(^|/)\.env($|\.local$)'; then
  echo "✗ .env staat in git."; fail=1
fi

[ "$fail" = 0 ] && echo "✓ Geen geheimen gevonden."
exit "$fail"
