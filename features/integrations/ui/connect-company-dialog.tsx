"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { companyUuidSchema } from "@/shared/tenancy";
import { CompanyField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";

import type { ProviderRead } from "../api/integrations-requests";

const schema = z.object({ company_uuid: companyUuidSchema(true) });
type Values = z.infer<typeof schema>;

interface ConnectCompanyDialogProps {
  /** The provider about to be connected; `null` closes the dialog. */
  provider: ProviderRead | null;
  onPick: (provider: ProviderRead, companyUuid: string) => void;
  onOpenChange: (open: boolean) => void;
}

/**
 * The one question a hosted (Nango) company connect has to ask under several
 * selected companies: which company the connection belongs to. The
 * credentials dialog carries the same field inline; a hosted flow has no form
 * of its own, so it gets this step before the consent window opens. Not shown
 * when `companyPickRequired` is false — one company resolves on its own.
 */
export function ConnectCompanyDialog({
  provider,
  onPick,
  onOpenChange,
}: ConnectCompanyDialogProps) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { company_uuid: "" },
  });

  // A fresh pick per provider: the previous choice must not carry over.
  useEffect(() => {
    if (provider) form.reset({ company_uuid: "" });
  }, [provider, form]);

  if (!provider) return null;

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Connect {provider.display_name}</DialogTitle>
          <DialogDescription>
            A company connection belongs to one company. Choose which one this{" "}
            {provider.display_name} account is for.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            id="connect-company-form"
            onSubmit={form.handleSubmit((values) => onPick(provider, values.company_uuid))}
            className="space-y-4"
            noValidate
          >
            {/* Always visible here: the dialog only opens when no single company resolves. */}
            <CompanyField hideWhenSingle={false} />
          </form>
        </Form>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form="connect-company-form">
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
