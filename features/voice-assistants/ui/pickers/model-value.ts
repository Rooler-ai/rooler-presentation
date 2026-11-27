/**
 * The model catalog lists the same id under several providers (claude-* comes
 * via anthropic AND bedrock/vertex), so Select values must carry the provider.
 * "::" never appears in Vapi provider slugs or model ids.
 */
export const MODEL_VALUE_SEP = "::";

export const toModelValue = (provider: string | null | undefined, id: string) =>
  provider ? `${provider}${MODEL_VALUE_SEP}${id}` : id;

export const fromModelValue = (value: string): { provider: string; id: string } => {
  const sep = value.indexOf(MODEL_VALUE_SEP);
  return sep === -1
    ? { provider: "", id: value }
    : { provider: value.slice(0, sep), id: value.slice(sep + MODEL_VALUE_SEP.length) };
};
