import { z } from "zod";

import { optionalPhoneSchema } from "@/shared/schemas";

import type {
  PayableMethod,
  PayableMethodsRead,
  PayableMethodsUpsert,
} from "@/shared/api/generated/models";

/** ACH: `form_data` with routing/account. Cash: API accepts only `{}` (no keys) — presence of row means enabled. Zelle / QuickPay as below. Legacy `quickpay_info` / `info` still load. */

export type AchPayableFormValues = { routing_number: string; account_number: string };
export type ZellePayableFormValues = { email: string; phone_number: string };
export type QuickPayPayableFormValues = { instructions: string };
export type CashPayableFormValues = { enabled: boolean };

export type PayableMethodFormValues =
  | AchPayableFormValues
  | ZellePayableFormValues
  | QuickPayPayableFormValues
  | CashPayableFormValues;

export const achPayableFormSchema = z.object({
  routing_number: z.string().trim().min(1, "Required"),
  account_number: z.string().trim().min(1, "Required"),
});

export const zellePayableFormSchema = z
  .object({
    email: z.string().trim(),
    phone_number: optionalPhoneSchema,
  })
  .superRefine((data, ctx) => {
    const hasEmail = data.email.length > 0;
    const hasPhone = data.phone_number.length > 0;
    if (hasEmail || hasPhone) return;
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: "Enter email or phone number.",
      path: ["email"],
    });
  });

export const quickPayPayableFormSchema = z.object({
  instructions: z.string().trim().min(1, "Required"),
});

export const cashPayableFormSchema = z.object({
  enabled: z.boolean(),
});

const parseResourcesRecords = (raw: unknown): Record<string, unknown>[] => {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (x): x is Record<string, unknown> => x !== null && typeof x === "object" && !Array.isArray(x),
  );
};

export const getAchPayableFormDefaults = (existing?: PayableMethodsRead): AchPayableFormValues => {
  const fdRaw = existing?.form_data;
  const fd =
    fdRaw != null && typeof fdRaw === "object" && !Array.isArray(fdRaw)
      ? (fdRaw as Record<string, unknown>)
      : {};

  const fromResources = parseResourcesRecords(fd.resources)[0];
  if (fromResources) {
    return {
      routing_number:
        typeof fromResources.routing_number === "string" ? fromResources.routing_number : "",
      account_number:
        typeof fromResources.account_number === "string" ? fromResources.account_number : "",
    };
  }

  return {
    routing_number: typeof fd.routing_number === "string" ? fd.routing_number : "",
    account_number: typeof fd.account_number === "string" ? fd.account_number : "",
  };
};

export const getZellePayableFormDefaults = (
  existing?: PayableMethodsRead,
): ZellePayableFormValues => {
  // Older saves may store `form_data` as a scalar string; generated type
  // narrows it to an object|null, so widen to `unknown` for the legacy check.
  const fdRaw: unknown = existing?.form_data;

  if (typeof fdRaw === "string") {
    return { email: fdRaw, phone_number: "" };
  }

  const fd =
    fdRaw != null && typeof fdRaw === "object" && !Array.isArray(fdRaw)
      ? (fdRaw as Record<string, unknown>)
      : {};

  let email = "";
  let phone_number = "";

  const r0 = parseResourcesRecords(fd.resources)[0];
  if (r0) {
    if (typeof r0.email === "string") email = r0.email;
    if (typeof r0.phone_number === "string") phone_number = r0.phone_number;
    else if (typeof r0.phone === "string") phone_number = r0.phone;
    if (!email && !phone_number && typeof r0.zelle_info === "string") email = r0.zelle_info;
  }

  if (typeof fd.email === "string") email = fd.email;
  if (typeof fd.phone_number === "string") phone_number = fd.phone_number;
  else if (typeof fd.phone === "string") phone_number = fd.phone;

  if (!email && !phone_number && typeof fd.zelle_info === "string") {
    email = fd.zelle_info;
  }

  return { email, phone_number };
};

export const getQuickPayPayableFormDefaults = (
  existing?: PayableMethodsRead,
): QuickPayPayableFormValues => {
  // Older saves may store `form_data` as a scalar string; generated type
  // narrows it to an object|null, so widen to `unknown` for the legacy check.
  const fdRaw: unknown = existing?.form_data;

  if (typeof fdRaw === "string") {
    return { instructions: fdRaw };
  }

  const fd =
    fdRaw != null && typeof fdRaw === "object" && !Array.isArray(fdRaw)
      ? (fdRaw as Record<string, unknown>)
      : {};

  let instructions = "";

  const r0 = parseResourcesRecords(fd.resources)[0];
  if (r0) {
    if (typeof r0.instructions === "string") instructions = r0.instructions;
    else if (typeof r0.info === "string") instructions = r0.info;
    else if (typeof r0.quickpay_info === "string") instructions = r0.quickpay_info;
  }

  if (typeof fd.instructions === "string") instructions = fd.instructions;
  else if (typeof fd.info === "string") instructions = fd.info;
  else if (typeof fd.quickpay_info === "string") instructions = fd.quickpay_info;

  return { instructions };
};

export const getCashPayableFormDefaults = (
  existing?: PayableMethodsRead,
): CashPayableFormValues => {
  const fdRaw = existing?.form_data;
  const fd =
    fdRaw != null && typeof fdRaw === "object" && !Array.isArray(fdRaw)
      ? (fdRaw as Record<string, unknown>)
      : {};

  return {
    enabled: typeof fd.enabled === "boolean" ? fd.enabled : Boolean(existing),
  };
};

export const getPayableMethodFormSchema = (method: PayableMethod) => {
  switch (method) {
    case "ACH":
      return achPayableFormSchema;
    case "Zelle":
      return zellePayableFormSchema;
    case "QuickPay":
      return quickPayPayableFormSchema;
    case "Cash":
      return cashPayableFormSchema;
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
};

export const getPayableMethodFormDefaults = (
  method: PayableMethod,
  existing?: PayableMethodsRead,
): PayableMethodFormValues => {
  switch (method) {
    case "ACH":
      return getAchPayableFormDefaults(existing);
    case "Zelle":
      return getZellePayableFormDefaults(existing);
    case "QuickPay":
      return getQuickPayPayableFormDefaults(existing);
    case "Cash":
      return getCashPayableFormDefaults(existing);
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
};

export const payableMethodFormValuesToUpsert = (
  method: PayableMethod,
  values: PayableMethodFormValues,
): PayableMethodsUpsert => {
  switch (method) {
    case "ACH": {
      const v = values as AchPayableFormValues;
      return {
        form_data: {
          routing_number: v.routing_number.trim(),
          account_number: v.account_number.trim(),
        },
      };
    }
    case "Zelle": {
      const v = values as ZellePayableFormValues;
      const email = v.email.trim();
      const phone_number = v.phone_number.trim();
      const form_data: Record<string, string> = {};
      if (email) form_data.email = email;
      if (phone_number) form_data.phone_number = phone_number;
      return { form_data };
    }
    case "QuickPay": {
      const v = values as QuickPayPayableFormValues;
      return { form_data: { instructions: v.instructions.trim() } };
    }
    case "Cash": {
      const v = values as CashPayableFormValues;
      if (!v.enabled) {
        throw new Error("payableMethodFormValuesToUpsert(Cash): use delete when disabled");
      }
      return { form_data: {} };
    }
    default: {
      const _exhaustive: never = method;
      return _exhaustive;
    }
  }
};
