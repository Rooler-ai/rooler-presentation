"use client";
import dynamic from "next/dynamic";
import { PRELOAD, SLIDES } from "@/deck/slides";

const Deck = dynamic(() => import("@/deck/engine/deck").then((m) => m.Deck), { ssr: false });

export default function DeckPage() {
  return <Deck slides={SLIDES} preload={PRELOAD} />;
}
