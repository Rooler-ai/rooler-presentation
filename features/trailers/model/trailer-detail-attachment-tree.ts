export type TrailerAttachmentTreeItem = {
  id: string;
  name: string;
  type: "folder";
  children?: Array<{
    id: string;
    name: string;
    size: string;
    type: "image" | "video" | "document";
    url: string;
  }>;
};
