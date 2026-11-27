"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useFormContext, type FieldPath } from "react-hook-form";

import { NO_SCORE_WARNINGS, type ScoreWarnings } from "../../lib/server-errors";
import type { HiringScoresValues } from "../../model/hiring-scores";

const ScoreWarningsContext = createContext<ScoreWarnings>(NO_SCORE_WARNINGS);

/** The last save's non-blocking `warnings`, split per field — provided by the form. */
export const ScoreWarningsProvider = ({
  value,
  children,
}: {
  value: ScoreWarnings;
  children: ReactNode;
}) => <ScoreWarningsContext.Provider value={value}>{children}</ScoreWarningsContext.Provider>;

/**
 * The warning for one field — `undefined` once the field is edited (the message
 * described the value that was sent, not the one on screen).
 */
export const useFieldWarning = (name: FieldPath<HiringScoresValues>): string | undefined => {
  const { byField } = useContext(ScoreWarningsContext);
  const { getFieldState, formState } = useFormContext<HiringScoresValues>();
  const message = byField[name];
  if (!message || getFieldState(name, formState).isDirty) return undefined;
  return message;
};
