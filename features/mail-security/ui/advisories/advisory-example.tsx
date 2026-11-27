import type { MailSecurityAdvisoryExample } from "@/shared/api/generated/models";
import { SettingsSection } from "@/shared/ui/settings-page";

import { FlaggedMessage } from "../flagged-message";

/** True when the example has anything to show. */
export const hasAdvisoryExample = (example: MailSecurityAdvisoryExample | null | undefined) =>
  Boolean(
    example &&
    (example.subject ||
      example.sender_name ||
      example.sender_domain ||
      example.links?.length ||
      example.reasons?.length),
  );

/**
 * "What it looked like": the example message — subject, sender, the defanged
 * domain and links (as text, never clickable) and why it was flagged.
 */
export function AdvisoryExample({ example }: { example: MailSecurityAdvisoryExample }) {
  return (
    <SettingsSection
      id="advisory-example"
      title="What it looked like"
      description="An example of the message. Its links are shown as text and cannot be opened."
      bodyClassName="p-4"
    >
      <FlaggedMessage
        subject={example.subject}
        senderName={example.sender_name}
        senderDomain={example.sender_domain}
        links={example.links}
        reasons={example.reasons}
      />
    </SettingsSection>
  );
}
