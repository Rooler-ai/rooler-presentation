import { useMutation } from "@tanstack/react-query";

import { deepAgentApi } from "../api/deep-agent";
import { useDeepAgentScope } from "../model/deep-agent-scope";
import type { DeepAttachmentTarget } from "../model/types";

/**
 * `POST /api/v1/ai/attachments` — "Upload files for the assistant and get
 * back uuids to put in `file_uuids`". Max 20 files server-enforced
 * (`file_uuids` on the message itself is `@maxItems 20`); a 422 means an
 * unsupported type or a bad uuid downstream. The files belong to the open
 * thread (`conversation_uuid`) or, for a new one, to the person in the chat's
 * scope — the header carries it; no company is named (backend e1bffee6).
 */
export function useUploadAiAttachmentMutation() {
  const { requestOptions } = useDeepAgentScope();

  return useMutation({
    mutationFn: ({ files, target }: { files: File[]; target?: DeepAttachmentTarget }) =>
      deepAgentApi.uploadAttachment(files, target, requestOptions),
  });
}
