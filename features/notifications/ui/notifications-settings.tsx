"use client";

import { useId, useState, type ReactNode } from "react";

import { ReportingBoundary } from "@/shared/ui";
import { Switch } from "@/shared/ui/components/switch";
import { SettingRow, SettingsPageHeader, SettingsSection } from "@/shared/ui/settings-page";

/**
 * Account settings › Notifications: one section of switches. Marketing emails is
 * a local toggle; security alerts and application notifications are always on.
 * `children` are rows another slice adds after these (the Rooler bot's switch,
 * composed by the route) — render each as a `SettingRow` so it joins the card.
 */
export function NotificationsSettings({
  children,
}: {
  /** Rows another slice adds after these, composed by the route (the Rooler bot's switch). */
  children?: ReactNode;
}) {
  const id = useId();
  const [marketingEmails, setMarketingEmails] = useState(true);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="Notifications"
        description="Manage how you receive updates and communications."
      />

      <ReportingBoundary name="notification-preferences" variant="compact">
        <SettingsSection id="notification-preferences" title="Notification preferences">
          <SettingRow
            label="Marketing emails"
            description="Receive updates about new features, product announcements, and special offers"
            htmlFor={`${id}-marketing-emails`}
            control={
              <Switch
                id={`${id}-marketing-emails`}
                size="lg"
                checked={marketingEmails}
                onCheckedChange={setMarketingEmails}
              />
            }
          />
          <SettingRow
            label="Security alerts"
            description="Important notifications about your account security, login activity, and password changes (always enabled)"
            htmlFor={`${id}-security-emails`}
            control={<Switch id={`${id}-security-emails`} size="lg" checked disabled />}
          />
          <SettingRow
            label="Application notifications"
            description="Stay informed about task assignments, dispatch updates, fleet alerts, and team activity (always enabled)"
            htmlFor={`${id}-app-notifications`}
            control={<Switch id={`${id}-app-notifications`} size="lg" checked disabled />}
          />
          {children}
        </SettingsSection>
      </ReportingBoundary>
    </div>
  );
}
