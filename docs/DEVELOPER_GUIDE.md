# Developer guide

The project uses a single npm lockfile. For source development, first run `npm.cmd ci`. Next.js owns the top-level app directory. Screen modules live in apps/web. Shared TypeScript code uses regular imports under packages. There is no need to link workspaces or run multiple services.

- `npm run dev` starts Next.js with fast refresh when installed. Without dependencies it runs the packaged local build.
- `npm run build:local` updates the inspector worker, portable browser, server, CLI, MCP process and license notices using esbuild. Rebuild whenever source changes.
- `npm run local` launches the packaged server. `npm run test:local` uses only Node built-ins to test it and the MCP process.
- `npm run typecheck` checks source and tests.
- `npm test` runs the Vitest suite. Database tests use memory or disposable files.
- `npm run verify` runs type checking, portable bundling, unit tests, packaged integration tests and an optimized Next.js build.
- `npm run start` runs a built copy locally.

## Browser suite

Build first. These steps require a one-time browser download.

```powershell
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:e2e
npm.cmd run test:e2e:local
```

Playwright starts production mode on port 3241 or the packaged server on port 3242 with a separate temporary folder. It exercises inspector and review scenarios at desktop and mobile sizes in Chromium. It does not use the normal database. The tests leave only synthetic records in the temporary folder. A successful `--list` verifies discovery only. The CI file runs on a future push to main, a pull request or a manual dispatch. It requests repository read access only and does not publish artifacts.

## Local API contract

The React app calls GET and POST on `/api/workspace`. Requests require the app header, a recognized loopback host and matching browser origin for writes. A process-local traffic guard limits requests to 240 per minute. A JSON command is limited to 4096 bytes. The API returns a full local workspace for small personal projects. For a large history, add paging before expanding scope.

- `create` takes an alias and release label.
- `import` takes two aliases and a validated decision code. Unknown JSON fields never become part of the new draft.
- `removeSnapshot` takes a project ID, revision and one snapshot ID from that project.
- `rename` updates draft labels. Earlier reports retain their saved labels.
- `decide` selects one catalog item and one status.
- `snapshot` writes a dated copy of the current checklist.
- `restart` starts another release and preserves any changed draft with answers.
- `delete` removes the selected project and related reports after UI confirmation.

Every change to an existing project includes its current revision. A stale write returns 409. Use the same schema for any future client. The server has no generic file, network or command runner.

## Change management

Preserve old snapshot semantics. Give changed questions a new ID if their meaning changes. Keep migrations explicit and test them using synthetic data. Additional languages would need corresponding input validation and PDF font support. New authoring templates need tests for every permission branch and clear scope notes. Avoid external assets and never attach private reports to CI jobs.


## Integrations

The same first-party request guard protects POST on /api/assistant. The check operation returns the availability of one model. The explain operation takes a fixed decision code and a recognized topic. The config operation returns a local Node command for the exact supplied decision code. Keep the code order stable within VC1. See [integration details](INTEGRATIONS.md).

## Inspector development

The browser worker is built independently of Next.js. Run `npm run build:local` after editing the inspector engine, then reload the page. The worker is bundled at `public/inspector-worker.js`. The command line entry is `runtime/inspect.cjs`. Both use the same core under `packages/inspector`.

The `/api/page` POST handler accepts an approved URL for one HTML document. Never add arbitrary user-supplied headers or forward cookies. The `coach` command of `/api/assistant` accepts only two recognized category labels. Test the live-page form with a controlled fixture, and test the optional model separately from deterministic checks.

The packaged runtime and public worker are included so a clean source ZIP works immediately. For a fresh build use `npm run verify`. The workflow checks both browser hosts on Linux and the portable runtime on Windows.
