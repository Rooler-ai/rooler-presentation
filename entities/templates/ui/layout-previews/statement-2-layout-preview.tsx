/* eslint-disable @next/next/no-img-element */
"use client";

import type { TemplatePreviewProps } from "../../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../../lib/invoice-preview-highlight-cn";

import { STATEMENT_2_LAYOUT_STYLES } from "./statement-2-layout-preview.styles";
import {
  MOCK_STATEMENT_COLUMNS as cols,
  MOCK_STATEMENT_CONTEXT as m,
  MOCK_STATEMENT_LOADS as loads,
  MOCK_STATEMENT_PAYS as pays,
  MOCK_STATEMENT_CHARGES as charges,
} from "./statement-layout-preview-mocks";

/**
 * Literal port of `jinja_templates/acc/statement/statement_2.html`
 * ("Compact" — driver-first header, 3-column figures strip). See
 * statement-1's doc comment for the schema-gap note.
 */
const PAGE_STYLE: React.CSSProperties = {
  width: "210mm",
  margin: "0 auto",
  padding: "14mm 13mm 15mm",
};

export const Statement2LayoutPreview = ({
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
    <div className="statement-2-layout-scope" aria-label={`Statement preview ${template.name}`}>
      <style dangerouslySetInnerHTML={{ __html: STATEMENT_2_LAYOUT_STYLES }} />
      <div style={PAGE_STYLE}>
        {/* ============ header ============ */}
        <table className="lay hdr">
          <tbody>
            <tr>
              <td>
                <div className="doc-kicker">{m.doc_title}</div>
                <div className="driver-name">{m.driver.name}</div>
                {/* BAC-408: email · phone · secondary_phone, collapsing
                    separators around absent parts. */}
                <div className="muted">
                  {[m.driver.email, m.driver.phone, m.driver.secondary_phone]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
                {f.show_driver_contract ? (
                  <div className={ph("show_driver_contract", "muted")}>
                    {m.statement.contract_type}
                    {m.statement.rate ? ` · ${m.statement.rate}` : null}
                  </div>
                ) : null}
                {f.show_status_badge ? (
                  <span className={ph("show_status_badge", "chip")}>{m.statement.status}</span>
                ) : null}
              </td>
              <td className="hdr-r">
                {f.show_logo && m.company.logo_url ? (
                  <div className={ph("show_logo")}>
                    <img className="logo" src={m.company.logo_url} alt="" />
                  </div>
                ) : null}
                <div className="co">{m.company.name}</div>
                <div
                  className="muted"
                  dangerouslySetInnerHTML={{ __html: m.company.address_html }}
                />
                <div className="muted">
                  {m.company.phone}
                  {m.company.phone && m.company.email ? " · " : null}
                  {m.company.email}
                </div>
              </td>
            </tr>
          </tbody>
        </table>

        {/* ============ figures strip ============ */}
        <table className="strip">
          <tbody>
            <tr>
              <td className="narrow">
                <table className="kv">
                  <tbody>
                    <tr>
                      <td className="k">Statement</td>
                      <td className="v">{m.statement.number}</td>
                    </tr>
                    {m.statement.run_reference ? (
                      <tr>
                        <td className="k">Payroll run</td>
                        <td className="v">{m.statement.run_reference}</td>
                      </tr>
                    ) : null}
                    <tr>
                      <td className="k">Period</td>
                      <td className="v">{m.statement.period}</td>
                    </tr>
                    <tr>
                      <td className="k">Issued</td>
                      <td className="v">{m.generated_at}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
              <td>
                <table className="kv">
                  <tbody>
                    <tr>
                      <td className="k">Total trips</td>
                      <td className="v">{m.totals.trips}</td>
                    </tr>
                    <tr>
                      <td className="k">Total miles</td>
                      <td className="v">{m.totals.miles}</td>
                    </tr>
                    <tr>
                      <td className="k">Load pay</td>
                      <td className="v">{m.totals.trip_gross}</td>
                    </tr>
                    <tr>
                      <td className="k">Additional pay</td>
                      <td className="v">{m.totals.pays}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
              <td>
                <table className="kv">
                  <tbody>
                    <tr>
                      <td className="k">Gross</td>
                      <td className="v">{m.totals.gross}</td>
                    </tr>
                    <tr>
                      <td className="k neg">Charges</td>
                      <td className="v neg">({m.totals.charges})</td>
                    </tr>
                    <tr className="big">
                      <td className="k">Payout</td>
                      <td className="v">{m.totals.net}</td>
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
            <div className="section-title">Trips</div>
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
                      <td colSpan={3}>Totals</td>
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
            <div className="section-title">Additional pay</div>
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
                  <td colSpan={2}>Totals</td>
                  <td className="num">{m.totals.pays}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ charges ============ */}
        {f.show_charges && hasCharges ? (
          <div className={ph("show_charges")}>
            <div className="section-title">Charges &amp; deductions</div>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: "28%" }}>Type</th>
                  <th>Description</th>
                  <th className="num" style={{ width: 110 }}>
                    Charge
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
                  <td colSpan={2}>Totals</td>
                  <td className="num neg">{m.totals.charges}</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ payout ============ */}
        <table className="lay payout">
          <tbody>
            <tr>
              <td className="lbl">
                Net payout
                <span className="sub">
                  {m.totals.gross} gross less {m.totals.charges} charges · {m.totals.trips} trips ·{" "}
                  {m.totals.miles} mi
                </span>
              </td>
              <td className="amt">{m.totals.net}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
