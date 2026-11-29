import { DeepAgentPage, DeepAgentProvider } from "@/widgets/deep-agent-chat";

/**
 * The AI chat as a full page. Not linked from the navigation yet — reached from
 * the side panel's "Open full page" or by URL — until the redesign ships.
 * The presentation app has no tenant shell, so the page brings its own provider.
 */
export default function AssistantRoutePage() {
  return (
    <DeepAgentProvider>
      <DeepAgentPage />
    </DeepAgentProvider>
  );
}
