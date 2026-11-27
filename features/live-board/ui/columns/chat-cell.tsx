"use client";

import * as React from "react";
import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface ChatCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
}

export const ChatCell = ({ row, actions }: ChatCellProps) => {
  const Cmp = actions.dispatchChatCell;
  return <Cmp row={row} actions={actions} />;
};
