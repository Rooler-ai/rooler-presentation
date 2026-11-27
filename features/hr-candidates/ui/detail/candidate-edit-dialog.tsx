"use client";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import {
  AppHrSchemasCandidateCandidateRead as CandidateRead,
  type CandidateUpdate,
  ContractType,
  USState,
} from "@/shared/api/generated/models";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Textarea } from "@/shared/ui/components/textarea";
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
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";

import { useUpdateCandidateMutation } from "../../hooks/use-candidate-mutations";
import { formatContractType } from "../../model/contract-type-config";
import { formatExperienceYears } from "../../model/format-experience";
import {
  candidateUpdateFormSchema,
  type CandidateUpdateFormValues,
} from "../../lib/candidate-update-form.schema";

const CONTRACT_TYPE_OPTIONS = Object.values(ContractType).map((value) => ({
  value,
  label: formatContractType(value),
}));

const STATE_OPTIONS = Object.values(USState).map((value) => ({ value, label: value }));

export interface CandidateEditDialogProps {
  candidate: CandidateRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CandidateEditDialog({ candidate, open, onOpenChange }: CandidateEditDialogProps) {
  const updateMutation = useUpdateCandidateMutation();

  const form = useForm<CandidateUpdateFormValues>({
    resolver: zodResolver(
      candidateUpdateFormSchema,
    ) as unknown as Resolver<CandidateUpdateFormValues>,
    defaultValues: {
      position: candidate.position ?? "",
      contract_type: candidate.contract_type ?? "",
      state: candidate.state ?? "",
      location_city: candidate.location_city ?? "",
      experience_years: formatExperienceYears(candidate.experience_years) ?? "",
      comments: candidate.comments ?? "",
    },
    mode: "onSubmit",
  });

  const isPending = updateMutation.isPending;

  const onSubmit = async (values: CandidateUpdateFormValues) => {
    // Only the case's own fields: name, email, phone and date of birth belong to
    // the person and are edited from Main info (the backend writes them there
    // and copies them onto every case of that person).
    const data: CandidateUpdate = {
      position: values.position || null,
      contract_type: (values.contract_type || null) as ContractType | null,
      state: (values.state || null) as USState | null,
      location_city: values.location_city || null,
      experience_years: values.experience_years || null,
      comments: values.comments || null,
    };
    try {
      await updateMutation.mutateAsync({ uuid: candidate.uuid, data });
      showSuccessToast("Details updated.");
      onOpenChange(false);
    } catch (error) {
      showApiErrorToast(error, "Could not update the candidate");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit details</DialogTitle>
          <DialogDescription>
            {candidate.full_name}&apos;s position, contract and location. Name, email, phone and
            date of birth are edited from Main info.
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex max-h-[70vh] flex-col gap-4 overflow-y-auto px-0.5"
          >
            <div>
              <FormField
                control={form.control}
                name="position"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Position</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. OTR Driver" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="contract_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contract type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {CONTRACT_TYPE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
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
                name="experience_years"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Experience years</FormLabel>
                    <FormControl>
                      <Input {...field} inputMode="numeric" placeholder="Optional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField
                control={form.control}
                name="state"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>State</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent className="max-h-72">
                        {STATE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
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
                name="location_city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Optional" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="comments"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Driver comment</FormLabel>
                  <FormControl>
                    <Textarea {...field} rows={3} placeholder="Optional notes…" />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…
                  </>
                ) : (
                  "Save changes"
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
