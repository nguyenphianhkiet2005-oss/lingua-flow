# LinguaFlow Design System

## Direction

LinguaFlow uses a calm, editorial learning interface: navy text, soft surfaces, purple/blue primary actions, cyan support accents, rounded panels, and restrained shadows. The system supports both focused video learning and richer Academy/News discovery without turning every screen into a dashboard.

## Tokens

Global CSS variables in `src/app/globals.css` define background, surface, soft surface, text, muted text, border, primary, cyan, danger, and shadow tokens. Components must use those tokens rather than introducing page-specific colors.

## Typography and spacing

- Page titles: one clear H1 per route, responsive clamp sizing.
- Section headings: H2 for a meaningful group; eyebrow labels are uppercase metadata only.
- Body copy: readable line-height between 1.5 and 1.8 for lesson content.
- Spacing follows a compact 8px rhythm, with 12–24px panel gaps and 16–24px card padding.

## Components

- `AppShell` and `Sidebar` provide global navigation and theme controls.
- `.content-card` is the shared surface for focused content.
- `.primary-button` is for the single main action; `.secondary-button` is for navigation or supporting actions.
- Empty, draft, unavailable, and error states must explain what is true and what the learner can do next.
- Academy uses level chips and explicit `Coming Soon` labels; Daily News does not render an unverified story as content.

## Responsive and accessibility rules

Desktop uses multi-column layouts where content benefits from comparison. Tablet collapses secondary columns. Mobile uses one column, comfortable touch targets, no horizontal overflow, and preserves reading order. Focus outlines must remain visible, controls need accessible labels, and animations must be disabled or reduced under `prefers-reduced-motion: reduce`.

## Quality boundary

No decorative asset, course, news story, or button may imply functionality that is not implemented or verified. Existing video-learning and extension behavior are protected from global styling changes.
