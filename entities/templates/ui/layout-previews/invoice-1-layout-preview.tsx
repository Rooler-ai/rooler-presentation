/* eslint-disable @next/next/no-img-element */
"use client";

import type { TemplatePreviewProps } from "../../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../../lib/invoice-preview-highlight-cn";

import { INVOICE_1_LAYOUT_STYLES } from "./invoice-1-layout-preview.styles";
import {
  MOCK_INVOICE_CONTEXT as m,
  MOCK_INVOICE_FEE_LINES as feeLines,
  MOCK_INVOICE_STOPS as stops,
} from "./invoice-layout-preview-mocks";

/**
 * Literal port of `jinja_templates/acc/invoice/invoice_1.html` (backend's
 * actual print template) — table layout, class names, and section order all
 * match the source so the CSS in `invoice-1-layout-preview.styles.ts`
 * (scoped from that same file's `<style>` block) applies unmodified.
 *
 * `@page { size: letter; margin: 14mm 13mm }` has no effect on-screen and is
 * dropped by the scoper — this wrapper's inline style reproduces it directly.
 *
 * The catalog's field schema (`app/templates/constants.py`,
 * `INVOICE_TEMPLATE_PARAMS_SCHEMA`) declares 9 toggles this template does not
 * implement: `show_summary_strip`, `summary_show_bill_to`,
 * `summary_show_stops_count`, `summary_show_load_type`,
 * `summary_show_balance_due`, `trip_show_equipment_col`,
 * `show_footer_section`, `footer_show_invoice_number`,
 * `footer_show_invoice_date`. They are intentionally not rendered here —
 * flipping them in Settings today has no effect on the real PDF either.
 */
const PAGE_STYLE: React.CSSProperties = { width: "8.5in", margin: "0 auto", padding: "14mm 13mm" };

export const Invoice1LayoutPreview = ({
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

  const showBillTo = f.show_bill_to_section;
  const showRemitTo = f.payment_show_remit_to;

  return (
    <div className="invoice-1-layout-scope" aria-label={`Invoice preview ${template.name}`}>
      <style dangerouslySetInnerHTML={{ __html: INVOICE_1_LAYOUT_STYLES }} />
      <div style={PAGE_STYLE}>
        {/* ============ header ============ */}
        <table className="lay">
          <tbody>
            <tr>
              <td>
                {f.show_carrier_logo && m.carrier_logo_url ? (
                  <div className={ph("show_carrier_logo")}>
                    <img className="logo" src={m.carrier_logo_url} alt="" />
                  </div>
                ) : null}
                <div className="doc-title">Invoice</div>
                <div className="co-name">{m.carrier_name}</div>
                <div className="muted">
                  {f.show_carrier_address ? (
                    <span className={ph("show_carrier_address")}>
                      {m.carrier_address}
                      <br />
                    </span>
                  ) : null}
                  {m.carrier_mc ? (
                    <>
                      {`MC ${m.carrier_mc}`}
                      <br />
                    </>
                  ) : null}
                  {f.show_carrier_phone ? (
                    <span className={ph("show_carrier_phone")}>{m.carrier_phone}</span>
                  ) : null}
                  {f.show_carrier_phone && f.show_carrier_email ? " · " : null}
                  {f.show_carrier_email ? (
                    <span className={ph("show_carrier_email")}>{m.carrier_email}</span>
                  ) : null}
                </div>
              </td>
              <td className="hdr-r">
                <table className="meta">
                  <tbody>
                    <tr>
                      <td className="mk">Invoice no.</td>
                      <td className="mv">{m.invoice_number}</td>
                    </tr>
                    {f.show_invoice_date ? (
                      <tr className={ph("show_invoice_date")}>
                        <td className="mk">Invoice date</td>
                        <td className="mv">{m.invoice_date}</td>
                      </tr>
                    ) : null}
                    {m.invoice_due_date ? (
                      <tr>
                        <td className="mk">Due date</td>
                        <td className="mv">{m.invoice_due_date}</td>
                      </tr>
                    ) : null}
                    {f.show_invoice_terms ? (
                      <tr className={ph("show_invoice_terms")}>
                        <td className="mk">Terms</td>
                        <td className="mv">{m.invoice_terms}</td>
                      </tr>
                    ) : null}
                    {f.show_invoice_ref ? (
                      <tr className={ph("show_invoice_ref")}>
                        <td className="mk">Reference</td>
                        <td className="mv">{m.invoice_ref}</td>
                      </tr>
                    ) : null}
                    {m.load_number ? (
                      <tr>
                        <td className="mk">Load no.</td>
                        <td className="mv">{m.load_number}</td>
                      </tr>
                    ) : null}
                    {m.invoice_po ? (
                      <tr>
                        <td className="mk">PO no.</td>
                        <td className="mv">{m.invoice_po}</td>
                      </tr>
                    ) : null}
                    {m.invoice_other ? (
                      <tr>
                        <td className="mk">Other no.</td>
                        <td className="mv">{m.invoice_other}</td>
                      </tr>
                    ) : null}
                    {f.show_invoice_status ? (
                      <tr className={ph("show_invoice_status")}>
                        <td className="mk">Status</td>
                        <td className="mv">
                          <span className="status">{m.invoice_status}</span>
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
        <div className="rule" />

        {/* ============ bill to / remit to ============ */}
        {showBillTo || showRemitTo ? (
          <table className="parties">
            <tbody>
              <tr>
                {showBillTo ? (
                  <td className={ph("show_bill_to_section")}>
                    <div className="party-hd">Bill to</div>
                    <div className="party-bd">
                      <div className="name">{m.bill_to_name}</div>
                      <div
                        className="muted"
                        dangerouslySetInnerHTML={{ __html: m.bill_to_address_html }}
                      />
                    </div>
                  </td>
                ) : null}
                {showRemitTo ? (
                  <td className={ph("payment_show_remit_to")}>
                    <div className="party-hd">Remit payment to</div>
                    <div className="party-bd">
                      <div className="name">{m.remit_to_name}</div>
                      <div
                        className="muted"
                        dangerouslySetInnerHTML={{ __html: m.remit_to_address_html }}
                      />
                    </div>
                  </td>
                ) : null}
              </tr>
            </tbody>
          </table>
        ) : null}

        {/* ============ trip ============ */}
        {f.show_trip_info_section ? (
          <div className={ph("show_trip_info_section")}>
            <div className="section-bar">Trip information</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "45%" }}>Stop &amp; address</th>
                  {f.trip_show_appt_time_col ? (
                    <th className={ph("trip_show_appt_time_col")} style={{ width: "25%" }}>
                      Appointment
                    </th>
                  ) : null}
                  <th style={{ width: "30%" }}>Equipment / reference</th>
                </tr>
              </thead>
              <tbody>
                {stops.length > 0 ? (
                  stops.map((stop, idx) => {
                    const sc = stop.indicator_class ?? stop.stop_num_class ?? "pickup";
                    return (
                      <tr key={idx}>
                        <td>
                          <span className={`stop-tag${sc.includes("drop") ? " drop" : ""}`}>
                            {stop.indicator ?? "P"}
                          </span>
                          <span className="stop-name">{stop.name}</span>
                          <span
                            className="sub"
                            dangerouslySetInnerHTML={{ __html: stop.address_html ?? "" }}
                          />
                        </td>
                        {f.trip_show_appt_time_col ? (
                          <td
                            className={ph("trip_show_appt_time_col")}
                            dangerouslySetInnerHTML={{ __html: stop.appt_time_html ?? "—" }}
                          />
                        ) : null}
                        <td>
                          {stop.equipment ?? "—"}
                          {stop.appt_ref ? <span className="sub">{stop.appt_ref}</span> : null}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={3} className="empty">
                      No stops recorded on this invoice.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ charges ============ */}
        {f.show_payment_section ? (
          <div className={ph("show_payment_section")}>
            <div className="section-bar">Charges</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "55%" }}>Description</th>
                  <th style={{ width: "22%" }}>Type</th>
                  <th className="num" style={{ width: "23%" }}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {f.payment_show_hauling_rate ? (
                  <tr className={ph("payment_show_hauling_rate")}>
                    <td>Hauling rate</td>
                    <td className="muted">Line haul</td>
                    <td className="num">{m.hauling_rate}</td>
                  </tr>
                ) : null}
                {feeLines.map((fee, idx) => (
                  <tr key={idx}>
                    <td>{fee.name}</td>
                    <td className="muted">{fee.type ?? "Accessorial"}</td>
                    <td className="num">{fee.amount}</td>
                  </tr>
                ))}
                {f.payment_show_total_quote ? (
                  <tr className={ph("payment_show_total_quote", "tot")}>
                    <td colSpan={2}>Total quote</td>
                    <td className="num">{m.total_quote}</td>
                  </tr>
                ) : null}
              </tbody>
            </table>

            <table className="lay pay-row">
              <tbody>
                <tr>
                  <td className="remit" />
                  <td>
                    <table className="balance">
                      <tbody>
                        {f.payment_show_total_quote ? (
                          <tr className={ph("payment_show_total_quote", "sub")}>
                            <td>Subtotal</td>
                            <td className="num">{m.total_quote}</td>
                          </tr>
                        ) : null}
                        {f.payment_show_balance_due ? (
                          <tr className={ph("payment_show_balance_due", "due")}>
                            <td className="lbl">Balance due</td>
                            <td className="amt">{m.balance_due}</td>
                          </tr>
                        ) : null}
                      </tbody>
                    </table>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ terms ============ */}
        {f.show_terms_section ? (
          <div className={ph("show_terms_section", "terms")}>
            <div className="party-hd">Invoice terms</div>
            <div className="terms-bd">{m.terms_text}</div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
