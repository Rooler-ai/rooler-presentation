"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  tollDevicesAssign,
  tollDevicesCreate,
  tollDevicesDelete,
  tollDevicesUnassign,
  tollDevicesUpdate,
} from "@/shared/api/generated/toll-devices/toll-devices";
import type {
  TollDeviceAssignRequest,
  TollDeviceCreate,
  TollDeviceUnassignRequest,
  TollDeviceUpdate,
} from "@/shared/api/generated/models";

import { tollDeviceKeys } from "../api/query-keys";

const useInvalidateTollDevices = () => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  return () => void queryClient.invalidateQueries({ queryKey: tollDeviceKeys.all(scopeKey) });
};

export const useCreateTollDeviceMutation = () => {
  const invalidate = useInvalidateTollDevices();
  return useMutation({
    mutationFn: (data: TollDeviceCreate) => tollDevicesCreate(data),
    onSuccess: invalidate,
  });
};

export const useUpdateTollDeviceMutation = () => {
  const invalidate = useInvalidateTollDevices();
  return useMutation({
    mutationFn: ({ deviceUuid, data }: { deviceUuid: string; data: TollDeviceUpdate }) =>
      tollDevicesUpdate(deviceUuid, data),
    onSuccess: invalidate,
  });
};

export const useDeleteTollDeviceMutation = () => {
  const invalidate = useInvalidateTollDevices();
  return useMutation({
    mutationFn: (deviceUuid: string) => tollDevicesDelete(deviceUuid),
    onSuccess: invalidate,
  });
};

/** Mount the transponder on a truck (and optionally a driver) from a date. */
export const useAssignTollDeviceMutation = () => {
  const invalidate = useInvalidateTollDevices();
  return useMutation({
    mutationFn: ({ deviceUuid, data }: { deviceUuid: string; data: TollDeviceAssignRequest }) =>
      tollDevicesAssign(deviceUuid, data),
    onSuccess: invalidate,
  });
};

/** Close the open assignment — the device goes back to the unmounted pool. */
export const useUnassignTollDeviceMutation = () => {
  const invalidate = useInvalidateTollDevices();
  return useMutation({
    mutationFn: ({ deviceUuid, data }: { deviceUuid: string; data: TollDeviceUnassignRequest }) =>
      tollDevicesUnassign(deviceUuid, data),
    onSuccess: invalidate,
  });
};
