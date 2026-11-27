"use client";

import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import type { ImportEmailRuleRead } from "@/shared/api/generated/models";
import { breadcrumb, httpStatusOf } from "@/shared/lib";
import { useSingleCompanyId } from "@/shared/tenancy";
import { CompanyField, setCompanyChoiceError } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";

import { KIND_LABELS } from "../../lib/kind-labels";
import { useImportSchemaQuery } from "../../hooks/use-imports";
import {
  useCreateEmailRuleMutation,
  useUpdateEmailRuleMutation,
} from "../../hooks/use-email-rules";
import {
  EMAIL_RULE_KINDS,
  emailRuleFormSchema,
  emailRuleFormValuesToCreate,
  emailRuleFormValuesToUpdate,
  emailRuleToFormValues,
  type EmailRuleFormValues,
} from "./email-rule-form-schema";

export interface EmailRuleFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set, the dialog edits this rule; otherwise it creates a new one. */
  rule?: ImportEmailRuleRead | null;
}

/**
 * Shared create/edit dialog for email watch rules — one form, mode switched by
 * the presence of `rule`. Provider options come from the selected kind's import
 * schema (`GET /imports/{kind}/schema`).
 */
export function EmailRuleFormDialog({ open, onOpenChange, rule = null }: EmailRuleFormDialogProps) {
  const isEdit = Boolean(rule);
  const singleCompanyId = useSingleCompanyId();
  const createMutation = useCreateEmailRuleMutation();
  const updateMutation = useUpdateEmailRuleMutation();
  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  const form = useForm<EmailRuleFormValues>({
    resolver: zodResolver(emailRuleFormSchema),
    defaultValues: emailRuleToFormValues(rule),
    mode: "onSubmit",
    reValidateMode: "onChange",
  });

  // Prefill (edit) or clear (create) whenever the dialog opens for a new target.
  useEffect(() => {
    if (!open) return;
    form.reset(emailRuleToFormValues(rule));
  }, [open, rule, form]);

  const kind = form.watch("kind");
  const schemaQuery = useImportSchemaQuery(open ? kind : null);
  const providers = schemaQuery.data?.providers ?? [];
  // An existing rule may carry a provider the schema no longer lists — keep it
  // selectable so editing an unrelated field doesn't force a provider change.
  const currentProvider = form.watch("provider");
  const providerOptions =
    currentProvider && !providers.includes(currentProvider)
      ? [currentProvider, ...providers]
      : providers;

  const handleOpenChange = (value: boolean) => {
    if (!value) form.reset(emailRuleToFormValues(null));
    onOpenChange(value);
  };

  const handleSubmit = async (values: EmailRuleFormValues) => {
    if (rule) {
      await updateMutation.mutateAsync({
        uuid: rule.uuid,
        data: emailRuleFormValuesToUpdate(values),
      });
      toast.success("Rule updated.");
    } else {
      try {
        await createMutation.mutateAsync(emailRuleFormValuesToCreate(values, singleCompanyId));
      } catch (error) {
        if (!setCompanyChoiceError(error, form.setError)) {
          showApiErrorToast(error, "Could not create the rule.");
        }
        throw error;
      }
      toast.success("Rule created.");
    }
    handleOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit rule" : "New rule"}</DialogTitle>
          <DialogDescription>
            Matching is a case-insensitive contains — all filled criteria must match. Matched
            attachments are staged as an import run for review, never committed automatically.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form
            onSubmit={form.handleSubmit((values) =>
              // The reason is shown (field error or toast) and the interceptor reported it;
              // the dialog stays open for a retry — trail only.
              handleSubmit(values).catch((error) =>
                breadcrumb("ui.dialog", "email rule save refused — dialog kept open", {
                  status: httpStatusOf(error),
                }),
              ),
            )}
            className="flex flex-col gap-6"
          >
            <div className="space-y-4">
              {/* A rule stays in its company: asked on create only (hidden
                  under one company), the rule's own company on edit. */}
              {isEdit ? (
                rule && !singleCompanyId ? (
                  <p className="text-sm text-label-secondary">
                    Company: <span className="text-label">{rule.company.name}</span>
                  </p>
                ) : null
              ) : (
                <CompanyField description="Matched statements are staged into this company." />
              )}

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        placeholder="e.g. EFS monthly statement"
                        autoComplete="off"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="kind"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Kind</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={(value) => {
                          field.onChange(value);
                          // Providers are per kind — a stale pick would 422.
                          form.setValue("provider", "");
                        }}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select kind" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {EMAIL_RULE_KINDS.map((value) => (
                            <SelectItem key={value} value={value}>
                              {KIND_LABELS[value]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="provider"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Provider</FormLabel>
                      <Select
                        value={field.value}
                        onValueChange={field.onChange}
                        disabled={schemaQuery.isLoading || providerOptions.length === 0}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue
                              placeholder={schemaQuery.isLoading ? "Loading…" : "Select provider"}
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {providerOptions.map((entry) => (
                            <SelectItem key={entry} value={entry}>
                              {entry}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {/* A dead schema request would otherwise leave an enabled,
                          empty select and an unexplainable "Provider is required". */}
                      {schemaQuery.isError ? (
                        <p className="text-xs text-status-red">
                          Could not load providers.{" "}
                          <button
                            type="button"
                            className="underline underline-offset-2"
                            onClick={() => void schemaQuery.refetch()}
                          >
                            Retry
                          </button>
                        </p>
                      ) : null}
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="space-y-4 rounded-lg border border-line p-4">
                <div>
                  <p className="text-sm font-medium text-label">Match criteria</p>
                  <p className="text-xs text-label-tertiary">
                    Case-insensitive contains. All filled criteria must match.
                  </p>
                </div>

                <FormField
                  control={form.control}
                  name="from_contains"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Sender contains</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g. efs.com" autoComplete="off" />
                      </FormControl>
                      <FormDescription>Part of the sender address.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="subject_contains"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Subject contains</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g. weekly statement" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="filename_contains"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Attachment name contains</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="e.g. transactions.csv" autoComplete="off" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="is_active"
                render={({ field }) => (
                  <FormItem className="flex items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <FormLabel>Active</FormLabel>
                      <FormDescription>Inactive rules are kept but never match.</FormDescription>
                    </div>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                disabled={isSubmitting}
                onClick={() => handleOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    Saving…
                  </>
                ) : isEdit ? (
                  "Save changes"
                ) : (
                  "Create rule"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
