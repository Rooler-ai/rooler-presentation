# "Hanging icons" — the app's MCP announcement visual (user's design)

From the compiled preview the user pasted (Rooler announcement card "Connect Rooler to any chatbot",
visual `hanging-icons`). Rebuild it in the deck from this spec — same geometry, colours and motion.

Copy (the app's own): title "Connect Rooler to any chatbot"; description "Rooler now supports MCP. Plug it
into the AI assistant you already use and bring your Rooler data into every conversation."; CTA "Test it out".

## Layout
A 407 px-wide stage (`origin-top`), full height of its card (304 px in the app; scale up for the slide).
Icons hang from the TOP edge on thin vertical lines; each line + icon sways as one piece (transform-origin top).

| x (px) | line (px) | bubble size | icon | icon size | sway | delay |
|---|---|---|---|---|---|---|
| 87  | 68  | 64 | Claude   | 30 | 6.2s | -1.2s |
| 154 | 100 | 48 | Gemini   | 22 | 5.4s | -3.1s |
| 210 | 168 | 96 | **MCP (hero)** | 46 | 7.0s | 0 |
| 262 | 40  | 48 | DeepSeek | 24 | 5.8s | -2.2s |
| 323 | 92  | 64 | OpenAI   | 28 | 6.6s | -4.0s |

Each column: `absolute top-0 flex flex-col items-center -translate-x-1/2`, left = x.
Line: width 1px (hero 1.5px), height = line, class announce-line; inside it a pulse (3px × 24px, rounded,
announce-pulse) running down it (announce-flow, 2.8s; hero 2.2s). Then the bubble (`-mt-px`, round, size):
hero = announce-hero + a halo ring (announce-halo); others = announce-bubble.

Twinkle dots (2px, primary/50, announce-twinkle 3.2s): (6%,8%,0s) (30%,52%,1.4s) (50%,92%,2.3s) (71%,6%,.7s)
(94%,30%,1.9s) (92%,88%,2.8s) (16%,74%,1.1s).

## Colours (primary = #1f7bd1)
- announce-glow (whole card bg): radial-gradient(ellipse 45% 50% at 55% 70%, primary 16%, transparent 70%),
  radial-gradient(ellipse 45% 45% at 100% 100%, primary 14%, transparent 70%)
- card bg also: linear-gradient(270deg, primary 6%, transparent 65%)
- announce-line: linear-gradient(180deg, transparent 0%, primary 35% alpha 100%)
- announce-pulse: linear-gradient(180deg, transparent, primary)
- announce-bubble: bg #fff, 1px border #e9eaeb, box-shadow 0 0 12px #dfdfdf40, 0 4px 10px primary 10%
- announce-hero: color #fff; background radial-gradient(circle at 50% 28%, #ffffff47, transparent 60%),
  linear-gradient(160deg, primary mixed 88% with white, primary mixed 82% with black); border 1.5px primary 55% white

## Keyframes
- announce-sway: 0%,100% rotate(-1.4deg); 50% rotate(1.4deg) — ease-in-out infinite, duration = sway, delay = delay
- announce-flow: 0% opacity 0, translateY(0); 15% opacity 1; 70%,100% translateY(line + 24px) opacity 1 —
  cubic-bezier(.55,0,.75,.6) infinite
- announce-hero (2.2s ease-in-out infinite): box-shadow 0 0 36px primary 45%, 0 6px 14px #0000002e, inset 0 1px 12px #ffffff59;
  at 75%: 0 0 60px primary 70%, …, inset 0 1px 16px #ffffff80
- announce-halo (2.2s ease-out infinite): 0–68% opacity 0 scale 1; 72% opacity .8; 100% opacity 0 scale 1.45
- announce-twinkle (3.2s): 0/100% opacity .25, 50% opacity 1

## Icons
Claude, Gemini, OpenAI: deck/slides/ai-logos.tsx. OpenAI drawn in the label colour (#2d2c2c).
MCP (hero, white, fill currentColor, evenodd):
`M15.688 2.343a2.588 2.588 0 00-3.61 0l-9.626 9.44a.863.863 0 01-1.203 0 .823.823 0 010-1.18l9.626-9.44a4.313 4.313 0 016.016 0 4.116 4.116 0 011.204 3.54 4.3 4.3 0 013.609 1.18l.05.05a4.115 4.115 0 010 5.9l-8.706 8.537a.274.274 0 000 .393l1.788 1.754a.823.823 0 010 1.18.863.863 0 01-1.203 0l-1.788-1.753a1.92 1.92 0 010-2.754l8.706-8.538a2.47 2.47 0 000-3.54l-.05-.049a2.588 2.588 0 00-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 01-1.204 0 .823.823 0 010-1.18l7.273-7.133a2.47 2.47 0 00-.003-3.537z`
plus
`M14.485 4.703a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a4.115 4.115 0 000 5.9 4.314 4.314 0 006.016 0l7.12-6.982a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a2.588 2.588 0 01-3.61 0 2.47 2.47 0 010-3.54l7.12-6.982z`
DeepSeek (fill #4D6BFE), viewBox 0 0 24 24:
`M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z`
