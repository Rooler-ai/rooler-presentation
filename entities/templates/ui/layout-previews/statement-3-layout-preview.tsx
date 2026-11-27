/* eslint-disable @next/next/no-img-element */
"use client";

import type { TemplatePreviewProps } from "../../model/template-registry";
import { resolveInvoicePreviewSchemaAndFlags } from "../../lib/resolve-invoice-preview-schema-and-flags";
import { invoicePreviewHighlightCn } from "../../lib/invoice-preview-highlight-cn";

import { STATEMENT_3_LAYOUT_STYLES } from "./statement-3-layout-preview.styles";
import {
  MOCK_STATEMENT_COLUMNS as cols,
  MOCK_STATEMENT_CONTEXT as m,
  MOCK_STATEMENT_LOADS as loads,
  MOCK_STATEMENT_PAYS as pays,
  MOCK_STATEMENT_CHARGES as charges,
} from "./statement-layout-preview-mocks";

/**
 * Literal port of `jinja_templates/acc/statement/statement_3.html`
 * ("Detailed / Mono" — boxed facts grid, always-visible ledger breakdown).
 * The ledger (load pay / additional pay / gross / charges / net) is
 * unconditional in the source — not gated by `show_totals_breakdown` either,
 * same as statement-1/2. See statement-1's doc comment for the schema-gap
 * note.
 */
const PAGE_STYLE: React.CSSProperties = {
  width: "210mm",
  margin: "0 auto",
  padding: "14mm 13mm 15mm",
};

export const Statement3LayoutPreview = ({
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
    <div className="statement-3-layout-scope" aria-label={`Statement preview ${template.name}`}>
      <style dangerouslySetInnerHTML={{ __html: STATEMENT_3_LAYOUT_STYLES }} />
      <div style={PAGE_STYLE}>
        {/* ============ header ============ */}
        <div className="top">
          <table className="lay">
            <tbody>
              <tr>
                <td>
                  {f.show_logo && m.company.logo_url ? (
                    <div className={ph("show_logo")}>
                      <img className="logo" src={m.company.logo_url} alt="" />
                    </div>
                  ) : null}
                  <div className="title">{m.doc_title}</div>
                  <div className="co">{m.company.name}</div>
                  <div
                    className="muted"
                    dangerouslySetInnerHTML={{ __html: m.company.address_html }}
                  />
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
                            <span className="stamp">{m.statement.status}</span>
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* ============ facts ============ */}
        <table className="facts">
          <tbody>
            <tr>
              <td>
                <div className="k">Driver</div>
                <div className="v">{m.driver.name}</div>
                {m.driver.email ? <div className="muted">{m.driver.email}</div> : null}
                {/* BAC-408: this layout prints phones only when a secondary
                    exists — the primary unconditionally would have changed
                    existing statements (backend keeps them byte-identical). */}
                {m.driver.secondary_phone ? (
                  <div className="muted">
                    {[m.driver.phone, m.driver.secondary_phone].filter(Boolean).join(" · ")}
                  </div>
                ) : null}
              </td>
              <td>
                <div className="k">Default contract</div>
                {f.show_driver_contract ? (
                  <div className={ph("show_driver_contract")}>
                    <div className="v">{m.statement.contract_type}</div>
                    {m.statement.rate ? <div className="muted">Rate {m.statement.rate}</div> : null}
                  </div>
                ) : (
                  <div className="v">—</div>
                )}
              </td>
              <td>
                <div className="k">Trips / miles</div>
                <div className="v">
                  {m.totals.trips} · {m.totals.miles} mi
                </div>
              </td>
              <td>
                <div className="k">Net payout</div>
                <div className="v">{m.totals.net}</div>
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
                  <th className="num" style={{ width: 105 }}>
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
                  <td colSpan={2}>Total</td>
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
                  <th className="num" style={{ width: 105 }}>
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
                    <td className="num">({c.amount})</td>
                  </tr>
                ))}
                <tr className="tot">
                  <td colSpan={2}>Total</td>
                  <td className="num">({m.totals.charges})</td>
                </tr>
              </tbody>
            </table>
          </div>
        ) : null}

        {/* ============ ledger ============ */}
        <table className="ledger">
          <tbody>
            <tr>
              <td>Load pay</td>
              <td className="num">{m.totals.trip_gross}</td>
            </tr>
            <tr>
              <td>Additional pay</td>
              <td className="num">{m.totals.pays}</td>
            </tr>
            <tr className="rule strong">
              <td>Gross</td>
              <td className="num">{m.totals.gross}</td>
            </tr>
            <tr className="rule strong">
              <td>Charges</td>
              <td className="num">({m.totals.charges})</td>
            </tr>
            <tr className="net">
              <td>Net payout</td>
              <td className="num">{m.totals.net}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
