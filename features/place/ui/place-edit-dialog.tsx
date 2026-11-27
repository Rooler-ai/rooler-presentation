"use client";

import { useEffect, useState } from "react";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { PhoneField } from "@/shared/ui/components/phone-field";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/shared/ui/components/dialog";
import { getApiErrorMessage } from "@/shared/lib";
import { optionalPhoneSchema } from "@/shared/schemas";
import { useUpdatePlaceMutation } from "@/entities/place";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import type { PlaceRow } from "@/entities/place";

interface PlaceEditFormData {
  name: string;
  street1: string;
  street2: string;
  city: string;
  state: string;
  postal_code: string;
  phone: string;
  email: string;
}

interface PlaceEditDialogProps {
  place: PlaceRow | null;
  isOpen: boolean;
  onClose: () => void;
}

const toFormData = (place: PlaceRow | null): PlaceEditFormData => ({
  name: place?.name ?? "",
  street1: place?.street1 ?? "",
  street2: place?.street2 ?? "",
  city: place?.city ?? "",
  state: place?.state ?? "",
  postal_code: place?.postalCode ?? "",
  phone: place?.phone ?? "",
  email: place?.email ?? "",
});

export function PlaceEditDialog({ place, isOpen, onClose }: PlaceEditDialogProps) {
  const { mutateAsync: updatePlace, isPending } = useUpdatePlaceMutation();
  const canUpdate = useCan(PERMISSIONS.PLACE_UPDATE);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  const [formData, setFormData] = useState<PlaceEditFormData>(() => toFormData(place));

  /* The dialog stays mounted across edits, so the lazy initializer only ever
     sees the first `place` (null). Re-seed the fields whenever the selected
     place changes — otherwise the form opens blank. */
  useEffect(() => {
    setError(null);
    setPhoneError(null);
    setFormData(toFormData(place));
  }, [place]);

  const handleChange = (field: keyof PlaceEditFormData, value: string) => {
    if (field === "phone") setPhoneError(null);
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!place) return;
    setError(null);
    setPhoneError(null);

    // Validate + normalize the phone to E.164 the same way the create form does,
    // so an invalid number shows an inline message instead of a backend 422.
    const phone = optionalPhoneSchema.safeParse(formData.phone);
    if (!phone.success) {
      setPhoneError(phone.error.issues[0]?.message ?? "Enter a valid phone number");
      return;
    }

    try {
      // Optional fields are nullable; send `null` (not "") for blank inputs.
      // `email` is validated as EmailStr on the backend — an empty string is
      // neither a valid email nor null, so it 422s. Applies to every field.
      const blankToNull = (value: string) => (value.trim() === "" ? null : value);
      await updatePlace({
        uuid: place.id,
        data: {
          name: blankToNull(formData.name),
          street1: blankToNull(formData.street1),
          street2: blankToNull(formData.street2),
          city: blankToNull(formData.city),
          state: blankToNull(formData.state),
          postal_code: blankToNull(formData.postal_code),
          phone: phone.data === "" ? null : phone.data,
          email: blankToNull(formData.email),
        },
      });
      onClose();
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to update place"));
    }
  };

  if (!place) return null;

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Place</DialogTitle>
          <DialogDescription>Update the place information below.</DialogDescription>
        </DialogHeader>

        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-800 border border-red-200">
            {error}
          </div>
        )}

        <div className="grid gap-4 py-4">
          <div className="grid gap-2">
            <Label htmlFor="edit-name">Name</Label>
            <Input
              id="edit-name"
              value={formData.name}
              onChange={(e) => handleChange("name", e.target.value)}
              disabled={isPending}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-street1">Street 1</Label>
            <Input
              id="edit-street1"
              value={formData.street1}
              onChange={(e) => handleChange("street1", e.target.value)}
              disabled={isPending}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-street2">Street 2</Label>
            <Input
              id="edit-street2"
              value={formData.street2}
              onChange={(e) => handleChange("street2", e.target.value)}
              disabled={isPending}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="edit-city">City</Label>
              <Input
                id="edit-city"
                value={formData.city}
                onChange={(e) => handleChange("city", e.target.value)}
                disabled={isPending}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="edit-state">State</Label>
              <Input
                id="edit-state"
                value={formData.state}
                onChange={(e) => handleChange("state", e.target.value)}
                disabled={isPending}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-postalCode">Postal Code</Label>
            <Input
              id="edit-postalCode"
              value={formData.postal_code}
              onChange={(e) => handleChange("postal_code", e.target.value)}
              disabled={isPending}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-phone">Phone</Label>
            <PhoneField
              id="edit-phone"
              value={formData.phone}
              onChange={(e) => handleChange("phone", e.target.value)}
              disabled={isPending}
              aria-invalid={phoneError ? true : undefined}
            />
            {phoneError && <p className="text-sm text-destructive">{phoneError}</p>}
          </div>
          <div className="grid gap-2">
            <Label htmlFor="edit-email">Email</Label>
            <Input
              id="edit-email"
              type="email"
              value={formData.email}
              onChange={(e) => handleChange("email", e.target.value)}
              disabled={isPending}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            Cancel
          </Button>
          {canUpdate ? (
            <Button onClick={handleSave} disabled={isPending}>
              {isPending ? "Saving..." : "Save changes"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
