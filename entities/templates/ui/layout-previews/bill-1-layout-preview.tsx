/* eslint-disable @next/next/no-img-element */
"use client";

import type { TemplatePreviewProps } from "../../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../../lib/invoice-preview-highlight-cn";

import { BILL_1_LAYOUT_STYLES } from "./bill-1-layout-preview.styles";
import {
  MOCK_BILL_CONTEXT as m,
  MOCK_BILL_LINE_ITEMS as lineItems,
  MOCK_BILL_DEDUCTIONS as deductions,
  MOCK_BILL_BALANCES as balances,
  MOCK_BILL_SETTLEMENTS as settlements,
} from "./bill-layout-preview-mocks";

/**
 * Literal port of `jinja_templates/acc/bill/bill_1.html` ("Classic" vendor
 * bill) — table layout, class names, and section order match the source so
 * `BILL_1_LAYOUT_STYLES` (scoped from the same file's `<style>` block)
 * applies unmodified.
 *
 * Unlike invoice/statement, this schema has no gap against the template:
 * every `BILL_TEMPLATE_PARAMS_SCHEMA` key is referenced somewhere in the
 * source. "Balance recoveries" has no param at all — it's gated purely on
 * `balances` data being non-empty, same as invoice's stops/fee-lines.
 */
const PAGE_STYLE: React.CSSProperties = { width: "8.5in", margin: "0 auto", padding: "14mm 13mm" };

export const Bill1LayoutPreview = ({
  template,
  companyParams,
  highlightedParamKey,
}: TemplatePreviewProps) => {
  const resolved = resolveInvoicePreviewSchemaAndFlags(template, companyParams);
  if (!resolved) {
    return (
      <div className="text-muted-foreground rounded-xl border p-4 text-sm">
        Preview unavailable: invalid catalog params schema.
      </div>
    );
  }

  const f = resolved.flags;
  const ph = (paramKey: string, baseClass?: string) =>
    invoicePreviewHighlightCn(paramKey, highlightedParamKey, baseClass);

  const hasLineItems = lineItems.length > 0;
  const hasDeductions = deductions.length > 0;
  const hasBalances = balances.length > 0;
  const showPaySubline = f.trip_show_pay_subline;

  return (
    <div className="bill-1-layout-scope" aria-label={`Bill preview ${template.name}`}>
      <style dangerouslySetInnerHTML={{ __html: BILL_1_LAYOUT_STYLES }} />
      <div style={PAGE_STYLE}>
        {/* ============ header ============ */}
        <table className="lay">
          <tbody>
            <tr>
              <td>
                {m.carrier_logo_url ? (
                  <img className="logo" src={m.carrier_logo_url} alt="" />
                ) : null}
                <div className="doc-title">Bill</div>
                <div className="co-name">{m.carrier_name}</div>
                {f.show_carrier_address ? (
                  <div
                    className={ph("show_carrier_address", "muted")}
                    dangerouslySetInnerHTML={{ __html: m.carrier_address_html }}
                  />
                ) : null}
                {f.show_bill_subtitle && m.bill_subtitle ? (
                  <div className={ph("show_bill_subtitle", "muted")}>{m.bill_subtitle}</div>
                ) : null}
              </td>
              <td className="hdr-r">
                <table className="meta">
                  <tbody>
                    <tr>
                      <td className="mk">Bill no.</td>
                      <td className="mv">{m.bill_number}</td>
                    </tr>
                    {f.show_bill_date ? (
                      <tr className={ph("show_bill_date")}>
                        <td className="mk">Bill date</td>
                        <td className="mv">{m.bill_date}</td>
                      </tr>
                    ) : null}
                    {f.show_period ? (
                      <>
                        <tr className={ph("show_period")}>
                          <td className="mk">Period start</td>
                          <td className="mv">{m.period_start}</td>
                        </tr>
                        <tr className={ph("show_period")}>
                          <td className="mk">Period end</td>
                          <td className="mv">{m.period_end}</td>
                        </tr>
                      </>
                    ) : null}
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
        <div className="rule" />

        {/* ============ vendor + summary ============ */}
        <table className="panels">
          <tbody>
            <tr>
              {f.show_vendor_section ? (
                <>
                  <td className={ph("show_vendor_section")}>
                    <div className="panel-hd">Vendor</div>
                    <div className="panel-bd">
                      <div className="name">{m.vendor_name}</div>
                      {m.vendor_sub ? <div className="muted">{m.vendor_sub}</div> : null}
                    </div>
                    <table className="kv">
                      <tbody>
                        {f.vendor_show_trucks ? (
                          <tr className={ph("vendor_show_trucks")}>
                            <td>Trucks</td>
                            <td className="num">{m.trucks_count}</td>
                          </tr>
                        ) : null}
                        {f.vendor_show_drivers ? (
                          <tr className={ph("vendor_show_drivers", "alt")}>
                            <td>Drivers</td>
                            <td className="num">{m.drivers_count}</td>
                          </tr>
                        ) : null}
                        {f.vendor_show_trips ? (
                          <tr className={ph("vendor_show_trips")}>
                            <td>Trips</td>
                            <td className="num">{m.trips_count}</td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </td>
                  <td className="gap" />
                </>
              ) : null}
              {f.show_summary_section ? (
                <td className={ph("show_summary_section")}>
                  <div className="panel-hd">Bill summary</div>
                  <table className="kv">
                    <tbody>
                      <tr>
                        <td>Total gross bill amount</td>
                        <td className="num">{m.total_gross}</td>
                      </tr>
                      <tr className="alt">
                        <td>Total deductions</td>
                        <td className="num neg">{m.total_deductions}</td>
                      </tr>
                      <tr className="tot">
                        <td>Total net bill amount</td>
                        <td className="num">{m.total_net}</td>
                      </tr>
                    </tbody>
                  </table>
                </td>
              ) : null}
            </tr>
          </tbody>
        </table>

        {/* ============ bill information ============ */}
        {f.show_bill_info_section ? (
          <div className={ph("show_bill_info_section")}>
            <div className="section-bar">Bill information</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "18%" }}>Nature</th>
                  <th style={{ width: "40%" }}>Description</th>
                  <th className="num" style={{ width: "12%" }}>
                    Quantity
                  </th>
                  <th className="num" style={{ width: "15%" }}>
                    Rate
                  </th>
                  <th className="num" style={{ width: "15%" }}>
                    Total amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {hasLineItems ? (
                  lineItems.map((li, idx) => (
                    <tr key={idx}>
                      <td>
                        {li.nature_label ? <span className="tag">{li.nature_label}</span> : null}
                      </td>
                      <td>{li.description}</td>
                      <td className="num">{li.quantity}</td>
                      <td className={`num${li.negative ? " neg" : ""}`}>{li.rate}</td>
                      <td className={`num${li.negative ? " neg" : ""}`}>{li.total}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="empty">
                      No line items on this bill.
                    </td>
                  </tr>
                )}
                <tr className="tot">
                  <td colSpan={4}>Total</td>
                  <td className="num">{m.line_items_total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ deductions ============ */}
        {f.show_deductions_section ? (
          <div className={ph("show_deductions_section")}>
            <div className="section-bar">Deductions</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "22%" }}>Type</th>
                  <th style={{ width: "36%" }}>Description</th>
                  <th className="num" style={{ width: "12%" }}>
                    Quantity
                  </th>
                  <th className="num" style={{ width: "15%" }}>
                    Rate
                  </th>
                  <th className="num" style={{ width: "15%" }}>
                    Total amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {hasDeductions ? (
                  deductions.map((d, idx) => (
                    <tr key={idx}>
                      <td>{d.deduction_type}</td>
                      <td>{d.description ?? "—"}</td>
                      <td className="num">{d.quantity ?? "—"}</td>
                      <td className="num">{d.rate}</td>
                      <td className="num neg">{d.total}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="empty">
                      No deductions on this bill.
                    </td>
                  </tr>
                )}
                <tr className="tot">
                  <td colSpan={4}>Total deductions</td>
                  <td className="num neg">{m.deductions_total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ balance recoveries ============ */}
        {hasBalances ? (
          <div>
            <div className="section-bar">Balance recoveries</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "32%" }}>Account</th>
                  <th style={{ width: "53%" }}>Description</th>
                  <th className="num" style={{ width: "15%" }}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {balances.map((b, idx) => (
                  <tr key={idx}>
                    <td>{b.type_name}</td>
                    <td>{b.description ?? "—"}</td>
                    <td className="num neg">{b.total}</td>
                  </tr>
                ))}
                <tr className="tot">
                  <td colSpan={2}>Total recovered</td>
                  <td className="num neg">{m.balances_total}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ net pay ============ */}
        {f.show_net_pay_section ? (
          <div className={ph("show_net_pay_section", "net")}>
            <table className="ledger">
              <tbody>
                <tr className="sub">
                  <td>Gross bill</td>
                  <td className="num">{m.total_gross}</td>
                </tr>
                <tr className="sub">
                  <td>Total deductions</td>
                  <td className="num">{m.total_deductions_neg}</td>
                </tr>
                <tr className="due">
                  <td className="lbl">Net pay</td>
                  <td className="amt">{m.total_net}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ trip detail ============ */}
        {f.show_trip_detail_section ? (
          <div className={ph("show_trip_detail_section")}>
            <div className="section-bar">Total gross — trip detail</div>
            {settlements.map((s, sIdx) => (
              <div key={sIdx}>
                <div className="settle-hd">
                  <table>
                    <tbody>
                      <tr>
                        <td style={{ width: "40%" }}>
                          <div className="k">Driver</div>
                          <div className="v">{s.driver_name}</div>
                        </td>
                        <td style={{ width: "35%" }}>
                          <div className="k">Settlement</div>
                          <div className="v">{s.settlement_number}</div>
                        </td>
                        <td style={{ width: "25%" }}>
                          <div className="k">Unit</div>
                          <div className="v">{s.unit_number}</div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <table className="data">
                  <thead>
                    <tr>
                      <th style={{ width: "14%" }}>Load #</th>
                      <th style={{ width: "34%" }}>Lane</th>
                      <th className="num" style={{ width: "11%" }}>
                        Loaded
                      </th>
                      <th className="num" style={{ width: "10%" }}>
                        Empty
                      </th>
                      <th className="num" style={{ width: "11%" }}>
                        Total mi
                      </th>
                      <th className="num" style={{ width: "10%" }}>
                        Gross
                      </th>
                      {showPaySubline ? (
                        <th className={ph("trip_show_pay_subline")} style={{ width: "10%" }}>
                          Pay
                        </th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody>
                    {s.loads.length > 0 ? (
                      s.loads.map((ld, lIdx) => (
                        <tr key={lIdx}>
                          <td>
                            <strong>{ld.load_number}</strong>
                          </td>
                          <td>
                            {ld.pickup ?? "—"} → {ld.delivery ?? "—"}
                            {ld.del_date ? (
                              <span className="sub">Delivered {ld.del_date}</span>
                            ) : null}
                          </td>
                          <td className="num">{ld.loaded_mi ?? "—"}</td>
                          <td className="num">{ld.empty_mi ?? "—"}</td>
                          <td className="num">{ld.total_mi ?? "—"}</td>
                          <td className="num">{ld.gross}</td>
                          {showPaySubline ? (
                            <td className={ph("trip_show_pay_subline", "num")}>{ld.pay}</td>
                          ) : null}
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={showPaySubline ? 7 : 6} className="empty">
                          No loads on this settlement.
                        </td>
                      </tr>
                    )}
                    <tr className="tot">
                      <td colSpan={2}>Totals</td>
                      <td className="num">{s.loaded_mi_total}</td>
                      <td className="num">{s.empty_mi_total}</td>
                      <td className="num">{s.total_mi_total}</td>
                      <td className="num">{s.gross_total}</td>
                      {showPaySubline ? (
                        <td className={ph("trip_show_pay_subline", "num")}>{s.pay_total}</td>
                      ) : null}
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
};
