"use client";

import React, { useState } from "react";
import { CirclePlus, Phone, Radio } from "lucide-react";

import { useUrlParam } from "@/shared/hooks";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";

import { PhoneNumbersTable } from "./phone-numbers-table";
import { TrunksTable } from "./trunks-table";
import { ImportTwilioNumberPanel } from "./import-twilio-number-panel";
import { RegisterTrunkPanel } from "./register-trunk-panel";

type TelephonyTab = "numbers" | "trunks";

export interface TelephonyBoardProps {
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

const TAB_PARAM = "tab";

export function TelephonyBoard(_props: TelephonyBoardProps = {}) {
  const [tabParam, setTabParam] = useUrlParam(TAB_PARAM);

  const tab: TelephonyTab = tabParam === "trunks" ? "trunks" : "numbers";

  const [importOpen, setImportOpen] = useState(false);
  const [registerOpen, setRegisterOpen] = useState(false);

  const setTab = (next: TelephonyTab) => {
    setTabParam(next === "numbers" ? null : next);
  };

  // Rendered inside the table's left-hand toolbar slot. Both TabsContent get
  // the same node — only the visible tab actually mounts it, so no duplication
  // at runtime.
  const tabsSlot = (
    <TabsList>
      <TabsTrigger value="numbers" className="gap-2">
        <Phone className="h-3.5 w-3.5" />
        Phone numbers
      </TabsTrigger>
      <TabsTrigger value="trunks" className="gap-2">
        <Radio className="h-3.5 w-3.5" />
        SIP trunks
      </TabsTrigger>
    </TabsList>
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col gap-3">
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as TelephonyTab)}
        className="flex min-h-0 flex-1 flex-col"
      >
        <TabsContent value="numbers" className="flex min-h-0 flex-1 flex-col">
          <PhoneNumbersTable
            toolbarLeft={tabsSlot}
            actions={
              <Can permission={PERMISSIONS.VOICE_CREATE}>
                <Button className="h-8 cursor-pointer" onClick={() => setImportOpen(true)}>
                  <CirclePlus className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Import Twilio number</span>
                  <span className="sm:hidden">Import</span>
                </Button>
              </Can>
            }
          />
        </TabsContent>
        <TabsContent value="trunks" className="flex min-h-0 flex-1 flex-col">
          <TrunksTable
            toolbarLeft={tabsSlot}
            actions={
              <Can permission={PERMISSIONS.VOICE_CREATE}>
                <Button className="h-8 cursor-pointer" onClick={() => setRegisterOpen(true)}>
                  <CirclePlus className="mr-2 h-4 w-4" />
                  <span className="hidden sm:inline">Register trunk</span>
                  <span className="sm:hidden">Register</span>
                </Button>
              </Can>
            }
          />
        </TabsContent>
      </Tabs>

      <ImportTwilioNumberPanel isOpen={importOpen} onClose={() => setImportOpen(false)} />
      <RegisterTrunkPanel isOpen={registerOpen} onClose={() => setRegisterOpen(false)} />
    </div>
  );
}

export default React.memo(TelephonyBoard);
