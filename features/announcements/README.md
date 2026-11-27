# `features/announcements` — in-app announcements

Two kinds, shown in one of three containers — a banner at the top of the page (under the topbar), a
slide in the bottom-right corner, a modal:

- **HTML** — ready-made HTML from the Rooler team (BAC-523), in a sandboxed frame;
- **template** — an organization's own announcement (BAC-525): plain text in one of the app's
  templates (`notice`, `image_top`, `image_side`), drawn by the app with no frame.

The backend decides everything about who sees what and when; this feature draws what it is given and
reports what the person did.

## How it runs

1. `AnnouncementHost` (mounted in `widgets/tenant-shell`) asks `GET /announcements/active?theme=` on
   entering the app, on the realtime event `announcement.changed`, after a realtime reconnect and
   when the theme flips (`hooks/use-active-announcements.ts`).
2. `model/announcement.ts` maps the answer (`toAnnouncements`). What this build cannot draw is
   skipped and never reported `shown`: an unknown `content_type` or placement, HTML without HTML, an
   unknown template `key`, a key in a container it is not designed for (`templateFitsPlacement`), an
   image template without an `https://` image.
3. It shows the first item, one at a time, and reports `shown` once per showing, then `dismissed`
   (the cross or the dismiss button, `data-action="close"`, Esc, `auto_close_seconds`), `followed`
   with the address, or `acknowledged` (`hooks/use-announcement-events.ts`). After each of these it
   asks again and shows the next.
4. An item that leaves the backend's answer leaves the screen. An item closed in this visit stays
   closed in this visit even if the backend keeps it due (`repeat: always` means "on every entry");
   which events close it is `endsShowing`.

## Acknowledgement

`requires_acknowledgement: true` draws "I acknowledge" — the template card's primary control, or a
bar under an HTML item's frame. It sends `acknowledged`, which is the only thing that ends the
announcement. A dismissal still closes it for this visit (the backend brings it back on the next
entry); following its action opens the page, reports `followed` and leaves it on the screen.

## The container

`ui/announcement-container.tsx` is shared by both kinds: the place, the shadow, the enter / exit
motion (`useAnnouncementExit`: the exit plays, then the report goes), the modal's blocking backdrop
and Esc. The content brings its own surface (`ANNOUNCEMENT_SURFACE_CLASS` from
`@/entities/announcement`) and controls. An HTML item enters once its frame has reported its size; a
template enters at once (its image box has its size before the picture loads).

## Templates

The card is `TemplateAnnouncementCard` in `@/entities/announcement` — the same drawing the authoring
page uses for its live preview. Plain text only (`title`, `body` with its line breaks, the labels),
never HTML; `dismiss_label: null` → "Dismiss" ("Close" in a modal); "From {organization}" above the
title on an organization's announcement, nothing on Rooler's. The image is loaded only from
`https://`, decorative (`alt=""`), cropped to its box. Widths: banner 640, corner 360, modal 480
(`notice`, `image_top`) or 800 (`image_side`, the image beside the text; stacked when narrow). The
primary action's `href` is checked like a frame's link (`resolveOpenTarget`); one that does not pass
is not drawn.

## The HTML and its frame

The HTML is the author's; the container and the cross are ours (`ui/html-announcement.tsx`). It runs in a
sandboxed iframe (`ui/html-frame.tsx`, `model/html-frame.ts`):

- `sandbox="allow-scripts"` only — no `allow-same-origin`, so no access to the session or the page —
  and `srcdoc`, never a URL.
- The frame's document carries a CSP: nothing loads but https images, media and fonts and inline
  styles; the only script is our bridge, by a nonce made per render.
- The frame never navigates. `data-action="close"`, `data-action="open"` (`href` or `data-href`) and
  plain `<a href>` clicks are sent to the page, which checks the address (`resolveOpenTarget`): a
  path of the app, or an address written as `https://…`.
- The app's colours are passed in as CSS variables (`--label`, `--label-secondary`,
  `--label-tertiary`, `--surface`, `--surface-secondary`, `--line`, `--primary`,
  `--primary-foreground`) and follow the theme. The font inside is the system's, not the app's.
- Sizes: the banner is 640px wide and the corner slide 360px, height by content; the modal takes
  both its width and its height from the content, within the window (at most 1120px wide). A
  container stays unseen until its content has reported its size, then enters once.

The modal blocks the page: a click on the dimmed page does nothing. It leaves through an action
inside the HTML, the cross, or Esc. `dismissible: false` removes the cross and Esc — the HTML must
then carry a `close` or `open` action of its own.
