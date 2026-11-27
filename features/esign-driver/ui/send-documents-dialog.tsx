"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useMe } from "@/entities/user";
import type { EsignTemplateRead } from "@/shared/api/generated/models";
import { useDebouncedValue } from "@/shared/hooks";
import { FormModal, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Form,
  FormControl,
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
import { Spinner } from "@/shared/ui/components/spinner";

import {
  useDriverEsignMutations,
  useEsignCountersignersQuery,
  useEsignTemplatesQuery,
} from "../hooks/use-driver-esign";
import {
  buildDriverSendBody,
  fieldSourceLabel,
  needsCountersigner,
  templateDocuments,
  templateFieldSources,
} from "../lib/send-documents";
import {
  SEND_DOCUMENTS_DEFAULTS,
  sendDocumentsFormSchema,
  type SendDocumentsFormValues,
} from "../model/send-documents-schema";

const FORM_ID = "esign-driver-send-documents-form";

/**
 * "Send documents" to a driver already on the roster
 * (`POST /esign/drivers/{uuid}/packages`, docs/guides/esign/handoff.md
 * "Sending to a driver"): pick a template (searchable by document, "lease"),
 * keep some or all of its documents, optionally override its filled fields and
 * the email, and — when a kept document is countersigned — pick who signs for
 * the carrier. The backend's refusals (already out, no email, no such
 * document) show as sent, and the dialog stays open to fix them.
 */
export function SendDocumentsDialog({
  driverUuid,
  companyUuid,
  open,
  onOpenChange,
}: {
  driverUuid: string;
  /** The driver's company: the templates offered are its own (several selected companies). */
  companyUuid?: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { send } = useDriverEsignMutations(driverUuid, companyUuid);
  const form = useForm<SendDocumentsFormValues>({
    resolver: zodResolver(sendDocumentsFormSchema) as unknown as Resolver<SendDocumentsFormValues>,
    defaultValues: SEND_DOCUMENTS_DEFAULTS,
  });

  const [search, setSearch] = useState("");
  const document = useDebouncedValue(search, 300);
  // Held apart from the list, so a new search doesn't drop the picked template.
  const [template, setTemplate] = useState<EsignTemplateRead | null>(null);

  const templatesQuery = useEsignTemplatesQuery(document, open, companyUuid);
  const templates = useMemo(
    () => (templatesQuery.data ?? []).filter((item) => item.is_active),
    [templatesQuery.data],
  );
  const options = useMemo(
    () =>
      template && !templates.some((item) => item.uuid === template.uuid)
        ? [template, ...templates]
        : templates,
    [template, templates],
  );

  const documents = useMemo(() => templateDocuments(template), [template]);
  const sources = useMemo(() => templateFieldSources(template), [template]);
  const keptKeys = useWatch({ control: form.control, name: "keptKeys" });
  const countersigner = useWatch({ control: form.control, name: "countersignerUserUuid" });
  const needsCarrier = needsCountersigner(documents, keptKeys);

  const me = useMe().user;
  const countersignersQuery = useEsignCountersignersQuery(open && needsCarrier);
  const countersigners = countersignersQuery.data;
  const nobody = countersigners !== undefined && countersigners.length === 0;

  // Start the countersigner on the sender when they may countersign.
  useEffect(() => {
    if (!needsCarrier || !countersigners || form.getValues("countersignerUserUuid")) return;
    const mine = countersigners.find((user) => user.uuid === me?.uuid);
    if (mine) form.setValue("countersignerUserUuid", mine.uuid);
  }, [needsCarrier, countersigners, me?.uuid, form]);

  const reset = () => {
    form.reset(SEND_DOCUMENTS_DEFAULTS);
    setTemplate(null);
    setSearch("");
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && send.isPending) return;
    if (!next) reset();
    onOpenChange(next);
  };

  const pickTemplate = (uuid: string) => {
    const picked = options.find((item) => item.uuid === uuid) ?? null;
    setTemplate(picked);
    form.setValue("templateUuid", uuid, { shouldValidate: true });
    form.setValue(
      "keptKeys",
      templateDocuments(picked).map((doc) => doc.key),
      { shouldValidate: true },
    );
    form.setValue("values", {});
  };

  const onSubmit = (values: SendDocumentsFormValues) => {
    send.mutate(
      buildDriverSendBody({
        templateUuid: values.templateUuid,
        documents,
        keptKeys: values.keptKeys,
        values: values.values,
        email: values.email,
        countersignerUserUuid: values.countersignerUserUuid,
      }),
      {
        onSuccess: (pkg) => {
          showSuccessToast(`Sent to ${pkg.owner_label || "the driver"}`);
          reset();
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't send the documents."),
      },
    );
  };

  const blocked = needsCarrier && (nobody || !countersigner);

  return (
    <FormModal
      open={open}
      onOpenChange={handleOpenChange}
      title="Send documents"
      keepOnOutsidePress
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => handleOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            className="h-9 rounded-[10px]"
            disabled={send.isPending || !template || blocked}
          >
            {send.isPending ? (
              <>
                <Spinner className="me-2 size-4" aria-hidden /> Sending…
              </>
            ) : (
              "Send"
            )}
          </Button>
        </>
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5">
          <FormField
            control={form.control}
            name="templateUuid"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Template</FormLabel>
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Find a document, e.g. lease"
                  aria-label="Find a document"
                />
                <Select value={field.value || undefined} onValueChange={pickTemplate}>
                  <FormControl>
                    <SelectTrigger className="w-full rounded-md">
                      <SelectValue
                        placeholder={templatesQuery.isLoading ? "Loading…" : "Pick a template"}
                      />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {options.map((item) => (
                      <SelectItem key={item.uuid} value={item.uuid}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {templatesQuery.isError ? (
                  <p className="text-xs/4.5 text-label-tertiary">
                    Couldn&apos;t load the templates. Close and try again.
                  </p>
                ) : templatesQuery.isSuccess && options.length === 0 ? (
                  <p className="text-xs/4.5 text-label-tertiary">
                    {document.trim()
                      ? `No active template has a document matching “${document.trim()}”.`
                      : "No active templates yet. Map one in E-sign › Settings."}
                  </p>
                ) : null}
                <FormMessage />
              </FormItem>
            )}
          />

          {template && documents.length > 0 ? (
            <FormField
              control={form.control}
              name="keptKeys"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Documents</FormLabel>
                  <div className="flex flex-col gap-2">
                    {documents.map((doc) => {
                      const checked = field.value.includes(doc.key);
                      return (
                        <label
                          key={doc.key}
                          className="flex items-start gap-2 text-sm/5 text-label"
                        >
                          <Checkbox
                            className="mt-0.5"
                            checked={checked}
                            onCheckedChange={(next) =>
                              field.onChange(
                                next === true
                                  ? documents
                                      .map((item) => item.key)
                                      .filter((key) => key === doc.key || field.value.includes(key))
                                  : field.value.filter((key) => key !== doc.key),
                              )
                            }
                          />
                          <span className="flex flex-col">
                            <span className="font-medium">{doc.name}</span>
                            {doc.signers.includes("carrier") ? (
                              <span className="text-xs/4.5 text-label-tertiary">
                                Countersigned after the driver signs
                              </span>
                            ) : null}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <p className="text-xs/4.5 text-label-tertiary">
                    Keep them all to send the whole package.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}

          {template && sources.length > 0 ? (
            <div className="flex flex-col gap-2">
              <span className="text-sm/5 font-medium text-label">Field values (optional)</span>
              <p className="text-xs/4.5 text-label-tertiary">
                Leave a field empty to fill it from the driver&apos;s record — their person details,
                your company and their current truck.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {sources.map((source) => (
                  <FormField
                    key={source}
                    control={form.control}
                    name={`values.${source}`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs/4.5 text-label-secondary">
                          {fieldSourceLabel(source)}
                        </FormLabel>
                        <FormControl>
                          <Input
                            {...field}
                            value={field.value ?? ""}
                            placeholder="From the driver's record"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </div>
          ) : null}

          {needsCarrier ? (
            <FormField
              control={form.control}
              name="countersignerUserUuid"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Countersigned by</FormLabel>
                  {nobody ? (
                    <p className="text-sm/5 text-label-secondary">
                      Nobody can countersign the lease yet. An admin needs to give someone the
                      &ldquo;signature:countersign&rdquo; permission first.
                    </p>
                  ) : (
                    <>
                      <Select
                        value={field.value ?? undefined}
                        onValueChange={field.onChange}
                        disabled={countersignersQuery.isLoading}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full rounded-md">
                            <SelectValue
                              placeholder={
                                countersignersQuery.isLoading
                                  ? "Loading…"
                                  : "Pick who signs for the carrier"
                              }
                            />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {countersigners?.map((user) => (
                            <SelectItem key={user.uuid} value={user.uuid}>
                              {user.full_name || user.email}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <p className="text-xs/4.5 text-label-tertiary">
                        {countersignersQuery.isError
                          ? "Couldn't load who can countersign. Close and try again."
                          : "The lease goes to them after the driver signs."}
                      </p>
                    </>
                  )}
                </FormItem>
              )}
            />
          ) : null}

          {template ? (
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email (optional)</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="The driver's email on file"
                      autoComplete="off"
                    />
                  </FormControl>
                  <p className="text-xs/4.5 text-label-tertiary">
                    Sends to this address this once instead.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
