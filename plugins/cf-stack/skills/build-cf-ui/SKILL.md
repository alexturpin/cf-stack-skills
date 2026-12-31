---
name: build-cf-ui
description: Build or refactor CF Mantine UI, including date/time pickers, typed TanStack Router navigation, layouts, AppShell, modals, notifications, Tabler icons, loading states, themes, and CSS Modules. Use for Mantine components, providers, navigation adapters, responsive UI, or visual interaction work. Do not use for TanStack Form behavior or route data architecture unless UI integration requires it.
---

# Build CF UI

Use the installed Mantine major and current documentation. Do not carry Mantine 8 examples into a newer application.

## Ground the change

1. Read installed Mantine versions, provider setup, global style imports, theme, existing link adapters, CSS Modules, and adjacent components.
2. Select documentation matching the installed major. Start with https://mantine.dev/llms.txt and follow only relevant pages.
3. Use official Mantine combobox or custom-component skills when installed and applicable. Do not load Mantine's form skill for CF forms.

## Exercise UI restraint

Do not add the following by default:

- **Explanatory subtitles** beneath page titles, section headings, or form titles.
- **Reassurance copy** describing convenience, simplicity, privacy, or expected behavior.
- **Instructional copy** explaining self-evident controls or repeating their labels.
- **Marketing copy** including slogans, promotional language, aspirational greetings, and feature summaries within application interfaces.
- **Implementation details** exposing architectural decisions, technical constraints, development instructions, or requirements from the original prompt.
- **Passive status indicators** advertising normal operation, such as Live, Connected, Synced, or Online. Surface meaningful exceptions and actionable failures.
- **Redundant navigation** duplicating readily discoverable actions.
- **Unrequested help affordances** such as How it works buttons, onboarding panels, and explanatory modals.
- **Decorative metadata** including eyebrow labels, arbitrary numbering, category pills, and badges that repeat existing information.
- **Excessive containment** including nested cards, individually boxed fields, and unnecessary bordered sections. Prefer spacing, alignment, typography, and dividers to establish hierarchy.
- **Decorative iconography** including emojis and icons automatically attached to every heading, label, button, or list item.
- **Gratuitous visual effects** including pulsing indicators, animated borders, ambient glows, and motion unrelated to interaction or state changes.

Include these only when explicitly requested, required for accessibility or compliance, integral to an established design language, or necessary to prevent a specific, identifiable user mistake or misunderstanding.

General claims of improved clarity, discoverability, visual interest, professionalism, or polish are insufficient justification.

## Compose the application shell

- Mount the Mantine provider and required package styles once at the root.
- Install `@mantine/notifications` at the same current major as the other Mantine packages.
- Import `@mantine/notifications/styles.css` once at the root after `@mantine/core/styles.css`.
- Render exactly one `Notifications` component inside `MantineProvider`; it is a component, not a provider wrapper.
- Preserve the modal manager used by the application.
- Keep theme tokens in the theme and component-specific layout in CSS Modules or component props.
- Prefer Mantine responsive APIs and semantic components over ad-hoc div systems.
- Prefer Mantine responsive props or component-scoped CSS Modules whose cascade order is understood. Verify computed visibility when Mantine display utilities and application CSS target the same element.
- Use `@tabler/icons-react` consistently, with static named imports at the point of use, such as `import { IconSearch } from '@tabler/icons-react'`, so production bundlers can tree-shake unused icons.
- For data-driven icon choices, use an explicit map of named imports containing only the supported icons. Avoid whole-library namespace imports and dynamic lookups such as `Icons[name]`, which can retain the entire icon set.
- Provide accessible labels for icon-only controls and hide decorative icons from assistive technology.

Consult the official [Tabler React icon guide](https://tabler.io/guides/how-to-use-svg-icons-in-react) for import and bundle-size guidance.

## Integrate typed navigation

Treat the following as URL state by default.

- Active tabs and subtabs.
- Selected sections, categories, and views.
- Display modes, sorting, filters, and pagination.
- Committed search queries.

Users should be able to refresh, bookmark, share, or open a link in another tab and arrive at the same view. Follow `$build-cf-routes` for URL state and history behavior.

Use local component state for transient interactions such as open menus, tooltips, uncommitted input, and unsaved drafts. Keep sensitive values out of URLs.

Do not use local state merely because a component provides a convenient `defaultValue` or `onChange` API.

- Adapt Mantine anchors, buttons, and navigation components with TanStack Router's installed typed link API.
- Keep `to`, params, search, hash, and active state typed end to end.
- Centralize reusable link adapters rather than adding casts at every call site.
- Do not suppress link type errors with broad `@ts-expect-error` comments; correct the adapter types or isolate a documented upstream mismatch.
- Use actual links for navigation and buttons for actions.

## Loading and feedback

- Use Skeleton for loading UI and give it the same dimensions as final content to avoid layout shift.
- Use Mantine Notifications for non-blocking success, failure, background-operation, and global feedback. Use a stable notification ID when a pending notification must be updated on completion.
- Keep field validation and persistent actionable errors inline instead of duplicating them as toasts.
- Use the shared Mantine modal manager for confirmations and decisions; use local modal state for feature-local interactions.
- Do not use `alert` or `window.confirm`. For navigation blocking, pair a Mantine confirmation modal with TanStack Router `useBlocker` resolver controls.
- Preserve keyboard operation, focus management, labels, and reduced-motion behavior.

Consult the installed-major notifications documentation before changing setup or APIs: https://mantine.dev/x/notifications/.

## Keep forms separate

Use `$build-cf-forms` for validation and form state. Mantine supplies presentation; TanStack Form owns the form model. Never add `@mantine/form` to a CF application.

## Date and time inputs

- Use `@mantine/dates` pickers by default for all user-selected dates, months, years, times, and date-times, including filters outside forms. Choose `DatePickerInput`, `MonthPickerInput`, `YearPickerInput`, `TimePicker`, or `DateTimePicker` for the value being selected; use `DateInput` when typed date entry is needed. Check the installed major's API and value types.
- Install missing `@mantine/dates` at the same version as the application's other Mantine packages and its required `dayjs` dependency. Import `@mantine/dates/styles.css` once at the root after Mantine core styles.
- Native browser date/time controls require an explicit user request. This includes HTML inputs and Mantine `TextInput`/`Input` with `type="date"`, `"month"`, `"time"`, or `"datetime-local"`; styling these does not provide a Mantine picker. Use `TimePicker` for time selection rather than the native-backed `TimeInput`.
- Preserve the application's locale and week-start conventions through the installed dates APIs; add localization only when requested. Use `$build-cf-forms` for field adapters and date/time value conversion.

Consult the installed-major dates documentation before setup or component selection: https://mantine.dev/dates/getting-started/.

## Verify

- Explicitly audit the finished interface against every category in “Exercise UI restraint.” Remove matching elements unless they satisfy a stated exception. Do not introduce replacement elements merely to fill the resulting space.
- Check current Mantine API signatures rather than trusting copied examples.
- Inspect changed date/time controls and confirm they use the appropriate Mantine picker, with dates styles loaded. Verify picker opening, keyboard entry/selection, clearing, bounds, and locale behavior when applicable; account for every native-control exception with the user's explicit request.
- Test narrow and wide layouts, keyboard navigation, active links, pending states, notification deduplication/update behavior, and modal focus.
- When browser tooling is available and the product does not define its own viewport matrix, verify representative widths around 360, 768, and 1280 pixels. Check the actual breakpoint boundaries, not only the smallest and largest screenshots.
- Assert that `document.documentElement.scrollWidth <= document.documentElement.clientWidth` unless horizontal scrolling is an intentional, contained interaction. Inspect computed display/visibility for responsive alternatives so hidden controls do not disagree with visible content.
- Verify long translated or user-generated labels at the narrow viewport when that content is in scope.
- Run `pnpm run format:check`, `pnpm run lint`, `pnpm run typecheck`, relevant tests, and `pnpm run build`.
