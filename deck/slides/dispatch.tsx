"use client";
/** Dispatch — the dispatcher's day (script §4–12). */
import { IconCalendar, IconFuel, IconRoute, IconTable } from "@/shared/ui/icons/untitled-icons";
import { cursorScene } from "./cursor-scene";
import { ChatPanel, EmailPanel } from "./dispatch-comms";
import { bento, P, S, screen, split } from "./kit";

const BOARD = P("live-board");
const SHEET = P("live-board-sheet");

const BOARD_CURSOR = { truck: { x: 722, y: 319 }, eta: { x: 1261, y: 205 }, settings: { x: 1432, y: 93 }, toggle: { x: 1413, y: 140 }, merged: { x: 1413, y: 208 } }; // scripts/capture-board.mjs
const REST = { x: 640, y: 560 };

export const DISPATCH = [
  // the board — telematics, chat, email, the spreadsheet and the week, in one place
  cursorScene({
    id: "s04-board", sec: "dispatch", eyebrow: "Dispatch", color: "var(--blue)", title: "One board. Your way.",
    frames: [
      { img: S("board-a"), to: REST, step: "Every truck and load, live" },
      // telematics on the row: the truck's motion, where it is, and the late ETA — one sequence
      {
        img: S("board-b"), to: BOARD_CURSOR.truck, step: "Telematics on the row — late ETAs flag themselves",
        zoom: { x: 480, y: 170, w: 900 },
        seq: [
          { img: S("board-b2"), to: { x: 822, y: 319 }, zoom: { x: 480, y: 170, w: 900 } },
          { img: S("board-c"), to: BOARD_CURSOR.eta, zoom: { x: 760, y: 120, w: 840 } },
        ],
      },
      // every conversation on the row: the driver's Telegram, then the broker's email — one sequence
      {
        img: S("board-a"), to: { x: 1451, y: 319 }, click: true, step: "All communication in one place — nothing missed", overlay: <ChatPanel />,
        zoom: { x: 800, y: 300, w: 760 },
        seq: [{ img: S("board-a"), to: { x: 1539, y: 889 }, click: true, overlay: <EmailPanel />, zoom: { x: 840, y: 200, w: 760 } }],
      },
      // the spreadsheet switch and the week as a spreadsheet — one sequence
      {
        img: S("board-e"), to: BOARD_CURSOR.toggle, click: true, step: "Spreadsheet, if that's how you work — even the week",
        seq: [{ img: S("cal-d"), to: { x: 1450, y: 960 } }],
      },
    ],
    notes: [
      "Every truck and every load on one live board — this is where your dispatcher lives.",
      "The telematics are on the row — the truck's moving, here's where it is, and a late ETA warns you before the broker calls. No other portal.",
      "Every conversation lives on the load — the driver's Telegram right from the row, the broker's email already linked. One place, nothing missed, nobody leaves the board.",
      "Your team grew up on spreadsheets? One switch — and the whole week per driver as the spreadsheet they already keep.",
    ],
  }),


];
