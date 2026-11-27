# Fuel Economy

Fuel › Fuel Economy (`/fuel/economy`): every truck of the selected companies with its MPG for a
period, whether the fuel bought on its cards was burned, and what is in its tank now. One
endpoint, `GET /fleet/trucks/mpg` (BAC-526); `truck:read`.

Nothing is computed here that the backend already says. The frontend owns four thresholds
(`model/fuel-economy.ts`) — they colour the cells and are sent as the filters' values:

| Constant                                                  | Value                        | Reads red / filters          |
| --------------------------------------------------------- | ---------------------------- | ---------------------------- |
| `NORM_SHORTFALL_PCT` (`LOW_MPG_THRESHOLD` without a norm) | 10% under `norm_mpg` (5 MPG) | MPG                          |
| `MPG_GAP_THRESHOLD_PCT`                                   | 15%                          | Cards vs ELD → `min_gap_pct` |
| `LOW_FUEL_PCT`                                            | 25%                          | Fuel → `fuel_below_pct`      |
| `LOW_DEF_PCT`                                             | 15%                          | DEF → `def_below_pct`        |
| `SHORT_RANGE_MILES`                                       | 150 mi                       | Range (colour only)          |

## Pieces

- `ui/fuel-economy-table.tsx` — the board: summary cards, toolbar (period, status, source, search,
  refresh), the grid. A row opens the drawer.
- `ui/fuel-economy-summary.tsx` — the cards. Three of them are filters (`?fuel=1`, `?def=1`,
  `?gap=1`).
- `ui/fuel-economy-detail-drawer.tsx` — one truck, as four questions: the MPG and its three
  sources; the cards-vs-ELD sum with the fills behind it; the tank; where the truck is.
- `hooks/use-fuel-economy-query.ts` — three reads (below). `hooks/use-fuel-economy-url.ts` and
  `model/url-state.ts` — the URL contract.

## Three reads

1. **Rows** — infinite, 50 a page, server-sorted (`MpgSort`), refetched every minute while the tab
   is on screen. There is no realtime event for this board; polling was the chosen design.
2. **Summary** — the same scope (period, status, source, search) with all three thresholds and
   `limit=1`. The endpoint counts "low fuel / low DEF / over the gap" only against a threshold it
   is sent, and a threshold also narrows the rows, so the cards cannot read the rows' own answer.
3. **Fills** — `GET /fuel/transactions?filters={"uuid":{"$in":[…]}}` for `fuel_cards_mpg.fill_uuids`,
   only once the drawer shows a truck that has some. The first fill only starts the odometer
   count: its gallons are not in the figure.

## Facts worth knowing

- `mpg` is the ELD's figure, else the fuel cards', else the hand-set one; values outside 2–15 come
  as null. `mpg_gap_pct` exists only with both an ELD and a fuel-card figure; it can be negative
  (the cards say better than the engine) — that is not missing fuel.
- The levels and `last_fill` are "now" facts: the period does not change them. A reading older
  than `STALE_READING_HOURS` shows its age instead of the gallons.
- No range without `fuel_tank_capacity`, and no provider sends it — it is set by hand on the
  truck. The "No tank size" card counts those trucks; the cell says "Tank size not set".
- DEF comes from Samsara only.
- The drawer shows the row the board already has, by uuid — it follows the minute's refresh and
  closes if the truck leaves the list.

Not built (BAC-526, later stages): reaching the destination on the fuel in the tank, cost and idle
figures, the trend against the previous period, a list by driver, fill anomalies.
