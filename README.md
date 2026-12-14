# People Directory Challenge

A small React SSR demonstration with a shared URL-based caching fetch implementation.

## Requirements

- Node.js 18 or newer
- npm

## Setup and running

```bash
npm install
npm start
```

Open <http://localhost:3000>.

- `/appWithSSRData` preloads data on the server and transfers the cache to the browser.
- `/appWithoutSSRData` starts without server data and fetches once in the browser.

## Available scripts

- `npm start` - builds both bundles and starts the Fastify server.
- `npm run build` - creates the server and browser bundles in `dist/` using esbuild.
- `npm run typecheck` - validates TypeScript with `tsc --noEmit`.
- `npm test` - runs the repository's type-check validation.

The build script uses Node's filesystem APIs instead of shell-specific commands such as `rm`, `mkdir`, or `cp`, so it works on Windows, macOS, and Linux.

## Caching fetch implementation

`caching-fetch-library/cachingFetch.ts` provides three behaviors:

1. `useCachingFetch(url)` caches by URL, deduplicates concurrent requests, exposes loading/data/error state, and subscribes React components to cache updates.
2. `preloadCachingFetch(url)` awaits the fetch on the server and populates the same cache for SSR.
3. `serializeCache()` / `initializeCache()` URI-encode and restore cached successful responses across SSR and browser hydration.

`wipeCache()` clears entries and in-flight request state between server routes. Cache resets also prevent stale completions from repopulating data after a reset.

## Configuration choices

- esbuild remains the build tool because it is already in the project and provides a fast, minimal setup.
- A Node build script replaces shell-only build commands for cross-platform compatibility.
- TypeScript strict mode is enabled in `tsconfig.json`; `tsc --noEmit` is exposed as a repeatable validation command.
- MSW continues to supply deterministic mock API responses so the project can run without external network access.

## Known issues and next steps

- The validation script is limited to TypeScript checking; there is no browser or unit-test framework in the original project.
- The fetch cache has no TTL or stale-while-revalidate policy. Production use would need cache expiry and invalidation rules.
- Error responses are kept for the lifetime of the in-memory cache unless the cache is wiped.
- Serialized caches are intended only for the short-lived SSR document and are not persisted.
- `fastify.listen` uses a fixed port (`3000`). Production configuration would derive host and port from environment variables.
- A future test suite could cover concurrent deduplication, failed fetches, SSR transfer, cache wiping, and malformed serialized data.
