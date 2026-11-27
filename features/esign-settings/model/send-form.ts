import { z } from "zod";

import type { EsignFormRead, EsignSend, EsignTemplateRead } from "@/shared/api/generated/models";

/** Who a document or package goes to (Figma 6452:120921's switch). */
export const ESIGN_SEND_TO = ["driver", "candidate", "email"] as const;
export type EsignSendTo = (typeof ESIGN_SEND_TO)[number];

export const ESIGN_SEND_TO_LABELS: Record<EsignSendTo, string> = {
  driver: "Driver",
  candidate: "Candidate",
  email: "Email",
};

/** What goes out: the documents checked on the Documents tab, or a whole package (its row's send button). */
export type EsignSendTarget =
  | { kind: "documents"; formUuids: string[] }
  | { kind: "package"; templateUuid: string; name: string };

/** The carrier's key in a document's `signers`: `["driver"]`, or `["driver", "carrier"]` when you countersign. */
export const CARRIER_SIGNER = "carrier";

/**
 * Whether the send needs a countersigner: a checked document the carrier
 * signs too, or a package holding one. `POST /esign/send` refuses such a send
 * without `countersigner_user_uuid` (422), so the dialog asks for one only
 * then — the frame has no such field.
 */
export function esignSendNeedsCountersigner(
  target: EsignSendTarget,
  forms: ReadonlyArray<EsignFormRead>,
  templates: ReadonlyArray<EsignTemplateRead>,
): boolean {
  const formsByUuid = new Map(forms.map((form) => [form.uuid, form]));
  const carrierSigns = (formUuid: string) =>
    formsByUuid.get(formUuid)?.signers.includes(CARRIER_SIGNER) ?? false;
  if (target.kind === "documents") return target.formUuids.some(carrierSigns);
  const template = templates.find((t) => t.uuid === target.templateUuid);
  // A built package's documents carry `form_uuid`; a mapped template's carry `signers` of their own.
  return (template?.documents ?? []).some(
    (doc) =>
      (Array.isArray(doc.signers) && doc.signers.includes(CARRIER_SIGNER)) ||
      (typeof doc.form_uuid === "string" && carrierSigns(doc.form_uuid)),
  );
}

/**
 * The send dialog: one recipient, picked by the switch — only that one is
 * checked; a countersigner when the documents call for one.
 */
export const esignSendSchema = ({ countersigner = false }: { countersigner?: boolean } = {}) =>
  z
    .object({
      to: z.enum(ESIGN_SEND_TO),
      driverUuid: z.string(),
      candidateUuid: z.string(),
      email: z.string().trim(),
      countersignerUserUuid: z.string(),
    })
    .superRefine((values, ctx) => {
      if (values.to === "driver" && !values.driverUuid) {
        ctx.addIssue({ code: "custom", path: ["driverUuid"], message: "Pick a driver" });
      }
      if (values.to === "candidate" && !values.candidateUuid) {
        ctx.addIssue({ code: "custom", path: ["candidateUuid"], message: "Pick a candidate" });
      }
      if (values.to === "email" && !z.email().safeParse(values.email).success) {
        ctx.addIssue({ code: "custom", path: ["email"], message: "Enter an email address" });
      }
      if (countersigner && !values.countersignerUserUuid) {
        ctx.addIssue({
          code: "custom",
          path: ["countersignerUserUuid"],
          message: "Pick who signs for the carrier",
        });
      }
    });
export type EsignSendValues = z.infer<ReturnType<typeof esignSendSchema>>;

export const ESIGN_SEND_DEFAULTS: EsignSendValues = {
  to: "driver",
  driverUuid: "",
  candidateUuid: "",
  email: "",
  countersignerUserUuid: "",
};

/**
 * The `POST /esign/send` body (BAC-511): the checked documents as `form_uuids`
 * or the package as `template_uuid`, the one recipient the switch picked, the
 * countersigner when one was picked. No `name` with an email — the frame has
 * no field for it, so the board labels the package by the email until the
 * signer's name comes back from Documenso.
 */
export function esignSendBody(values: EsignSendValues, target: EsignSendTarget): EsignSend {
  const recipient: Pick<EsignSend, "driver_uuid" | "candidate_uuid" | "email"> =
    values.to === "driver"
      ? { driver_uuid: values.driverUuid }
      : values.to === "candidate"
        ? { candidate_uuid: values.candidateUuid }
        : { email: values.email };
  return {
    ...(target.kind === "documents"
      ? { form_uuids: target.formUuids }
      : { template_uuid: target.templateUuid }),
    to: values.to,
    ...recipient,
    ...(values.countersignerUserUuid
      ? { countersigner_user_uuid: values.countersignerUserUuid }
      : {}),
  };
}

/** "Sent to Sam Hale." — the owner as the board names it (the signer's name, else the email). */
export const esignSentToast = (
  sent: { owner_label?: string | null; sent_to_email?: string | null },
  values: Pick<EsignSendValues, "email">,
): string =>
  `Sent to ${sent.owner_label || sent.sent_to_email || values.email || "the recipient"}.`;

/** The dialog's title: "Send document" / "Send 2 documents" / "Send package". */
export function esignSendTitle(target: { kind: "documents"; count: number } | { kind: "package" }) {
  if (target.kind === "package") return "Send package";
  return target.count > 1 ? `Send ${target.count} documents` : "Send document";
}
