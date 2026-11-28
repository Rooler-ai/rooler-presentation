#!/usr/bin/env bash
# Copies the app's code (rooler_apps/apps/web) into this project, then lays
# overlay/ on top (the few files replaced by stand-ins: API client, auth).
# Re-run whenever the app changes:  pnpm sync
set -euo pipefail
HERE="$(cd "$(dirname "$0")/.." && pwd)"
APP="${APP_DIR:-$HERE/../rooler_apps/apps/web}"
[ -d "$APP/shared" ] || { echo "app not found at $APP"; exit 1; }

EXCLUDES=(--exclude '*.test.ts' --exclude '*.test.tsx' --exclude '__tests__' --exclude '*.stories.tsx' --exclude 'node_modules')
for dir in shared entities features widgets types; do
  rsync -a --delete "${EXCLUDES[@]}" "$APP/$dir/" "$HERE/$dir/"
done
mkdir -p "$HERE/app/providers"
rsync -a "$APP/app/providers/theme-provider.tsx" "$HERE/app/providers/"
cp "$APP/app/globals.css" "$HERE/app/globals.css"
sed -i '/@source "..\/node_modules\/streamdown/d' "$HERE/app/globals.css"
rsync -a --exclude 'mock' "$APP/public/" "$HERE/public/"

# The app's own pages for the screens the deck uses — a reference render at
# localhost:3200/acme-inc/<same path>, checked against the real app.
ROUTES=(
  "dispatch/live-board" "dispatch/calendar" "loads/[loadId]" "fuel/economy"
  "hr/candidates" "hr/candidates/[candidateUuid]" "loads/[loadId]/routing" "loads/create" "hr/boarding/onboarding/[processUuid]" "safety/claims/[claimUuid]" "fleet/issues/[issueUuid]" "hr/drivers" "hr/drivers/[driverUuid]" "hr/contracts" "hr/boarding" "hr/hiring-schedule" "hr/document-requests" "hr/feedback" "hr/leave-request"
  "safety/compliance" "safety/sms-outlook" "safety/inspection" "safety/violations" "safety/events" "safety/claims"
  "fleet/pti/inspections" "fleet/pti/inspections/[occurrenceUuid]" "fleet/map" "fuel/transactions" "assistant" "fleet/issues" "fleet/trucks" "fleet/trucks/[truckUuid]" "fleet/inventory" "fleet/work-orders" "fleet/maintenance"
  "safety/inspection/[inspectionUuid]" "safety/crashes/[crashUuid]" "safety/disputes/[disputeUuid]" "accounting/accounts-receivable"
  "accounting/accounts-receivable/reconciliations/[reconciliationUuid]" "accounting/accounts-payable" "accounting/accounts-payable/runs" "accounting/accounts-payable/runs/[runUuid]" "accounting/accounts-payable/runs/[runUuid]/settlements/[dplUuid]"
  "accounting/balances" "accounting/balances/driver/[driverUuid]" "accounting/bills" "accounting/bills/[batchUuid]" "accounting/bills/[batchUuid]/[billUuid]"
  "esign" "esign/documents"
)
for r in "${ROUTES[@]}"; do
  src="$APP/app/[org]/$r"; dst="$HERE/app/[org]/$r"
  [ -d "$src" ] || continue
  mkdir -p "$dst"
  find "$src" -maxdepth 1 -name '*.tsx' ! -name 'layout.tsx' -exec cp {} "$dst/" \;
  [ -d "$src/_components" ] && rsync -a --delete "$src/_components/" "$dst/_components/"
done

# Public candidate pages (no tenant): the apply page, the consent forms, the driver application.
for r in "apply/[companyUuid]" "consents/[token]" "applications/[token]"; do
  mkdir -p "$HERE/app/hiring/$r"
  cp "$APP/app/hiring/$r/"*.tsx "$HERE/app/hiring/$r/"
done

# Stand-ins replace a handful of app files.
rsync -a "$HERE/overlay/" "$HERE/"
echo "synced from $APP ($(cd "$APP" && git rev-parse --short HEAD 2>/dev/null || echo '?'))"
