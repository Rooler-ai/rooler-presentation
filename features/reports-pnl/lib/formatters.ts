const usdFormatter = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export const formatMoney = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isNaN(num) ? value : usdFormatter.format(num);
};

export const formatMiles = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isNaN(num)
    ? value
    : `${num.toLocaleString("en-US", { maximumFractionDigits: 0 })} mi`;
};

export const formatRpm = (value: string | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  const num = Number(value);
  return Number.isNaN(num) ? value : `$${num.toFixed(2)}`;
};
