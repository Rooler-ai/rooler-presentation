/* eslint-disable @next/next/no-img-element */
"use client";

import type { TemplatePreviewProps } from "../../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../../lib/invoice-preview-highlight-cn";

import { BILL_2_LAYOUT_STYLES } from "./bill-2-layout-preview.styles";
import {
  MOCK_BILL_CONTEXT as m,
  MOCK_BILL_LINE_ITEMS as lineItems,
  MOCK_BILL_DEDUCTIONS as deductions,
  MOCK_BILL_BALANCES as balances,
  MOCK_BILL_SETTLEMENTS as settlements,
} from "./bill-layout-preview-mocks";

/**
 * Literal port of `jinja_templates/acc/bill/bill_2.html` ("Compact" vendor
 * bill — vendor-first header, 3-column figures strip). See bill-1's doc
 * comment: no schema gap for bill.
 */
const PAGE_STYLE: React.CSSProperties = { width: "8.5in", margin: "0 auto", padding: "14mm 13mm" };

export const Bill2LayoutPreview = ({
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
    <div className="bill-2-layout-scope" aria-label={`Bill preview ${template.name}`}>
      <style dangerouslySetInnerHTML={{ __html: BILL_2_LAYOUT_STYLES }} />
      <div style={PAGE_STYLE}>
        {/* ============ header ============ */}
        <table className="lay">
          <tbody>
            <tr>
              <td>
                <div className="doc-kicker">Vendor bill {m.bill_number}</div>
                <div className="vendor-name">{m.vendor_name}</div>
                {m.vendor_sub ? <div className="muted">{m.vendor_sub}</div> : null}
                {f.show_bill_subtitle && m.bill_subtitle ? (
                  <div className={ph("show_bill_subtitle", "muted")}>{m.bill_subtitle}</div>
                ) : null}
              </td>
              <td className="hdr-r">
                {m.carrier_logo_url ? (
                  <div>
                    <img className="logo" src={m.carrier_logo_url} alt="" />
                  </div>
                ) : null}
                <div className="co">{m.carrier_name}</div>
                {f.show_carrier_address ? (
                  <div
                    className={ph("show_carrier_address", "muted")}
                    dangerouslySetInnerHTML={{ __html: m.carrier_address_html }}
                  />
                ) : null}
              </td>
            </tr>
          </tbody>
        </table>

        {/* ============ figures strip ============ */}
        <table className="strip">
          <tbody>
            <tr>
              <td>
                <table className="kv">
                  <tbody>
                    <tr>
                      <td className="k">Bill no.</td>
                      <td className="v">{m.bill_number}</td>
                    </tr>
                    {f.show_bill_date ? (
                      <tr className={ph("show_bill_date")}>
                        <td className="k">Bill date</td>
                        <td className="v">{m.bill_date}</td>
                      </tr>
                    ) : null}
                    {f.show_period ? (
                      <>
                        <tr className={ph("show_period")}>
                          <td className="k">Period start</td>
                          <td className="v">{m.period_start}</td>
                        </tr>
                        <tr className={ph("show_period")}>
                          <td className="k">Period end</td>
                          <td className="v">{m.period_end}</td>
                        </tr>
                      </>
                    ) : null}
                  </tbody>
                </table>
              </td>
              {f.show_vendor_section ? (
                <td className={ph("show_vendor_section")}>
                  <table className="kv">
                    <tbody>
                      {f.vendor_show_trucks ? (
                        <tr className={ph("vendor_show_trucks")}>
                          <td className="k">Trucks</td>
                          <td className="v">{m.trucks_count}</td>
                        </tr>
                      ) : null}
                      {f.vendor_show_drivers ? (
                        <tr className={ph("vendor_show_drivers")}>
                          <td className="k">Drivers</td>
                          <td className="v">{m.drivers_count}</td>
                        </tr>
                      ) : null}
                      {f.vendor_show_trips ? (
                        <tr className={ph("vendor_show_trips")}>
                          <td className="k">Trips</td>
                          <td className="v">{m.trips_count}</td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </td>
              ) : null}
              {f.show_summary_section ? (
                <td className={ph("show_summary_section")}>
                  <table className="kv">
                    <tbody>
                      <tr>
                        <td className="k">Gross bill</td>
                        <td className="v">{m.total_gross}</td>
                      </tr>
                      <tr>
                        <td className="k neg">Deductions</td>
                        <td className="v neg">{m.total_deductions}</td>
                      </tr>
                      <tr className="big">
                        <td className="k">Net</td>
                        <td className="v">{m.total_net}</td>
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
            <div className="section-title">Bill information</div>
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
            <div className="section-title">Deductions</div>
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
            <div className="section-title">Balance recoveries</div>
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
          <table className={ph("show_net_pay_section", "lay net")}>
            <tbody>
              <tr>
                <td className="spacer" />
                <td>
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
                </td>
              </tr>
            </tbody>
          </table>
        ) : null}

        {/* ============ trip detail ============ */}
        {f.show_trip_detail_section ? (
          <div className={ph("show_trip_detail_section")}>
            <div className="section-title">Total gross — trip detail</div>
            {settlements.map((s, sIdx) => (
              <div key={sIdx}>
                <div className="settle-hd">
                  <div className="who">{s.driver_name}</div>
                  <div className="meta">
                    Settlement {s.settlement_number} · Unit {s.unit_number}
                  </div>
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
