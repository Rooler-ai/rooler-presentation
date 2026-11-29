# Comparison slide — sources (deck/slides/compare.tsx)

Checked 2026-11-29, vendor-owned pages only (sites, help centers, developer docs, vendor App Store listings, vendor blogs/press). No review sites.

**Rating key:** ✓ native · **P** = Partial (limited, add-on, via a partner/integration, or announced but not shipped) · — = not offered (out of scope by the vendor's own pages, or nothing found after a full check of their product pages — noted).
**Grouped columns** (TMS = Datatruck / QuickManage, ELD = Samsara / Motive) show the *stronger* of the two vendors; the vendor that earned the cell is named.
**Rooler's column** is what the deck itself shows. There is deliberately no ELD-hardware or general-ledger row: Rooler takes ELD data from Samsara and exports to QuickBooks (deck/slides/connect.tsx). Retention/termination (beta) is left out.

URL shorthands:
- DT = `https://support.datatruck.io/hc/en-us/articles/` (help-center pages answer 403 to scripts but open in a browser)
- QM = `https://www.quickmanage.ai/`
- FM = `https://fleetmule.com`
- C2A = `https://call2action.ai` (e.g. https://call2action.ai/platform)
- QBO = `https://quickbooks.intuit.com`

| # | Row | TMS | Fleetio | FleetMule | ELD | Call2Action | QuickBooks |
|---|---|---|---|---|---|---|---|
| 1 | Blocks dispatch on HR, safety, fleet rules | P | P | — | P | — | — |
| 2 | Route, fuel plan, trip sent to the driver | P | — | — | ✓ | — | — |
| 3 | Invoicing and payment reconciliation | ✓ | P | — | P | — | ✓ |
| 4 | Driver settlements, O/O statements | ✓ | P | — | P | — | P |
| 5 | Hiring pipeline, AI calls to applicants | P | — | P | — | ✓ | — |
| 6 | Consents, DOT application, e-sign | P | — | ✓ | P | P | — |
| 7 | Compliance and roadside inspections | ✓ | P | ✓ | ✓ | P | — |
| 8 | Claims, crashes and DataQ disputes | P | P | ✓ | P | — | — |
| 9 | Pre-trip, issues, maintenance, work orders | ✓ | ✓ | P | ✓ | — | — |
| 10 | AI that does the work, with your approval | ✓ | P | ✓ | P | P | ✓ |
| 11 | One login, one record for every module | P | — | — | P | — | — |
| 12 | Driver app | ✓ | ✓ | P | ✓ | — | P |
| 13 | Open to ChatGPT and Claude | P | ✓ | — | ✓ | ✓ | ✓ |

## TMS — Datatruck / QuickManage
| # | Rating | Source | Evidence |
|---|---|---|---|
| 1 | P (Datatruck) | DT44016652673427-How-To-Show-Driver-Custom-Warning | "On Hold: Prevents assigning any load to the driver." The hold is set by hand; custom warnings show at assignment. No automatic block on expired documents, missing pre-trip or road test found. QM "matches the best available driver by HOS" (QM home). |
| 2 | P (Datatruck) | DT57516597989779 (11/19/2026 release); DT45453040990227 | Route previews show "an estimated fuel cost"; trip sent "right in Telegram" and to the app. No fuel stops or gallons found. |
| 3 | ✓ (Datatruck) | DT40199212684179 | Records "any difference, whether the load was underpaid, fully paid, or unpaid." QM: "every deposit and payout matched to its load." |
| 4 | ✓ | DT40199214225043; QM/finq | Truck owner and vendor settlements; QM: "Settlements… with advances, escrow and deductions." |
| 5 | P (Datatruck) | DT53224437807507; DT44756133061267 | Applicants via Tenstreet integration (plus native Applicant/Lead statuses). AI calls go only to drivers and brokers. QM: nothing found. |
| 6 | P (Datatruck) | DT53224437807507 | MVR, CDLIS, Clearinghouse and PSP documents arrive via Tenstreet. No native consents or phone e-sign found. |
| 7 | ✓ (Datatruck) | DT53047512725651; DT53047322769683 | "tracks document expirations, safety task statuses…"; roadside inspections logged by level, with violations. |
| 8 | P (Datatruck) | DT43947738431123; DT53047512725651; DT53047322769683 | Claims ✓ and accident register ✓; DataQ is only a "Data Q — Yes/No" field, with no dispute workflow. |
| 9 | ✓ (Datatruck) | DT42100784141971; DT55242382031123 | Inspection forms in the DT Driver app; work orders (TruckGPT), approval, charges flow to settlements. |
| 10 | ✓ | DT42216905586707; QM/platform/qm-pilot | TruckGPT creates loads, bills and work orders, and the user "must Approve"; qm-PILOT can wait "for a dispatcher to approve." |
| 11 | P (Datatruck) | DT40199266670995 | Dispatch, accounting, payroll, safety, fleet, maintenance and HR in one app. Hiring only via Tenstreet; no native consents, e-sign or DataQ workflow. |
| 12 | ✓ | https://datatruck.io/mobile-app; App Store id1625531323 (QM Driver) | DT Driver (iOS/Android); QM Driver (iOS). |
| 13 | P (QuickManage, announced) | QM/mcp | "Connect Claude, ChatGPT or your own AI agents… Coming soon." Datatruck: no MCP or ChatGPT/Claude connector found (https://datatruck.io/integrations shows an OpenAI logo without detail). |

## Fleetio
www.fleetio.com refused automated fetches (403). Evidence comes from help.fleetio.com, updates.fleetio.com and the App Store listing.
| # | Rating | Source | Evidence |
|---|---|---|---|
| 1 | P (via partner) | https://updates.fleetio.com/new-integration-beyondtrucks-22JCRq | BeyondTrucks TMS pulls Fleetio reminders "to help automatically assign the right assets to the right load and driver." Not native. |
| 2 | — | same + help center | Fuel logging only; no route or fuel planning, and no trip dispatch found. |
| 3 | P | https://help.fleetio.com/en_US/work-orders-quoting-and-invoicing (search summary) | Invoicing of maintenance work orders only (Premium); freight invoicing only via the BeyondTrucks partner. |
| 4 | P (via partner, low confidence) | BeyondTrucks post above (search summary) | BeyondTrucks' "finance module can process payroll". No native payroll. |
| 5 | — | https://apps.apple.com/us/app/fleetio-go-fleet-management/id1100421418; help.fleetio.com (nothing found) | No applicant pipeline or AI calls. |
| 6 | — | https://apps.apple.com/us/app/fleetio-go-fleet-management/id1100421418; help.fleetio.com (nothing found) | No consents or application flow. |
| 7 | P | https://help.fleetio.com/en_US/contacts-users-vendors/contact-renewal-reminders | Tracks "license renewals, industry certifications"; DQ via the Idelic integration; no roadside-inspection register found. |
| 8 | P | https://help.fleetio.com/en_US/maintenance/accident-management | Accident management ✓ (Premium); claims only as a report emailed to the insurer; DataQ not found. |
| 9 | ✓ | https://apps.apple.com/us/app/fleetio-go-fleet-management/id1100421418 | "Submit inspections (DVIR) and report issues…", "Manage mobile Work Orders". |
| 10 | P | https://updates.fleetio.com/keep-maintenance-moving-with-ai-assisted-approvals-4GiHAc | AI Service Advisor auto-approves repair orders within a user-set dollar range (open beta, narrow scope). |
| 11 | — | https://updates.fleetio.com/new-integration-beyondtrucks-22JCRq (dispatch/accounting via partner) | Fleet natively; dispatch, accounting and hiring only through partners. |
| 12 | ✓ | App Store listing above | Fleetio Go. |
| 13 | ✓ | https://help.fleetio.com/en_US/integrations/fleetio-mcp-server | "connect AI assistants like Claude and ChatGPT"; read-only, on Professional/Premium plans. |

## FleetMule
Single-page site plus guides. FleetMule "does not replace a TMS or an ELD" (FM/guides/dot-compliance-software-for-small-fleets).
| # | Rating | Source | Evidence |
|---|---|---|---|
| 1 | — | FM/guides/dot-compliance-software-for-small-fleets | Out of scope (no dispatch). It flags expirations but does not block load assignment. |
| 2 | — | same | Out of scope. |
| 3 | — | same; FM | Out of scope. |
| 4 | — | FM | Nothing found. The demo reads settlements but does not produce them. |
| 5 | P | FM | "Built-in applicant tracking system…" ✓. AI calls to applicants are **unverified**: the AI agent "Molly" covers "Telegram, calls, SMS and email", but outbound applicant calls appear only in the scripted demo. |
| 6 | ✓ | FM | "consent, screening, employer verification, contracts and the DQ file"; MVR, PSP and Clearinghouse in the demo; MuleSign e-sign via Telegram. The DOT application form itself is unverified. |
| 7 | ✓ | FM | Expiring medical cards found; DQ files; "inspections and violations synced". |
| 8 | ✓ | FM; FM/guides/dataq-challenge | "Incidents and claims — incident reports, documents, case activity and costs"; "DataQ candidates flagged". |
| 9 | P | FM | "Fleet maintenance records and DVIRs" and service requests. The work order from a DVIR defect appears only in the demo. |
| 10 | ✓ | FM | "Molly… sends personal reminders… after your approval"; "Molly recommends. You decide." |
| 11 | — | FM | Safety and hiring only (2 of 5 modules). |
| 12 | P | FM | No native app found; drivers sign and reply via Telegram/SMS. |
| 13 | — | FM + guides | Nothing found. |

## ELD — Samsara / Motive
kb.samsara.com and helpcenter.gomotive.com refused automated fetches (403). Rows marked [S] rest on vendor-domain search snippets.
| # | Rating | Source | Evidence |
|---|---|---|---|
| 1 | P (Motive) | https://www.gomotive.com/blog/ai-powered-workforce-management/; https://www.samsara.com/blog/qualifications-management | Motive blocks expired or missing-document drivers "during key actions like vehicle connection or going on duty", not at dispatch. Samsara sends alerts on unauthorized assignments. |
| 2 | ✓ (Samsara) | https://www.samsara.com/products/telematics/commercial-navigation | "plans fuel stops before a trip starts, at the lowest-cost stop"; pushes routes to the Driver App. |
| 3 | P (via partners) | https://marketplace.gomotive.com/app/truckbase [S]; https://www.samsara.com/resources/marketplace/kamion [S] | Billing only through third-party TMS apps. |
| 4 | P | https://developers.samsara.com/docs/payroll-guide [S]; https://helpcenter.gomotive.com/hc/en-us/articles/21320577130525-ADP-Integration [S] | Exports HOS and timecard data to payroll; no settlements. |
| 5 | — | https://gomotive.com/llms.txt (Motive product index: no recruiting product); samsara.com site searches | Nothing found. Samsara voice agents call drivers, not applicants. |
| 6 | P (Motive) | https://www.gomotive.com/blog/driver-qualification-file/ | "Initiate and manage MVR requests…"; Samsara has e-signatures in forms: https://kb.samsara.com/hc/en-us/articles/4411269041549-Driver-Documents [S]. No PSP, Clearinghouse or e-signed DOT application found. |
| 7 | ✓ (Motive) | https://www.gomotive.com/products/fleet-compliance/; workforce-management post above | Daily checks flag expired documents; DOT inspection mode; CSA scores in the platform. |
| 8 | P | https://www.gomotive.com/products/accident-management/ | Crash reports ✓; evidence for claims but no claims workflow; DataQ not found. |
| 9 | ✓ | https://www.samsara.com/products/telematics/fleet-maintenance; https://www.gomotive.com/products/maintenance/ | "DVIR defects automatically flow into work orders." |
| 10 | P | https://www.gomotive.com/blog/ai-assistant-atlas/; https://gomotive.com/motive-launches-agents-ai-that-acts-before-problems-start/; https://www.samsara.com/company/news/press-releases/agent-studio | The AI acts (workflows, work orders, out-of-service), but no per-action user approval is documented. |
| 11 | P | https://www.samsara.com/blog/qualifications-management; https://www.gomotive.com/products/fleet-dispatch-workflow/ | About 3 of 5 modules (dispatch, safety, fleet, partial HR); no AR, settlements or hiring. |
| 12 | ✓ | https://www.samsara.com/products/telematics/commercial-navigation; https://www.gomotive.com/products/fleet-dispatch-workflow/ | Samsara Driver App, Motive Driver App. |
| 13 | ✓ | https://developers.samsara.com/docs/mcp | MCP for Claude and ChatGPT Enterprise (read-only). Motive MCP can also act (admin only): https://helpcenter.gomotive.com/hc/en-us/articles/38105893445789-Motive-MCP-Connect-Motive-to-your-AI-tools [S]. |

## Call2Action
Its own scope statement: "Focused on the recruiting pipeline from lead to ready-to-hire candidate" (C2A/comparisons/call2action-vs-tenstreet).
| # | Rating | Source | Evidence |
|---|---|---|---|
| 1–4 | — | C2A/comparisons/call2action-vs-tenstreet; C2A/platform | Out of scope. |
| 5 | ✓ | C2A | Recruiter pipeline (New Leads → AI Call → Interview → Hired); "calls every applicant within 30 seconds". |
| 6 | P | C2A/how-driver-screening-works; C2A | PSP pulled "with the driver's consent"; contracts via DocuSign. No DOT application or Clearinghouse workflow found. |
| 7 | P | C2A/driver-screening | Pre-hire checks only (CDL, MVR, FMCSA records, drug tests); no ongoing compliance. |
| 8 | — | C2A/platform | Not mentioned. |
| 9 | — | C2A/platform | Not mentioned. |
| 10 | P | C2A/mcp-connector | The AI places calls and sends document requests automatically; no per-action approval documented ("recruiters make every hiring decision"). |
| 11 | — | C2A/platform | Hiring only. |
| 12 | — | C2A/comparisons/call2action-vs-tenstreet | No app; applicants get SMS and email links. This rests on no app being found (medium confidence). |
| 13 | ✓ | C2A/mcp-connector | Connects "Claude and ChatGPT"; "speaks the Model Context Protocol". |

## QuickBooks Online
| # | Rating | Source | Evidence |
|---|---|---|---|
| 1, 2 | — | QBO/payroll/ | No dispatch or trucking features (general accounting). |
| 3 | ✓ | https://quickbooks.intuit.com/learn-support/en-us/help-article/invoicing/take-process-payments-quickbooks-online/L2vHwwVmh_US_en_US | General AR and partial payments. |
| 4 | P | QBO/payroll/ | W-2 payroll, "Pay contractors", 1099 e-file. No per-load settlements or owner-operator statements. |
| 5–9 | — | QBO/payroll/ | Out of scope. |
| 10 | ✓ | https://quickbooks.intuit.com/accounting-agent/; https://quickbooks.intuit.com/learn-support/en-us/help-article/intuit-assist/get-started-payments-agent/L0FyKj9NL_US_en_US | Reminder schedule "which you can review before approving". |
| 11 | — | https://quickbooks.intuit.com/payroll/ | Accounting (plus payroll) only. |
| 12 | P | QBO/payroll/ | Workforce app for employees; not a driver app. |
| 13 | ✓ | https://www.intuit.com/blog/news-social/intuit-apps-launch-chatgpt/; https://quickbooks.intuit.com/learn-support/en-us/help-article/accounting-bookkeeping/use-quickbooks-connector-claude/L3YBlo6Ht_US_en_US; https://quickbooks.intuit.com/r/news/quickbooks-expands-into-claude-and-chatgpt-with-new-features/ | ChatGPT app live for logged-in accounts (post dated Mar 5, 2026); Claude connector, US only. |

## Unverified or soft cells (re-check before printing)
- **QuickManage:** no public help center. Anything not on quickmanage.ai is "not found", not confirmed absent. The TMS column is carried by Datatruck except rows 10 and 13.
- **FleetMule:** AI calls to applicants (row 5) and the DVIR-to-work-order flow (row 9) appear only in the homepage's scripted demo. Rated Partial.
- **Fleetio:** www.fleetio.com refused automated fetches. Row 4 rests on a search summary of the BeyondTrucks partner. Rated Partial, which overstates rather than understates Fleetio.
- **Samsara/Motive:** the help-center rows marked [S] rest on search snippets. Neither vendor documents a per-action approval step for its AI (row 10, rated Partial).
- **Call2Action:** rows 6 and 12 rest on features not being found. It is a narrow recruiting product by its own description.
- **Datatruck:** a blog post says its AI Dispatcher "can weigh driver hours and credentials at assignment" (datatruck.io/blog/trucking-compliance-software). That is why row 1 is Partial and not —. Don't say "only Rooler blocks dispatch". Say Rooler checks HR, safety and fleet rules automatically at assignment.
