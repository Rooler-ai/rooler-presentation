/**
 * Custom FormData builder for Orval.
 * Safely serializes objects, optional arrays (like Blob[]), and primitive fields into FormData.
 */
export const customFormData = (body: unknown): FormData => {
  const formData = new FormData();
  if (!body || typeof body !== "object") return formData;

  Object.entries(body as Record<string, unknown>).forEach(([key, value]) => {
    if (value === undefined || value === null) {
      return;
    }

    if (Array.isArray(value)) {
      value.forEach((item) => {
        if (item !== undefined && item !== null) {
          formData.append(key, item);
        }
      });
    } else if (value instanceof Blob) {
      formData.append(key, value);
    } else if (typeof value === "object") {
      formData.append(key, JSON.stringify(value));
    } else {
      formData.append(key, String(value));
    }
  });

  return formData;
};
