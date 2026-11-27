"use client";

import { useEffect, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  emptySeparationDetails,
  filledDetails,
  SeparationDetailsFields,
  startOffboardingSchema,
  useStartOffboardingMutation,
  type SeparationDetailValues,
} from "@/features/hr-offboarding";
import {
  useOffboardingReasonsQuery,
  useOffboardingTemplatesQuery,
} from "@/features/hr-offboarding-templates";
import { formatDate } from "@/shared/lib/format";
import { Button } from "@/shared/ui/components/button";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import {
  ScopedLink,
  showErrorToast,
  showSuccessToast,
  showWarningToast,
  useScopedRouter,
} from "@/shared/ui";
import { ApiError, normalizeError } from "@/shared/lib/errors";

export interface StartOffboardingDialogProps {
  open: boolean;
  driverUuid: string;
  driverName: string;
  onClose: () => void;
}

/** Sentinel for "let the backend pick the company default template". */
const TEMPLATE_DEFAULT = "__default__";

const FORM_ID = "start-offboarding-form";

/**
 * The backend's failure modes here are not interchangeable — a missing driver,
 * a driver with nothing to end, and a missing template each need their own
 * sentence. Keyed off the status code, with the server's `detail` for the rest.
 */
function startErrorMessage(error: unknown): string {
  const normalized = normalizeError(error);
  const status = normalized instanceof ApiError ? normalized.statusCode : undefined;
  const detail = normalized.message;

  switch (status) {
    case 404:
      return "This driver no longer exists in the company.";
    case 409:
      return "This driver has no active contract to end.";
    default:
      // 400 ("already offboarding", "no default template", a bad reason) and
      // 422 (the details): the server's own sentence is the specific one.
      return detail || "Offboarding could not be started.";
  }
}

/**
 * Starts a driver's exit. The contract ends after the last working day (now,
 * when it is empty), and until then the driver keeps working and the
 * offboarding can still be cancelled from its page.
 */
export function StartOffboardingDialog({
  open,
  driverUuid,
  driverName,
  onClose,
}: StartOffboardingDialogProps) {
  const router = useScopedRouter();
  const mutation = useStartOffboardingMutation();

  const reasonsQuery = useOffboardingReasonsQuery();
  const templatesQuery = useOffboardingTemplatesQuery({ limit: 100 });

  const form = useForm<SeparationDetailValues>({
    resolver: zodResolver(startOffboardingSchema) as unknown as Resolver<SeparationDetailValues>,
    defaultValues: emptySeparationDetails,
  });
  const [templateUuid, setTemplateUuid] = useState<string>(TEMPLATE_DEFAULT);

  useEffect(() => {
    if (open) {
      form.reset(emptySeparationDetails);
      setTemplateUuid(TEMPLATE_DEFAULT);
    }
  }, [open, form]);

  const templates = (templatesQuery.data?.items ?? []).filter((t) => t.is_active);
  const hasDefaultTemplate = templates.some((t) => t.is_default);

  const handleSubmit = form.handleSubmit(async (values) => {
    try {
      const process = await mutation.mutateAsync({
        driverUuid,
        data: {
          ...filledDetails(values),
          reason_uuid: values.reason_uuid,
          reason_note: values.reason_note.trim() || null,
          effective_on: values.effective_on || null,
          template_uuid: templateUuid === TEMPLATE_DEFAULT ? null : templateUuid,
        },
      });
      const name = driverName || "Driver";
      showSuccessToast(
        process.contract_ended_at
          ? `${name} offboarding started. The contract has ended.`
          : `${name} offboarding started. Works until ${formatDate(process.effective_on)}.`,
      );
      for (const warning of process.warnings ?? []) showWarningToast(warning);
      // `replace`, not `push`: the current entry carries `?offboard=1`, so
      // going Back to it would reopen the form for an exit already started.
      router.replace(`/hr/boarding/offboarding/${process.uuid}`);
    } catch (error) {
      showErrorToast(startErrorMessage(error));
    }
  });

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? onClose() : undefined)}>
      <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Offboard {driverName || "this driver"}?</DialogTitle>
          <DialogDescription>
            Opens the exit checklist. The driver keeps working until the last working day.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form id={FORM_ID} onSubmit={handleSubmit} className="grid gap-4">
            <SeparationDetailsFields
              form={form}
              reasons={reasonsQuery.data ?? []}
              reasonsLoading={reasonsQuery.isLoading}
              reasonRequired
              presetFromReason
              effectiveOn={{
                hint: "The driver keeps working until the end of this day. Leave it empty to end the contract today.",
              }}
            />

            <div className="grid gap-2">
              <Label htmlFor="offboard-template">Exit checklist template</Label>
              <Select value={templateUuid} onValueChange={setTemplateUuid}>
                <SelectTrigger id="offboard-template" disabled={templatesQuery.isLoading}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TEMPLATE_DEFAULT}>Company default</SelectItem>
                  {templates.map((template) => (
                    <SelectItem key={template.uuid} value={template.uuid}>
                      {template.name}
                      {template.is_default ? " · default" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {/* Without a default the backend 400s on an omitted template, so say
                  so before the operator submits rather than after. */}
              {!templatesQuery.isLoading && !hasDefaultTemplate ? (
                <p className="text-xs text-label-secondary">
                  No default template is set. Pick one here, or mark a template as default under
                  Boarding Templates.
                </p>
              ) : null}
            </div>
          </form>
        </Form>

        <p className="text-sm text-label-secondary">
          Going on vacation or sick leave?{" "}
          <ScopedLink href="/hr/leave-request" className="underline underline-offset-2">
            Start a leave instead
          </ScopedLink>
        </p>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form={FORM_ID} variant="destructive" disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner className="mr-2" /> : null}
            Offboard driver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
