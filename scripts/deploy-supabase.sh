#!/usr/bin/env bash
# Zet database + Edge Functions + secrets live in je Supabase-project.
# Gebruik:  npm run deploy:supabase -- <project-ref>
# (project-ref = het stukje in je Supabase-URL: https://<project-ref>.supabase.co)
set -euo pipefail
REF="${1:-}"
if [ -z "$REF" ]; then
  echo "Gebruik: npm run deploy:supabase -- <project-ref>"; exit 1
fi
if [ ! -f supabase/.env ]; then
  echo "supabase/.env ontbreekt. Kopieer supabase/.env.example naar supabase/.env en vul hem in."; exit 1
fi

npx supabase login
npx supabase link --project-ref "$REF"
echo "→ Database-tabellen aanmaken"
npx supabase db push
echo "→ Secrets uploaden"
npx supabase secrets set --env-file supabase/.env
echo "→ Functions deployen"
for fn in rpc portfolio activity nfts market jupiter profile helius-webhook waitlist; do
  npx supabase functions deploy "$fn" --no-verify-jwt
done
echo "✓ Klaar. Webhook-URL voor Helius: https://$REF.supabase.co/functions/v1/helius-webhook"
