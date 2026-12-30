<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Finance frontend

- `framework/` holds code shared within this app that is about finance, or that the hub work will replace: the
  application shell, the API client and its error handling, authentication, balance trend charts, and goal history.
  Generic code goes in `packages/ui` and is imported as `@shared/ui/...`.
- Server components and server actions call the backend through `createApiClient`
  (`framework/data/createApiClient.ts`), which adds the signed-in user's token.
