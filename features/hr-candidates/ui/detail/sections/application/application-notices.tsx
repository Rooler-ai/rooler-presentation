"use client";

import type { CandidateApplication } from "../../../../model/candidate-application";
import { ApplicationNotice } from "./application-card";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * What the cards below show, when it isn't simply the signed application
 * (docs/guides/hr/04-application.md): nothing yet (`source: "empty"`), the
 * unsigned draft with its progress (`"draft"`), a newer draft the driver
 * hasn't signed (`newer_draft`), and the server's warnings on the answers
 * (an expired license or medical card, under 21) — which never block signing.
 */
export function ApplicationNotices({ application }: { application: CandidateApplication }) {
  const { source, draft_progress: progress, newer_draft: newerDraft, version } = application;

  return (
    <>
      {source === "empty" ? (
        <ApplicationNotice
          title="No application yet"
          lines={[
            "The driver hasn't started the application. Send the link from the Pipeline's Application step.",
          ]}
        />
      ) : null}
      {source === "draft" ? (
        <ApplicationNotice
          title="Not signed yet"
          lines={[
            progress
              ? `The driver is filling it in: ${progress.percent}% done, ${plural(progress.pages_left, "page")} left. These are their saved answers.`
              : "These are the driver's saved answers.",
          ]}
        />
      ) : null}
      {source === "signed" && newerDraft ? (
        <ApplicationNotice
          title="The driver is changing their application"
          lines={[
            `Version ${newerDraft.version} isn't signed yet. ${
              version ? `These are the answers of signed version ${version.version}.` : ""
            }`.trim(),
          ]}
        />
      ) : null}
      {application.warnings.length ? (
        <ApplicationNotice
          tone="warning"
          title="Check these answers"
          lines={application.warnings.map((warning) => warning.message)}
        />
      ) : null}
    </>
  );
}
