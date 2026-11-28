import type { Metadata } from "next";
import { Caveat, Geist, Geist_Mono } from "next/font/google";
import "./deck.css";

const fontSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

// the handwritten notes on the slides (deck/ui/scribble.tsx)
const fontHand = Caveat({
  variable: "--font-hand",
  subsets: ["latin"],
  weight: ["500", "600"],
});

const fontMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Rooler — Presentation",
  description: "Rooler, the logistics operating system.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${fontSans.variable} ${fontMono.variable} ${fontHand.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
