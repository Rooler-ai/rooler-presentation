const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

type Numeric = string | number | null | undefined;

/** The backend sends decimals as strings; a derived figure is already a number. `null` for nothing / unparsable. */
const toNumber = (value: Numeric): number | null => {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isNaN(num) ? null : num;
};

export const formatMoney = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : usdFormatter.format(num);
};

export const formatGallons = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : `${num.toLocaleString("en-US", { maximumFractionDigits: 2 })} gal`;
};

export const formatMiles = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : num.toLocaleString("en-US", { maximumFractionDigits: 0 });
};

/** A count — purchases, jurisdictions. */
export const formatCount = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : num.toLocaleString("en-US", { maximumFractionDigits: 0 });
};

/** "32.5%" of a 0–100 share; `—` when there is nothing to take a share of. */
export const formatSharePct = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : `${num.toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
};

/** "$3.69/gal" — the price paid, three decimals as fuel is priced. */
export const formatPricePerGallon = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : `$${num.toFixed(3)}/gal`;
};

/** "6.5 mpg" */
export const formatMpg = (value: Numeric): string => {
  const num = toNumber(value);
  return num === null ? "—" : `${num.toLocaleString("en-US", { maximumFractionDigits: 1 })} mpg`;
};
