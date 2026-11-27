/**
 * Public API. All assistant UI — viewing, editing *and* creating — lives in
 * `widgets/agent-workspace` (it composes this slice with voice-calls), so what
 * leaves here is the data + model layer plus the catalog-backed controls the
 * workspace renders.
 */
export {
  CatalogCombobox,
  ModelCombobox,
  PREVIEWABLE_VOICE_PROVIDERS,
  PickerFieldLabel,
  ProviderMark,
  ProviderModelCombobox,
  VoiceAvatar,
  VoiceCombobox,
  voiceChips,
  fromModelValue,
  modelMetricParts,
  providerModelMetricParts,
  toModelValue,
  type CatalogComboboxRow,
  type CatalogSortOption,
} from "./ui/pickers";

export { useAssistantsQuery } from "./hooks/use-assistants-query";
export { useAssistantDetailQuery } from "./hooks/use-assistant-detail-query";
export { useAssistantSettingsQuery } from "./hooks/use-assistant-settings-query";
export {
  useCreateAssistantMutation,
  useDeleteAssistantMutation,
  useUpdateAssistantMutation,
} from "./hooks/use-assistant-mutations";

export { droppedOnPublish } from "./model/publish-diff";
export { toVapiWebAssistant } from "./model/web-call-assistant";
export {
  useVapiWebCall,
  type VapiWebCall,
  type WebCallStatus,
  type WebCallTranscriptLine,
} from "./hooks/use-vapi-web-call";
export {
  assistantDefaultValues,
  assistantFormSchema,
  assistantFormValuesToCreate,
  assistantFormValuesToUpdate,
  assistantValuesFromApi,
  assistantValuesFromEcho,
  FALLBACK_CAPABILITIES,
  missingVoiceProblem,
  platformPipelineProblem,
  restrictToPlatform,
  transcriberProviderSpecificResets,
  voiceProviderSpecificResets,
  type AssistantFormValues,
  type TranscriberFallbackValue,
  type VoiceFallbackValue,
} from "./model/assistant-form-schema";

export {
  assistantPipelineSummary,
  mapApiAssistantToRow,
  type AssistantRow,
} from "./model/assistant-row";
export {
  BACKGROUND_SOUNDS,
  FIRST_MESSAGE_MODES,
  PROMPT_CACHE_RETENTIONS,
  PROVIDERS,
  RECORDING_FORMATS,
  SMART_ENDPOINTING_MODES,
  SPOKEN_LANGUAGES,
  VOICEMAIL_DETECTION,
  type FirstMessageMode,
  type KeypadDelimiter,
  type PromptCacheRetention,
  type RecordingFormat,
  type SmartEndpointing,
  type VoicemailDetection,
  type AssistantSettingsRead,
  type VoiceAssistantDetail,
  type VoiceAssistantRead,
  type VoiceAssistantSummary,
} from "./model/types";

export {
  transcriberSupports,
  type TranscriberOptionalField,
} from "./model/transcriber-capabilities";
