"use client";

import { useState, type ReactNode } from "react";

import { PillTabs } from "@/shared/ui";

type Assistant = "claude" | "chatgpt";

const TAB_ITEMS = [
  { value: "claude", label: "Claude" },
  { value: "chatgpt", label: "ChatGPT" },
] as const;

const B = ({ children }: { children: ReactNode }) => (
  <strong className="font-medium text-label">{children}</strong>
);

const Note = ({ children }: { children: ReactNode }) => (
  <span className="mt-0.5 block text-xs leading-[18px] text-label-tertiary">{children}</span>
);

const CLAUDE_STEPS: ReactNode[] = [
  <>
    In Claude, open <B>Settings → Connectors</B> and choose <B>Add custom connector</B>.
    <Note>
      (Team/Enterprise: an owner adds it once under the organization&apos;s connector settings, then
      everyone clicks <B>Connect</B>.)
    </Note>
  </>,
  <>Name it &quot;Rooler&quot; and paste the URL.</>,
  <>
    Click <B>Connect</B> and sign in with your Rooler account. Choose your organization if asked.
  </>,
  <>In a chat, try: &quot;List my companies in Rooler.&quot;</>,
];

const CHATGPT_STEPS: ReactNode[] = [
  <>
    In ChatGPT, open <B>Settings → Apps → Advanced settings</B> and turn on <B>Developer mode</B>.
    <Note>(Business/Enterprise: a workspace admin may need to add it for you.)</Note>
  </>,
  <>
    <B>Create app</B>: name &quot;Rooler&quot;, paste the URL, authentication <B>OAuth</B>.
  </>,
  <>Sign in with your Rooler account. Choose your organization if asked.</>,
  <>In a chat, try: &quot;Using Rooler, which loads are in transit today?&quot;</>,
];

/**
 * How to add Rooler as a connector (spec §4.2): Claude | ChatGPT tabs over the
 * numbered steps, then the small footnote. Content only — shared by the member
 * card and the admin page's "How to connect".
 */
export function ExternalConnectorSteps() {
  const [tab, setTab] = useState<Assistant>("claude");
  const steps = tab === "claude" ? CLAUDE_STEPS : CHATGPT_STEPS;
  return (
    <div className="flex flex-col gap-3">
      <PillTabs
        items={TAB_ITEMS}
        value={tab}
        onChange={setTab}
        ariaLabel="Assistant"
        className="self-start"
      />
      <ol className="flex flex-col gap-2.5">
        {steps.map((step, index) => (
          <li key={index} className="flex gap-2.5 text-sm leading-5 text-label-secondary">
            <span
              aria-hidden="true"
              className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-xs font-medium text-label"
            >
              {index + 1}
            </span>
            <span className="min-w-0">{step}</span>
          </li>
        ))}
      </ol>
      <p className="text-xs leading-[18px] text-label-tertiary">
        ChatGPT and Claude ask before every change. Your plan in ChatGPT or Claude must allow custom
        connectors. Menu names in ChatGPT and Claude change from time to time.
      </p>
    </div>
  );
}
