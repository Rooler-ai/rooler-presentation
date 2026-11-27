"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import type { InstallmentManualStatus } from "@/shared/api/generated/models";

import { apInstallmentsApi } from "../api/ap-installments";
import { apDriverBalancesKeys, apInstallmentsKeys } from "../api/query-keys";

/**
 * Move one installment by hand — skip this period, void the row, or put either
 * back in line.
 *
 * Both domains are invalidated: skipping regrows the pending tail (so the rest
 * of the schedule shifts) and the balance's own remaining figures move with it.
 *
 * `applied` is deliberately not offered. It means money moved, and money moves
 * through a charge line or a pay line — the endpoint answers 422. Settling one
 * outside a payroll run is done by raising that line instead.
 */
export const useTransitionInstallmentMutation = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      installmentUuid,
      status,
    }: {
      installmentUuid: string;
      status: InstallmentManualStatus;
    }) => apInstallmentsApi.transition(installmentUuid, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: apInstallmentsKeys.root() });
      void queryClient.invalidateQueries({ queryKey: apDriverBalancesKeys.root() });
    },
  });
};
