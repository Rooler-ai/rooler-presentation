"use client";

import * as React from "react";
import type { BundledLanguage } from "shiki";
import {
  Artifact,
  ArtifactContent,
  ArtifactHeader,
  ArtifactTitle,
} from "@/shared/ui/components/ai-elements/artifact";
import { CodeBlock, CodeBlockCopyButton } from "@/shared/ui/components/ai-elements/code-block";
import {
  JSXPreview,
  JSXPreviewContent,
  JSXPreviewError,
  type JSXPreviewProps,
} from "@/shared/ui/components/ai-elements/jsx-preview";
import type { DeepAgentRunArtifact } from "@/features/deep-agent";
import { artifactPreviewComponents } from "../lib/artifact-preview-components";

interface ArtifactCardProps {
  artifact: DeepAgentRunArtifact;
  isStreaming?: boolean;
}

const LIVE_RENDERABLE_SOURCE_TOOLS = new Set(["shadcn", "render_ui"]);

/** Live-renders shadcn-MCP-sourced or render_ui-sourced UI against the curated whitelist; everything else is a syntax-highlighted code block. */
export function ArtifactCard({ artifact, isStreaming }: ArtifactCardProps) {
  const isLiveRenderable = Boolean(
    artifact.sourceTool && LIVE_RENDERABLE_SOURCE_TOOLS.has(artifact.sourceTool),
  );

  return (
    <Artifact className="my-2">
      <ArtifactHeader>
        <ArtifactTitle>{artifact.title || artifact.language || "Generated"}</ArtifactTitle>
      </ArtifactHeader>
      <ArtifactContent>
        {isLiveRenderable ? (
          <JSXPreview
            jsx={artifact.code}
            isStreaming={isStreaming}
            // react-jsx-parser resolves its own @types/react copy, structurally
            // distinct from this app's (React 19) — recharts' forwardRef
            // component types don't line up nominally even though they're
            // valid components at runtime. Type-level friction only.
            components={artifactPreviewComponents as unknown as JSXPreviewProps["components"]}
          >
            <JSXPreviewContent />
            <JSXPreviewError>
              <CodeBlock
                code={artifact.code}
                language={(artifact.language || "tsx") as BundledLanguage}
              >
                <CodeBlockCopyButton />
              </CodeBlock>
            </JSXPreviewError>
          </JSXPreview>
        ) : (
          <CodeBlock
            code={artifact.code}
            language={(artifact.language || "text") as BundledLanguage}
          >
            <CodeBlockCopyButton />
          </CodeBlock>
        )}
      </ArtifactContent>
    </Artifact>
  );
}
