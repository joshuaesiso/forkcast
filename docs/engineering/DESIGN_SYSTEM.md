# FORKCAST design system

**Status:** The design direction is implemented in the current FORKCAST interface. This document records that direction and its component conventions, along with requirements that still need verification. It adapts the existing Tailwind 4 and Geist setup and does not require a new UI or icon dependency.

Accessibility requirements below have not been formally verified. This document does not claim WCAG conformance or completed browser accessibility testing.

## Visual direction

Use a dark editorial canvas with generous negative space, crisp type hierarchy, and low-intensity accent color. The interface should feel considered and calm while helping people examine consequential choices. Use violet and cyan as the primary accents; reserve a muted warm tone for the Warning scenario. Avoid visual treatments that imply a scenario is a measured forecast or guaranteed outcome.

## Colour tokens

| Token | Proposed value | Use |
| --- | --- | --- |
| `canvas` | `#0B0A10` | Main page background. |
| `surface` | `#12111A` | Scenario cards, form panels, and navigation surfaces. |
| `surface-raised` | `#1A1924` | Hovered or nested panels and input backgrounds. |
| `border` | `#34313F` | Card edges, separators, and input borders. |
| `text-primary` | `#F5F2FA` | Main copy and headings. |
| `text-secondary` | `#B8B2C4` | Supporting copy and labels. |
| `text-muted` | `#8B8498` | Timestamps, hints, and low-priority metadata; not for essential instructions. |
| `violet` | `#A78BFA` | Primary action, active selection, and Twist identity. |
| `violet-soft` | `#C9B9FF` | Violet text/highlight on dark surfaces. |
| `cyan` | `#72D9E8` | Breakthrough identity and secondary highlights. |
| `warning` | `#F0B77A` | Warning identity and caution markers. |
| `error` | `#FF9292` | Form/API error text and error border. |

Keep scenario identity visible through a label, icon or shape, and accent treatment; never rely on color alone. Use accent color sparingly so scenario tags and actions remain clear. Check actual text/background pairs for WCAG AA contrast during UI implementation, adjusting the proposed values if needed.

## Typography

- **Display:** Georgia or a system Baskerville/serif stack for editorial page titles and major scenario titles. This gives the interface an elegant serif voice without adding a font package or a build-time font download.
- **Interface:** Existing Geist Sans, already exposed as `--font-geist-sans`, for controls, body copy, navigation, labels, and scenario details.
- **Metadata:** Existing Geist Mono only for compact nonessential identifiers or structured labels; avoid using it for long reading text.
- Use a restrained scale: display headings around 40–56 px on desktop and 34–42 px on mobile; section headings 24–32 px; body 16–18 px with comfortable line height; helper text no smaller than 14 px where practical.
- Align the `body` font rule with the selected interface token so global styles and Tailwind font utilities do not compete.

### Scenario comparison and evidence

- Keep comparison analysis text at 16 px where the layout allows and never below 14 px. Preserve a comfortable line height when the comparison columns narrow or stack on mobile.
- Keep source evidence excerpts at least 14 px. Their “Original” and “Alternative” labels should remain at least 12 px and visually distinct from the excerpt without becoming tiny metadata.
- Keep comparison categories and supporting explanations at 14 px or larger when they carry instructions or meaning. Reserve smaller type and muted color for nonessential metadata only; do not apply metadata styling to analysis, evidence, or important qualifications.
- Use the existing interface font and current responsive comparison layout. Do not add a font dependency or change the visual direction to make this content readable.

## Spacing, shape, and layout

- Base spacing on a 4 px rhythm: 4, 8, 12, 16, 24, 32, 48, and 64 px.
- The original approximately 1200 px maximum content width was a design proposal. The current CSS implementation uses a 1320 px maximum width for the centered `.site-shell`; retain responsive page gutters of 20–24 px on small screens and 40–64 px on wide screens.
- Use card radii around 16–20 px and control radii around 10–12 px. Keep borders thin and shadows soft; separate surfaces with tone and whitespace before adding glow.
- On desktop, show the three initial scenarios in a balanced three-column grid when content length allows. On narrow screens, stack cards in a deliberate reading order and keep primary actions full-width where useful.
- For branch comparison, use two columns on wide screens and vertically stacked, clearly labeled original/alternative sections on mobile. Preserve the changed variable and branch relationship in the heading.
- Build timelines as semantic ordered lists. On mobile, a simple vertical line or left rule is easier to read than a horizontally scrolling timeline.

## Component conventions

- Keep App Router pages and layout as Server Components by default. Add small Client Components only where browser interaction, state, or animation requires them, following the installed Next.js 16.4.6 guidance.
- Prefer semantic HTML (`main`, `section`, `article`, `form`, `fieldset`, `ol`, `button`) before generic wrappers. Every control needs an explicit accessible name.
- Use one scenario card component with a typed scenario kind (`breakthrough`, `twist`, or `warning`) and token-driven variants rather than three independently styled implementations.
- Keep component props explicit and data-shaped: scenario cards receive validated scenario data; timeline items receive a timeframe and event; form controls receive a label, value, and error state.
- Use Lucide React for familiar functional icons if needed. Icons that add meaning need accessible text; decorative icons should be hidden from assistive technology.
- Prefer CSS transitions for simple hover/focus changes. Use Framer Motion only for small, purposeful transitions and keep it within the narrow interactive boundary.

## Interaction states and motion

Provide visible default, hover, active, keyboard-focus, disabled, loading, selected, and error states for interactive elements. Use `:focus-visible` with a clear ring that contrasts against the dark surface. Disabled controls need a visibly disabled state and must not be the only way to understand why an action cannot run.

The generation flow should show an honest indeterminate loading state without inventing progress percentages. Retain the user's form text after a recoverable error and provide a clear retry action. When results arrive, announce a concise status and move focus only when it supports the user's task; do not steal focus while the user is reading.

Respect `prefers-reduced-motion`. Keep transitions brief and optional, avoid parallax and looping effects, and ensure content remains available if animation is disabled or fails.

## Accessibility requirements

These remain requirements, not verified outcomes. WCAG conformance and browser accessibility testing have not been formally verified or completed.

- Meet WCAG 2.2 AA contrast for text and meaningful controls; verify tokens against their actual backgrounds.
- Use a logical heading hierarchy, one clear page-level heading, associated labels, useful help text, and inline errors linked with `aria-describedby`.
- Keep all actions usable by keyboard with a visible focus indicator; do not encode actions as clickable `div` elements.
- Announce asynchronous loading, completion, and recoverable errors with an appropriate polite live region. Avoid announcing every incremental visual change.
- Identify scenario type, original/alternative branch, and timeline order in text, not just color, icons, or layout position.
- Ensure touch targets are at least 44 by 44 CSS pixels where practical, and test at mobile widths and zoom.
- Preserve user input after validation/provider errors and make error messages actionable without exposing provider internals.
- Avoid flashing, auto-playing, or motion that can distract from consequential decision content.
