/** What `POST /core/sops/{uuid}/images` takes: PNG, JPG, WebP or GIF, up to 5 MB. */
export const SOP_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const SOP_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
/** The file picker's `accept`. */
export const SOP_IMAGE_ACCEPT = SOP_IMAGE_TYPES.join(",");

/** Why this file can't be uploaded as an SOP picture, in plain words; `null` = it can. */
export const sopImageFileProblem = (file: Pick<File, "type" | "size">): string | null => {
  if (!(SOP_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return "Choose a PNG, JPG, WebP or GIF picture.";
  }
  if (file.size === 0) return "This file is empty.";
  if (file.size > SOP_IMAGE_MAX_BYTES) return "The picture is larger than 5 MB.";
  return null;
};

/** A picture's description from its file name: `forklift-check_02.jpg` → `forklift check 02`. */
export const sopImageAltFromFileName = (name: string): string | null => {
  const stem = name.replace(/\.[^./\\]+$/, "");
  const words = stem.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return words || null;
};

/** The picture files of a paste or a drop, in order. */
export const imageFilesOf = (files: FileList | null | undefined): File[] =>
  Array.from(files ?? []).filter((file) => file.type.startsWith("image/"));
