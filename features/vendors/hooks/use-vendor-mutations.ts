import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useScopeKey } from "@/shared/tenancy";
import { vendorsApi } from "@/entities/vendor";
import { vendorKeys } from "@/entities/vendor";
import type { VendorCreate, VendorRead, VendorUpdate } from "@/shared/api/generated/models";

export function useCreateVendorMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: (data: VendorCreate) => vendorsApi.createVendor(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vendorKeys.all(scopeKey) });
    },
  });
}

export function useUpdateVendorMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    mutationFn: ({ uuid, data }: { uuid: string; data: VendorUpdate }) =>
      vendorsApi.updateVendor(uuid, data),
    onSuccess: (updated: VendorRead, variables) => {
      queryClient.setQueryData(vendorKeys.detail(scopeKey, variables.uuid), updated);
      void queryClient.invalidateQueries({ queryKey: vendorKeys.all(scopeKey) });
    },
  });
}

export function useDeleteVendorMutation() {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return useMutation({
    // Soft-delete is blocked server-side while live bill batches reference the
    // vendor; the rejection propagates so callers can surface it via toast.
    mutationFn: (uuid: string) => vendorsApi.deleteVendor(uuid),
    onSuccess: (_result, uuid) => {
      queryClient.removeQueries({ queryKey: vendorKeys.detail(scopeKey, uuid) });
      void queryClient.invalidateQueries({ queryKey: vendorKeys.all(scopeKey) });
    },
  });
}
