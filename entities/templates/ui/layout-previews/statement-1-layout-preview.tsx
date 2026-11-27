/* eslint-disable @next/next/no-img-element */
"use client";

import type { TemplatePreviewProps } from "../../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../../lib/invoice-preview-highlight-cn";

import { STATEMENT_1_LAYOUT_STYLES } from "./statement-1-layout-preview.styles";
import {
  MOCK_STATEMENT_COLUMNS as cols,
  MOCK_STATEMENT_CONTEXT as m,
  MOCK_STATEMENT_LOADS as loads,
  MOCK_STATEMENT_PAYS as pays,
  MOCK_STATEMENT_CHARGES as charges,
} from "./statement-layout-preview-mocks";

/**
 * Literal port of `jinja_templates/acc/statement/statement_1.html` ("Classic"
 * driver settlement) — table layout, class names, and section order match
 * the source so `STATEMENT_1_LAYOUT_STYLES` (scoped from the same file's
 * `<style>` block) applies unmodified.
 *
 * The catalog schema (`STATEMENT_TEMPLATE_PARAMS_SCHEMA`) declares 3 toggles
 * this template does not implement: `show_totals_breakdown`, `show_footer`,
 * `footer_tagline` — none of the 3 statement variants render them. Not
 * rendered here either, for the same reason as invoice's schema gap (see
 * invoice-1-layout-preview.tsx).
 */
const PAGE_STYLE: React.CSSProperties = {
  width: "210mm",
  margin: "0 auto",
  padding: "14mm 13mm 15mm",
};

export const Statement1LayoutPreview = ({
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

  const hasLoads = loads.length > 0;
  const hasPays = pays.length > 0;
  const hasCharges = charges.length > 0;

  return (
    <div className="statement-1-layout-scope" aria-label={`Statement preview ${template.name}`}>
      <style dangerouslySetInnerHTML={{ __html: STATEMENT_1_LAYOUT_STYLES }} />
      <div style={PAGE_STYLE}>
        {/* ============ header ============ */}
        <table className="lay hdr">
          <tbody>
            <tr>
              <td>
                {f.show_logo && m.company.logo_url ? (
                  <img className={ph("show_logo", "logo")} src={m.company.logo_url} alt="" />
                ) : null}
                <div className="doc-title">{m.doc_title}</div>
                <div className="co-name">{m.company.name}</div>
              </td>
              <td className="hdr-r">
                <table className="meta">
                  <tbody>
                    <tr>
                      <td className="mk">Statement</td>
                      <td className="mv">{m.statement.number}</td>
                    </tr>
                    <tr>
                      <td className="mk">Period</td>
                      <td className="mv">{m.statement.period}</td>
                    </tr>
                    {m.statement.run_reference ? (
                      <tr>
                        <td className="mk">Payroll run</td>
                        <td className="mv">{m.statement.run_reference}</td>
                      </tr>
                    ) : null}
                    <tr>
                      <td className="mk">Issued</td>
                      <td className="mv">{m.generated_at}</td>
                    </tr>
                    {f.show_status_badge ? (
                      <tr className={ph("show_status_badge")}>
                        <td className="mk">Status</td>
                        <td className="mv">
                          <span className="status">{m.statement.status}</span>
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

        {/* ============ payer / driver ============ */}
        <table className="parties">
          <tbody>
            <tr>
              <td>
                <div className="party-hd">Payer</div>
                <div className="party-bd">
                  <div className="name">{m.company.name}</div>
                  <div dangerouslySetInnerHTML={{ __html: m.company.address_html }} />
                  <div className="muted">
                    {m.company.phone}
                    {m.company.phone && m.company.email ? " · " : null}
                    {m.company.email}
                  </div>
                </div>
              </td>
              <td>
                <div className="party-hd">Driver</div>
                <div className="party-bd">
                  <div className="name">{m.driver.name}</div>
                  {/* BAC-408: phone · secondary_phone · email, absent parts
                      omitted and the separators collapse with them. */}
                  <div className="muted">
                    {[m.driver.phone, m.driver.secondary_phone, m.driver.email]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  {f.show_driver_contract ? (
                    <div className={ph("show_driver_contract", "muted")}>
                      Default contract: {m.statement.contract_type}
                      {m.statement.rate ? ` · Rate: ${m.statement.rate}` : null}
                    </div>
                  ) : null}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* ============ summary ============ */}
        <table className="summary">
          <tbody>
            <tr>
              <td>
                <table className="sum-in">
                  <caption>Earnings</caption>
                  <tbody>
                    <tr>
                      <td>Load pay</td>
                      <td className="num">{m.totals.trip_gross}</td>
                    </tr>
                    <tr className="alt">
                      <td>Additional pay</td>
                      <td className="num">{m.totals.pays}</td>
                    </tr>
                    <tr className="tot">
                      <td>Gross</td>
                      <td className="num">{m.totals.gross}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
              <td className="gap" />
              <td>
                <table className="sum-in">
                  <caption>Activity &amp; charges</caption>
                  <tbody>
                    <tr>
                      <td>Trips</td>
                      <td className="num">{m.totals.trips}</td>
                    </tr>
                    <tr className="alt">
                      <td>Miles</td>
                      <td className="num">{m.totals.miles}</td>
                    </tr>
                    <tr className="tot">
                      <td>Charges</td>
                      <td className="num neg">({m.totals.charges})</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>

        {/* ============ loads ============ */}
        {f.show_loads ? (
          <div className={ph("show_loads")}>
            <div className="section-bar">Loads / Trips</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "12%" }}>Load</th>
                  <th style={{ width: "16%" }}>PU</th>
                  <th style={{ width: "16%" }}>DEL</th>
                  <th style={{ width: "21%" }}>Contract / rate</th>
                  {cols.show_split_miles ? (
                    <>
                      <th className="num">Loaded</th>
                      <th className="num">Empty</th>
                    </>
                  ) : null}
                  {cols.show_total_miles ? <th className="num">Total mi</th> : null}
                  {cols.show_gross ? <th className="num">Gross</th> : null}
                  <th className="num" style={{ width: "15%" }}>
                    Driver pay
                  </th>
                </tr>
              </thead>
              <tbody>
                {hasLoads ? (
                  <>
                    {loads.map((l, idx) => {
                      const lContract = l.contract_type ?? m.statement.contract_type;
                      const lRate = l.rate ?? m.statement.rate;
                      return (
                        <tr key={idx}>
                          <td>
                            <strong>{l.load_number}</strong>
                            {l.notes ? <span className="sub">{l.notes}</span> : null}
                          </td>
                          <td>
                            {l.origin}
                            {l.pickup_date ? <span className="sub">{l.pickup_date}</span> : null}
                          </td>
                          <td>
                            {l.destination}
                            {l.delivery_date ? (
                              <span className="sub">{l.delivery_date}</span>
                            ) : null}
                          </td>
                          <td>
                            {lContract ? (
                              <span className="tag">{lContract.replace(/_/g, " ")}</span>
                            ) : null}
                            {lRate ? <span className="sub rate">{lRate}</span> : null}
                            {l.rate_detail ? <span className="sub">{l.rate_detail}</span> : null}
                            {!lContract && !lRate && !l.rate_detail ? (
                              <span className="sub">—</span>
                            ) : null}
                          </td>
                          {cols.show_split_miles ? (
                            <>
                              <td className="num">{l.loaded_miles}</td>
                              <td className="num">{l.empty_miles}</td>
                            </>
                          ) : null}
                          {cols.show_total_miles ? <td className="num">{l.total_miles}</td> : null}
                          {cols.show_gross ? <td className="num">{l.gross_rate}</td> : null}
                          <td className="num">{l.driver_pay}</td>
                        </tr>
                      );
                    })}
                    <tr className="tot">
                      <td colSpan={3}>Total · {m.totals.trips} trips</td>
                      <td />
                      {cols.show_split_miles ? (
                        <>
                          <td className="num">{m.totals.loaded_miles}</td>
                          <td className="num">{m.totals.empty_miles}</td>
                        </>
                      ) : null}
                      {cols.show_total_miles ? <td className="num">{m.totals.miles}</td> : null}
                      {cols.show_gross ? <td className="num" /> : null}
                      <td className="num">{m.totals.trip_gross}</td>
                    </tr>
                  </>
                ) : (
                  <tr>
                    <td colSpan={cols.trip_col_count} className="empty">
                      No loads on this statement.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ pays ============ */}
        {f.show_pays && hasPays ? (
          <div className={ph("show_pays")}>
            <div className="section-bar">Additional pay</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "28%" }}>Type</th>
                  <th>Description</th>
                  <th className="num" style={{ width: 110 }}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {pays.map((p, idx) => (
                  <tr key={idx}>
                    <td>
                      {p.type}
                      {p.detail ? <span className="sub">{p.detail}</span> : null}
                    </td>
                    <td>{p.description}</td>
                    <td className="num">{p.amount}</td>
                  </tr>
                ))}
                <tr className="tot">
                  <td colSpan={2}>Total additional pay</td>
                  <td className="num">{m.totals.pays}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ charges ============ */}
        {f.show_charges && hasCharges ? (
          <div className={ph("show_charges")}>
            <div className="section-bar">Charges &amp; deductions</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "28%" }}>Type</th>
                  <th>Description</th>
                  <th className="num" style={{ width: 110 }}>
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody>
                {charges.map((c, idx) => (
                  <tr key={idx}>
                    <td>
                      {c.type}
                      {c.detail ? <span className="sub">{c.detail}</span> : null}
                    </td>
                    <td>
                      {c.description}
                      {c.notes ? <span className="sub">{c.notes}</span> : null}
                    </td>
                    <td className="num neg">{c.amount}</td>
                  </tr>
                ))}
                <tr className="tot">
                  <td colSpan={2}>Total charges</td>
                  <td className="num neg">{m.totals.charges}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ net payout ============ */}
        <table className="lay net">
          <tbody>
            <tr>
              <td className="lbl">Net payout</td>
              <td className="amt">{m.totals.net}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
