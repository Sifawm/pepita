---
name: Pepita
description: Your kind conscience for building habits.
colors:
  cricket-green: "#2f6b4f"
  cricket-green-dark: "#7fcba3"
  paper-cream: "#fbf8f3"
  paper-cream-dark: "#141a17"
  card-white: "#ffffff"
  card-white-dark: "#1c2420"
  ink-pine: "#1f2a24"
  ink-pine-dark: "#eef2ee"
  sage-wash: "#e9efe9"
  sage-wash-dark: "#26302b"
  oat-mist: "#efebe4"
  oat-mist-dark: "#222a26"
  lichen-grey: "#57635c"
  lichen-grey-dark: "#b3bdb7"
  moss-glow: "#e3efe7"
  moss-glow-dark: "#23362c"
  ember-red: "#b42318"
  ember-red-dark: "#f2867c"
  on-fill: "#ffffff"
  on-fill-dark: "#0f1a14"
  linen-line: "#ddd6cb"
  linen-line-dark: "#36413b"
  pebble-stroke: "#8a8277"
  pebble-stroke-dark: "#7d8a83"
typography:
  display:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: "2rem"
  headline:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: "1.75rem"
  title:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: "1.75rem"
  body:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: "1.5rem"
  label:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: "1.25rem"
  caption:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: "1rem"
  vote-numeral:
    fontFamily: "Nunito Variable, ui-sans-serif, system-ui, sans-serif"
    fontSize: "3rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.025em"
    fontFeature: "\"tnum\""
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.cricket-green}"
    textColor: "{colors.on-fill}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-secondary:
    backgroundColor: "{colors.sage-wash}"
    textColor: "{colors.ink-pine}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-destructive:
    backgroundColor: "{colors.ember-red}"
    textColor: "{colors.on-fill}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-ghost:
    textColor: "{colors.ink-pine}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "44px"
  button-ghost-hover:
    backgroundColor: "{colors.moss-glow}"
  input:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink-pine}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 12px"
    height: "44px"
  habit-card:
    backgroundColor: "{colors.card-white}"
    textColor: "{colors.ink-pine}"
    rounded: "{rounded.lg}"
    padding: "16px"
    height: "64px"
  habit-card-hover:
    backgroundColor: "{colors.oat-mist}"
  habit-card-done:
    backgroundColor: "{colors.moss-glow}"
    textColor: "{colors.lichen-grey}"
  celebration-toast:
    backgroundColor: "{colors.cricket-green}"
    textColor: "{colors.on-fill}"
    typography: "{typography.title}"
    rounded: "{rounded.lg}"
    padding: "12px 12px 12px 16px"
---

# Design System: Pepita

## Overview

**Creative North Star: "The Quiet Conscience"**

Pepita's interface steps back so its voice can speak. Each screen is a single narrow column on warm paper, with one clear action at a time and Pepita's short, kind sentences doing the persuading. Nothing decorates; the green appears where something is done, needs attention, or is the next step. The feeling is a calm friend at your ear, not a dashboard demanding you look at it.

Density is low and touch-first: the app lives in a phone, opened for a few seconds several times a day. Targets are large, the type is rounded and friendly (Nunito), and surfaces are flat. Motion exists only to acknowledge an action (a press, a stroke drawing through a finished habit, a "+1 vote" rising from the bottom) or to orient in space (a screen arriving from the right, a section unfolding); it is never decorative and always yields to `prefers-reduced-motion`.

The current palette and type are a provisional adjusted shadcn/ui theme; a dedicated identity (logo, palette) is planned in Penpot. Until then, this file is the authority.

**Key Characteristics:**
- One centered column (448px max) on cream paper, 16px side gutters.
- A single accent, Cricket Green, reserved for done, recovery, primary action and focus.
- Flat surfaces separated by hairline borders; shadows only on floating celebrations.
- Every interactive target at least 44px; focus is always a visible 3px ring, and only focus is a ring: selection is a green edge on Moss Glow.
- State is never color alone: recovery adds a thicker border and a sentence, a relapse adds a dashed border.
- Light and dark follow the system; print is always light.

## Colors

A quiet, warm-neutral palette with one forest-green voice. Every token has a light and a `-dark` pair; the dark theme swaps to a lifted mint of the same hue so contrast holds at AA.

### Primary
- **Cricket Green** (`cricket-green` / `cricket-green-dark`): named after Pepito Grillo. Primary buttons, done check circles and their border, recovery borders and copy, the day's vote count, live status notices, chart lines, and the focus ring. The only saturated color in the system.

### Neutral
- **Paper Cream** (`paper-cream`): the page background. Warm, never pure white, so cards read as lifted sheets.
- **Card White** (`card-white`): cards, inputs, menus, forms.
- **Ink Pine** (`ink-pine`): all primary text. A green-tinted near-black that keeps the palette in one family.
- **Lichen Grey** (`lichen-grey`): secondary text (identity, period counters, dates, captions) and the text of done habits.
- **Sage Wash** (`sage-wash`): secondary buttons.
- **Moss Glow** (`moss-glow`): done-card fill, the fill of a selected option, chip or day, ghost-button hover, the global-pause notice.
- **Oat Mist** (`oat-mist`): hover on undone habit cards; muted fills.
- **Linen Line** (`linen-line`): every hairline border and divider.
- **Pebble Stroke** (`pebble-stroke`): input borders and the empty check circle, darker than Linen Line so controls meet 3:1 non-text contrast.
- **Ember Red** (`ember-red`): destroying data (the delete-habit confirmation) and errors (a rejected import, invalid fields).
- **On Fill** (`on-fill` / `on-fill-dark`): text and icons on the saturated fills, Cricket Green and Ember Red. White in light; a deep pine in dark, where both fills are lifted pastels. CSS: `--primary-foreground` and `--destructive-foreground`.

### Named Rules
**The One Voice Rule.** Cricket Green is the only accent. It marks done, recovery, the next action and focus; nothing else gets color. Don't add a second hue for categories, identities or decoration.

**The Never Red Rule.** Failure, missed periods and relapses are never shown in Ember Red. Red is reserved for destroying data and real errors. A bad day is information, not an alarm.

## Typography

**Display Font:** Nunito Variable (with ui-sans-serif, system-ui)
**Body Font:** Nunito Variable
**Label/Mono Font:** none; labels use Nunito at semibold.

**Character:** One rounded humanist sans for everything. Its soft terminals carry the "kind" in kind conscience; hierarchy comes from size and weight, never from a second family.

### Hierarchy
- **Vote numeral** (800, 3rem/1, tabular, -0.025em): the votes cast today (the number a tap moves) in Cricket Green, followed by its sentence in Title; the running total, which never goes down, is a caption below. The only oversized type in the app.
- **Display** (700, 1.5rem/2rem): the screen title in the header (h1) and the printed report's title.
- **Headline** (700, 1.25rem/1.75rem): section headings (h2) inside screens, onboarding step titles, diagnosis and milestone titles. Always through `SectionHeading` (`components/ui`), never the classes by hand.
- **Title** (600, 1.125rem/1.75rem): habit names, the vote sentence, the celebration toast (at 700).
- **Body** (400, 1rem/1.5rem): Pepita's sentences, intention phrases, minimum versions, form values. 16px minimum so iOS never zooms inputs.
- **Label** (600, 0.875rem/1.25rem): form labels, notices, recovery suggestion. At 400 it is secondary metadata.
- **Caption** (400, 0.75rem/1rem): streak line, chart axes.

### Named Rules
**The Sentence Case Rule.** All copy is sentence case, including buttons and headings. No uppercase labels, no tracking: Pepita talks, it doesn't announce.

## Layout

A single mobile column: `max-width: 448px`, centered, 16px horizontal padding, 40px bottom padding. Desktop shows the same column; there are no multi-column breakpoints. Print removes the width cap and padding.

The header is a 56px row: back chevron and screen title on the left, settings on the right. Each screen fills it through a slot.

Spacing runs on a 4px base. Every screen stacks its sections at 32px (`2xl`; the printed report keeps 24px); inside a section, its blocks (heading, text, content, actions) sit 16px (`lg`) apart; lists of cards at 12px (`md`); a field keeps its label, help and button at 8px (`sm`), a heading its one-line description at 4px; inside a card, lines sit tight and controls keep 8px (`sm`) gaps. Secondary navigation sits at the bottom of Today: "New habit" full width, then one row of three shortcuts (identities, weekly review, archived habits), icon over label. Always the same three, whatever the data.

**The Thumb Column Rule.** Everything lives in one reachable column. Card side actions stack vertically so the habit text keeps its width at 375px.

## Elevation & Depth

Flat by default. Depth comes from tone (cream page, white card) and 1px Linen Line borders. Shadows appear only on elements that float above the page and go away: the "+1 vote" toast, the milestone celebration and the bottom sheet (with the toast's lift).

### Shadow Vocabulary
- **Toast lift** (`box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`): the bottom "+1 vote" celebration.
- **Milestone lift** (`box-shadow: 0 20px 25px -5px rgb(0 0 0 / 0.1), 0 8px 10px -6px rgb(0 0 0 / 0.1)`): the milestone card, in the bottom floating stack.

### Named Rules
**The Floating-Only Shadow Rule.** If it stays on the page, it has no shadow. Shadows mean "this is temporary and above everything".

## Shapes

Gently rounded throughout, on a 12px base radius. Controls (buttons, inputs, selects, calendar days) use 10px (`md`); cards, menus and inline forms use 12px (`lg`); the milestone card and the top of a bottom sheet use 16px (`xl`); small cells and swatches (heatmap, legends) use 8px (`sm`); chips, bars and check circles are full. Never a bare `rounded`. Borders are 1px hairlines; state can thicken them to 2px (recovery, done circle, milestone) or dash them (relapsed day). No clipping, no custom silhouettes.

## Motion

Motion answers a touch or says where something went: acknowledgement (a press, a vote, a check-in) and spatial orientation (a screen arriving, a section unfolding). Nothing decorative: no bounces, parallax or flourishes. Nothing lasts over 700ms, and every animation is wrapped for reduced motion, where a movement becomes a short fade or a plain change of color.

### Tokens
Six theme-level values in `index.css`, read by CSS and by the JS motion config alike. Never a duration or curve by hand.
- **Fast** (`--motion-fast`, 100ms): press feedback, and exits (a screen or overlay leaving, a section folding away).
- **Base** (`--motion-base`, 220ms): entrances (screens, steps, overlays) and opening a folding section.
- **Slow** (`--motion-slow`, 340ms): progress and emphasis (the progress bar, a done card settling).
- **Ease out** (`--motion-ease-out`, `cubic-bezier(0.22, 1, 0.36, 1)`; Tailwind's `ease-out`): anything arriving or answering.
- **Ease in-out** (`--motion-ease-in-out`, `cubic-bezier(0.65, 0, 0.35, 1)`; Tailwind's `ease-in-out`): anything that changes size in place (folding).
- **Ease in** (`--motion-ease-in`, `cubic-bezier(0.3, 0, 0.8, 0.15)`): anything leaving the way it came, speeding up as it goes (the bottom sheet sinking back).

Exits are shorter than entrances: an exit takes a step down the scale from its entrance (screens, overlays, folding and collapsing items all leave over fast; the bottom sheet, which rises over slow, sinks over base).

The long press's 500ms is a gesture threshold, not a duration: it lives with the habit card (`LONG_PRESS_MS`), and the hold ring is drawn over exactly that time.

### Press
Everything pressable answers the finger on `:active`: buttons and links styled as buttons (through the shared variants), the habit card, filter chips and calendar days shrink to 97% (`pressable`, fast, ease out) and take a pressed fill, their own color with 15% ink (`active:pressed-<color>`: deeper in light, lifted in dark). With reduced motion only the color answers. Text links underline while pressed, as on hover. Hover stays for desktop.

### Navigation
One horizontal model for every screen that isn't a root (Today and onboarding are roots): going deeper (habit detail, identity, settings, review, archived, new habit, diagnosis) slides the new screen in from the right while the old one leaves to the left; going back, by the header chevron or the system/browser back, sends the current screen away to the right while the previous one comes in from the left. Both move at once (the leaving screen is lifted out of the flow). The screens cross the full width, both in step (slow, ease out, no fade) so no gap opens between them; the leaving one keeps its place on screen even as the page's scroll resets or restores. Today's bottom bar travels with its screen. A flow's steps (wizard, onboarding) keep the hint: 28px plus a fade. With reduced motion the screens cross-fade in place. Direction comes from the router's history position (forward = deeper, earlier = back; a replace counts as deeper). Only a change of screen moves: a filter or week in the address doesn't. The first load is already there.
- **Header:** the leaving screen gives up the header at once, so there is only ever one page heading; the new title fades in (base). After in-app navigation the focus lands on the new heading.
- **Scroll:** a new screen starts at the top; back restores where the person was, waiting for a screen still loading its data to grow tall enough.
- **Loading:** a screen whose code is still loading shows its skeleton inside the same transition.
- **Steps:** wizard and onboarding steps move the same way: "Next" and "Not now" go forward, "Back" goes back; the focus lands on the new step's title. The wizard's progress bar glides to its new length (slow, ease out; instant with reduced motion).
- **Held back:** when the wizard's unsaved changes hold a navigation, nothing moves until the person chooses.
- **Reduced motion:** opacity only, no travel.
- **Swipe back:** wherever the header shows a back (never on Today or onboarding's first step), a rightward drag starting anywhere on the screen except its 32px left edge does exactly what that back does: the history or the route's parent, the wizard's or onboarding's previous step, and the unsaved-changes confirmation. The header owns "back" and lends it to the gesture (`useSwipeBack`, `components/SwipeBack`). Touch only; it takes over once the finger has moved 10px and rightward movement outweighs vertical 1.5 times, so scrolling never starts it, and a drag starting in a text field or inside a dialog stays theirs. The left edge belongs to the system's back (iOS Safari's edge swipe): taking that touch too would go back twice. The screen and its header follow the finger while the page behind dims slightly (up to 20% black); the previous screen is not drawn underneath. Released past 35% of the width or faster than 500px/s rightward it goes back, unless flicked back to the left; otherwise it springs back (slow, no bounce). Going back carries the screen on to the right as the previous one comes in; a back that stays (a previous step, held by unsaved changes) springs it back. With reduced motion it still follows the finger and settles with a fade. The thresholds are named constants in `lib/motion` (`SWIPE_COMMIT_DISTANCE`, `SWIPE_COMMIT_VELOCITY`, `SWIPE_LOCK_DISTANCE`, `SWIPE_LOCK_RATIO`, `SWIPE_SYSTEM_EDGE`), for tuning on a device. A back the browser animated itself (Safari's edge swipe, Android's predictive back) isn't animated again (`PopStateEvent.hasUAVisualTransition`).

### Folding
Every `details` opens and closes by height (ease in-out) through one global rule on `::details-content` with keyword size interpolation: it opens over base and closes over fast. Items that grow in and fold away (Today's diagnosis cards, a card's recovery line; `collapse()` in `components/transitions`) do the same: in over base, away over fast. Browsers without keyword size interpolation snap open as before; reduced motion and print never animate.

### Haptics
On Android the phone answers a vote, and only a vote, through one helper (`haptic(kind)` in `lib/haptics`): logging the minimum version 10ms (a tap, a quantitative value that completes the period, onboarding's first check-in), the full version 20ms, a milestone showing 15/60/15. Never on navigation, ordinary buttons, undo or the swipe back, so a vibration always means a vote. Where the vibration API is missing (iOS, most desktops) it does nothing and everything else behaves the same. No setting: it is short enough not to need one.

## Components

### Buttons
Tactile and calm: big enough to hit without looking, quiet at rest.
- **Shape:** gently rounded (10px), minimum 44px tall, 16px horizontal padding, 8px icon gap, 20px icons.
- **Icon sizes:** 16px inline with text, 20px inside controls, 24px for navigation (back, settings, Today's shortcuts) and celebrations. Nothing under 16px except a decorative mark whose element already says it in words (the check inside a calendar day).
- **Primary:** Cricket Green fill with On Fill semibold text. One per view: the next step.
- **Hover / Press / Focus:** hover drops the fill to 90% opacity; pressing shrinks the button to 97% with a pressed fill (see Motion); focus shows a 3px Cricket Green outline 2px away from the control. Disabled is 50% opacity.
- **Secondary:** Sage Wash fill, Ink Pine text; hover at 80%. Used for alternatives and Today's "New habit".
- **Ghost:** transparent, Moss Glow on hover. Icon buttons (back, settings, card actions) are ghost at 44×44 through the `icon` size, never by hand; card actions add a hairline border.
- **Destructive:** Ember Red fill with On Fill text, the `destructive` variant. Only to confirm destroying data (deleting a habit); never for a failure. The button that leads to that confirmation (delete, restore a backup) is `destructive-ghost`: Ember Red text and 1px outline, no fill.

### Cards / Containers
- **Corner Style:** 12px.
- **Background:** Card White on Paper Cream.
- **Shadow Strategy:** none (see Elevation).
- **Border:** 1px Linen Line.
- **Internal Padding:** 16px for cards; 12px for inline panels (a form or a note under a habit, a list row); 8px for a menu of full-width buttons; a folding card (`<details>`) pads its summary and body instead.
- **In code:** `Card` / `cardVariants` (`components/ui/card`), never `rounded-lg border bg-card` by hand.

### Inputs / Fields
- **Style:** Card White fill, 1px Pebble Stroke border, 10px radius, 44px tall, 8px × 12px padding, 16px text. Native `<select>`, date and time controls are styled the same and keep their system behavior (`color-scheme: light dark`).
- **Focus:** the same 3px Cricket Green ring as every control, 2px off the field.
- **Error / Disabled:** Ember Red border via `aria-invalid`; disabled at 50% opacity.
- **Labels:** always visible above the field, Label style.

### Navigation
No tab bar. A compact header (back chevron in Cricket Green, screen title, an optional edit icon, settings gear) and, at the bottom of Today, "New habit" (secondary, full width) above a row of three ghost shortcuts with icon and label: identities, weekly review, archived habits. Today has no filled primary: the habit cards are its action. Back goes where the person came from (identity → habit → back is the identity; the review keeps its week); only when nothing in the app is behind (a shared link) does it fall back to the route's parent. Every detail screen edits its own object from the header: a habit's pencil opens its edit page, an identity's opens rename and archive in place.

### Habit Card (signature)
The whole card is the button: **tap logs the minimum version, long press (500ms) the full one.** While holding, a Cricket Green ring draws over the circle's border (waits 120ms so taps never flash it, then linear to 500ms; retracts over fast on early release; it stays closed until the done state replaces it; with reduced motion the whole ring fades in over the same time instead of drawing). Done cards show no ring.
- **Rest:** white card, 64px minimum, 16px padding, a 40px empty circle in Pebble Stroke, the habit name in Title, then the intention phrase (or, without one, the minimum version: never both), environment and reward in Lichen Grey, a Lichen Grey metadata line (identity · counter · status; the gesture hint only until 7 days with check-ins) and the streak caption (hidden at 0, no "best" while it is the best). The button is named by the habit alone; everything else is its description.
- **Done:** Moss Glow fill, Cricket Green border, filled green circle with a check, text drops to Lichen Grey, and a 2px stroke draws through the name over the slow step (`--motion-slow`, ease out; instant with reduced motion). Casting the vote is a moment: the check pops in (scale 0.5 to 1, base, ease out; `animate-check-pop`) and the card eases into its fill and edge over the slow step (`done-transition`; the press stays fast), both instant with reduced motion. Cards already done when Today opens just sit.
- **Stable height:** done dims every line instead of removing it, so the list never jumps under the thumb. Removing a check-in (re-tap or menu) shows a quiet "Check-in removed · Redo" bar in the floating stack at the bottom for 5s (Escape dismisses it); Redo puts the same log back.
- **Recovery:** 2px Cricket Green border plus a green "minimum version" suggestion line. Sorted to the top of Today.
- **Avoid habits:** not tappable; a secondary "I slipped" button, and a dashed border once a relapse is logged.
- **Side actions:** two stacked 44×44px bordered ghost buttons, fixed size at the card's top (they never stretch) (calendar, more options). "More options" opens a bottom sheet titled with the habit that duplicates every gesture as a button, the accessible alternative to the long press: "Log" (minimum, full, note, undo) and "Organize" (edit, skip, pause). Skipping and pausing wait folded behind their own row; the list never moves under the sheet.

### Bottom Sheet
`Sheet` (`components/ui/sheet`): the native modal `<dialog>` docked to the bottom of the column, 16px top corners, at most 85% of the screen and scrolling inside, the safe-area inset below. Title on the left, a 44×44 "Close" on the right; Escape, the backdrop and "Close" all close it, and focus goes back to the button that opened it as soon as it starts leaving, not after its exit: the page is usable again at once while the sheet sinks away, closed and inert (`useModal`). Groups (`SheetGroup`) sit under a small Lichen Grey label. It floats, so it takes a shadow. It rises from below the screen's edge, whole (slow, ease out) as its backdrop fades in, and sinks back the way it came (base, ease in) as the dim fades out; with reduced motion it fades in and out in place (`sheetRise`).

### Celebration Toast (signature)
"+1 vote · [identity]" in a Cricket Green bar fixed to the bottom of the column, with an "Add note" secondary button. Fades, scales and slides in; leaves after 5s unless focused; Escape dismisses. Only the sentence is a live region (announced once); the button sits outside it and opens the note editor, which takes focus. The milestone celebration is its larger sibling, in the same floating stack at the bottom, just above the toast, by the thumb and never over the header: white card, 2px green border, party icon, 16px radius.

### Focus and Selection
- **Focus** (`focus-ring`): a 3px Cricket Green outline 2px away from the control, identical on buttons, links, chips, fields and calendar days. An outline, so the gap is transparent on any surface and it survives forced colors. The one exception (`focus-ring-inset`): a summary that fills its folding card draws the ring inside.
- **Selection** (`selected`): a 2px Cricket Green edge on Moss Glow, for a chosen radio card, chip or language. Never a ring and never ink: rings are focus.
- **The calendar's selected day** (`selected-day`): the same pair as a double line (edge, a gap of Card White, a thin inner line), because a single green edge on Moss Glow already means "minimum version" there. It replaces the day's status look; the panel below names the status.

### Feedback, Empty and Loading
- **Notices** (`Notice`): the answer to an action ("Saved", "Moved to position 2") in Label, Cricket Green, as a `role="status"` that always exists and takes no room while empty. Screen-reader-only when the screen already shows the change.
- **Empty states** (`EmptyState`): one muted sentence, plus the action that fills it when there is one.
- **Loading** (`ScreenSkeleton`): while a screen's code or data loads, a title bar and two card outlines in Oat Mist, pulsing (static with reduced motion), shown after 150ms so fast loads don't flash. Never an empty viewport.

### Confirmations
- **Replacing all data or losing a draft:** a modal `ConfirmDialog` on the native `<dialog>` (focus trapped, Escape cancels, focus returns to the trigger as soon as it starts leaving, while it fades out closed and inert), focus starting on the safe option. It grows gently into place (base) as its backdrop fades in. Its confirm button is `destructive` when data is destroyed.
- **Deleting a habit, applying a suggestion:** in place, as a group named by its question, focus on Cancel, Escape cancels.

## Do's and Don'ts

### Do:
- **Do** keep every tap target at least 44px and every focus ring visible (3px Cricket Green, `focus-ring`).
- **Do** mark what's selected with a 2px Cricket Green edge on Moss Glow (`selected`); a ring only ever means focus.
- **Do** pair every state color with a second signal: border weight, dashed border, an icon or a sentence.
- **Do** keep Cricket Green for done, recovery, the primary action and focus (The One Voice Rule).
- **Do** use theme tokens for every color so light, dark and print stay correct; charts take `currentColor` from Cricket Green.
- **Do** keep motion to acknowledgement and spatial orientation, nothing decorative (no bounce, parallax or flourish), at most 700ms, from the motion tokens, and wrapped for reduced motion (`motion-safe` / `motion-reduce`).
- **Do** write all copy in sentence case, short, in Pepita's voice.

### Don't:
- **Don't** show failure, missed days or relapses in red (The Never Red Rule).
- **Don't** add shadows to anything that stays on the page (The Floating-Only Shadow Rule).
- **Don't** add a mascot, avatar, currency, badges or RPG visuals; Pepita is only a voice.
- **Don't** make the streak visually prominent; votes and strength lead, the streak is a caption.
- **Don't** introduce a second typeface or uppercase tracked labels.
- **Don't** break the single column into a desktop grid.
