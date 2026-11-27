import {
  eSignRemindEsignPackage,
  eSignSyncEsignPackage,
  eSignVoidEsignPackage,
} from "@/shared/api/generated/e-sign/e-sign";
import {
  hrHiringSignaturesCountersignLink,
  hrHiringSignaturesDownloadSignedCopies,
  hrHiringSignaturesDriverSigningLink,
  hrHiringSignaturesRemindSignaturePackage,
  hrHiringSignaturesResendSignaturePackage,
  hrHiringSignaturesVoidSignaturePackage,
} from "@/shared/api/generated/hr-hiring-signatures/hr-hiring-signatures";
import type { SignaturePackageResend } from "@/shared/api/generated/models";
import { readBlobErrorBody } from "@/shared/lib";
import { saveObjectUrl } from "@/shared/lib/download-file";
import { companyRequestOptions } from "@/shared/tenancy";

import type { EsignActionRoute } from "../model/actions";

/*
 * One caller per package action, switching on the route `resolveEsignActions`
 * picked. Each throws what its request threw — wrap them in a `useMutation`
 * with `showApiErrorToast`, then invalidate `esignKeys.all(scopeKey)`.
 *
 * `companyUuid` — the row's `company.uuid`. The boards span the selected
 * companies, but every one-package route stays one company (doc 12 §2.22):
 * under several selected the request is pinned to the row's company through
 * `companyRequestOptions`; under one it changes nothing.
 */

/**
 * Remind: hiring texts and emails the driver (once a day — 429 "Reminded
 * today…"); the module has Documenso email the link again. `delivery` holds
 * hiring's plain-text lines ("sms: sent", "email: queued for 8 AM"), empty for
 * the module.
 */
export async function remindEsignPackage(
  route: EsignActionRoute,
  packageUuid: string,
  companyUuid?: string | null,
): Promise<{ delivery: string[] }> {
  const options = companyRequestOptions(companyUuid);
  if (route === "hiring") {
    const { delivery } = await hrHiringSignaturesRemindSignaturePackage(packageUuid, options);
    return { delivery };
  }
  await eSignRemindEsignPackage(packageUuid, options);
  return { delivery: [] };
}

/** Void an open package (`reason` optional, max 500). The signing links stop working. */
export async function voidEsignPackage(
  route: EsignActionRoute,
  packageUuid: string,
  reason?: string | null,
  companyUuid?: string | null,
): Promise<void> {
  const body = reason ? { reason } : {};
  const options = companyRequestOptions(companyUuid);
  if (route === "hiring") await hrHiringSignaturesVoidSignaturePackage(packageUuid, body, options);
  else await eSignVoidEsignPackage(packageUuid, body, options);
}

/** Read the envelope back from Documenso now (module route, any owner). */
export async function syncEsignPackage(
  packageUuid: string,
  companyUuid?: string | null,
): Promise<void> {
  await eSignSyncEsignPackage(packageUuid, companyRequestOptions(companyUuid));
}

/**
 * Hiring only. `{ email }` = "Resend to new email"; `{ after_decline: true }`
 * = "Fix the lease and resend". The backend answers with the NEW package.
 */
export async function resendEsignPackage(
  packageUuid: string,
  body: SignaturePackageResend,
  companyUuid?: string | null,
): Promise<void> {
  await hrHiringSignaturesResendSignaturePackage(
    packageUuid,
    body,
    companyRequestOptions(companyUuid),
  );
}

/** Hiring only. "Copy signing link": the driver's Documenso URL. */
export async function fetchEsignSigningLink(
  packageUuid: string,
  companyUuid?: string | null,
): Promise<string> {
  const { url } = await hrHiringSignaturesDriverSigningLink(
    packageUuid,
    companyRequestOptions(companyUuid),
  );
  return url;
}

/**
 * Hiring only. "Countersign the lease": opens the carrier signer's Documenso
 * page in a new tab. Call it straight from the click — the tab opens before
 * the request, or the browser blocks it as a popup.
 */
export async function openEsignCountersignLink(
  packageUuid: string,
  companyUuid?: string | null,
): Promise<void> {
  const tab = window.open("", "_blank");
  if (tab) tab.opener = null;
  try {
    const { url } = await hrHiringSignaturesCountersignLink(
      packageUuid,
      companyRequestOptions(companyUuid),
    );
    if (tab) tab.location.href = url;
    else window.location.assign(url);
  } catch (error) {
    tab?.close();
    throw error;
  }
}

/** Hiring only. "Download signed copies": the zip of every signed copy plus the certificate. */
export async function downloadEsignSignedCopies(
  packageUuid: string,
  filename: string,
  companyUuid?: string | null,
): Promise<void> {
  let blob: Blob;
  try {
    blob = (await hrHiringSignaturesDownloadSignedCopies(packageUuid, {
      responseType: "blob",
      ...companyRequestOptions(companyUuid),
    })) as unknown as Blob;
  } catch (error) {
    await readBlobErrorBody(error);
    throw error;
  }
  const url = URL.createObjectURL(blob);
  try {
    saveObjectUrl(url, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
