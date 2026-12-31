# Shared UI

The theme, layout, and generic components and helpers used by every app frontend. Apps import it as
`@shared/ui/<path>`. The suite-wide standards, including the design language rules, are in the root
[AGENTS.md](../../AGENTS.md).

- Nothing here knows about any app: no app routes, API types, environment variables, or domain words. Anything an
  app supplies, such as navigation items or labels, comes in through props.
- Files import each other by relative path. The `@/` alias belongs to each app and does not exist here.
- Mark a component `"use client"` when it uses state, effects, or browser APIs, or passes functions to MUI components,
  such as an `sx` callback. Server components in the apps render these components, and a missing directive shows up
  only as a server rendering error when the page is loaded directly.
- `package.json` records the libraries this code needs, as peer dependencies the apps provide. Add one when importing a
  library that is not listed.
- Changing a component changes it in every app. Check each app that uses it.
