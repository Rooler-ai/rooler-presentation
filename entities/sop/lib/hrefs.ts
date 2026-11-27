/** The library (`/general/sops`), app-relative — hand it to `ScopedLink` / `useScopedRouter`. */
export const SOP_LIBRARY_PATH = "/general/sops";

/** The query param the SOP page keeps the reader's language in (`?lang=ru`). */
export const SOP_READ_LANGUAGE_PARAM = "lang";

/** The query param the editor's route takes the translation's language from (`?language=ru`). */
export const SOP_EDIT_LANGUAGE_PARAM = "language";

/** One SOP's page; `language` opens its Read tab in that language. */
export const sopHref = (sopUuid: string, language?: string | null): string =>
  language
    ? `${SOP_LIBRARY_PATH}/${sopUuid}?${SOP_READ_LANGUAGE_PARAM}=${encodeURIComponent(language)}`
    : `${SOP_LIBRARY_PATH}/${sopUuid}`;

/** The editor's route (`features/sop-editor`); `language` edits that translation's draft. */
export const sopEditHref = (sopUuid: string, language?: string | null): string =>
  language
    ? `${SOP_LIBRARY_PATH}/${sopUuid}/edit?${SOP_EDIT_LANGUAGE_PARAM}=${encodeURIComponent(language)}`
    : `${SOP_LIBRARY_PATH}/${sopUuid}/edit`;
