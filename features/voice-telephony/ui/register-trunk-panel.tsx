"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CompanyField, showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/shared/ui/components/sheet";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { ORGANIZATION_OWNER_LABEL } from "../model/line-owner";
import {
  registerTrunkDefaults,
  registerTrunkSchema,
  registerTrunkToRequest,
  type RegisterTrunkFormValues,
} from "../model/trunk-form-schema";
import { useRegisterTrunkMutation } from "../hooks/use-trunk-mutations";

export interface RegisterTrunkPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RegisterTrunkPanel({ isOpen, onClose }: RegisterTrunkPanelProps) {
  const registerMutation = useRegisterTrunkMutation();
  const canCreate = useCan(PERMISSIONS.VOICE_CREATE);
  const form = useForm<RegisterTrunkFormValues>({
    resolver: zodResolver(registerTrunkSchema) as unknown as Resolver<RegisterTrunkFormValues>,
    defaultValues: registerTrunkDefaults(),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  const isBusy = registerMutation.isPending || form.formState.isSubmitting;

  const handleSubmit = async (values: RegisterTrunkFormValues) => {
    try {
      await registerMutation.mutateAsync(registerTrunkToRequest(values));
      showSuccessToast("Trunk registered");
      form.reset();
      onClose();
    } catch (error) {
      showApiErrorToast(error, "Failed to register trunk");
    }
  };

  return (
    <Sheet
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="!max-w-md overflow-y-auto">
        <SheetHeader className="mt-6">
          <SheetTitle>Register SIP trunk</SheetTitle>
          <SheetDescription>
            Bring your own outbound trunk + carrier credentials. The trunk is created on the
            provider (LiveKit); auth password is encrypted at rest and never returned.
          </SheetDescription>
        </SheetHeader>
        <div className="px-4 py-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-6">
              <div className="space-y-4">
                <CompanyField
                  label="Owned by"
                  description="An organization line can be dialled from every company."
                  hideWhenSingle={false}
                  // Organization ("") stays the default even under one company;
                  // only a `?target_company=` link presets a company.
                  presetSingle={false}
                  allowNone
                  noneLabel={ORGANIZATION_OWNER_LABEL}
                />
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Name <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Bandwidth trunk" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="provider"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Provider</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="livekit">LiveKit</SelectItem>
                            <SelectItem value="vapi">VAPI</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="kind"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kind</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="outbound">Outbound</SelectItem>
                            <SelectItem value="inbound">Inbound</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="address"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        SIP address <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="sip.carrier.com" className="font-mono" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="numbers_text"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Attached numbers <span className="text-destructive">*</span>
                      </FormLabel>
                      <FormControl>
                        <Textarea
                          {...field}
                          rows={3}
                          placeholder={"+15551234567\n+15559876543"}
                          className="font-mono text-sm"
                        />
                      </FormControl>
                      <p className="text-xs text-muted-foreground">One E.164 number per line.</p>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="auth_username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Auth username</FormLabel>
                        <FormControl>
                          <Input {...field} autoComplete="off" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="auth_password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Auth password</FormLabel>
                        <FormControl>
                          <Input {...field} type="password" autoComplete="off" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose} disabled={isBusy}>
                  Cancel
                </Button>
                {canCreate ? (
                  <Button type="submit" disabled={isBusy}>
                    {isBusy ? "Registering…" : "Register trunk"}
                  </Button>
                ) : null}
              </div>
            </form>
          </Form>
        </div>
      </SheetContent>
    </Sheet>
  );
}
