import type { Folder, File as ManagedFile } from "@/features/files/api/files";

const fileToAttachmentType = (file: ManagedFile): "image" | "video" | "document" => {
  if (file.content_type.startsWith("image/")) return "image";
  if (file.content_type.startsWith("video/")) return "video";
  return "document";
};

export const foldersToAttachments = (folders: Folder[]) => {
  return folders.map((folder) => ({
    id: folder.uuid,
    name: folder.name,
    type: "folder" as const,
    children: (folder.files ?? []).map((file) => ({
      id: file.uuid,
      name: file.original_filename,
      size: file.file_size_formatted,
      type: fileToAttachmentType(file),
      url: file.path,
    })),
  }));
};

