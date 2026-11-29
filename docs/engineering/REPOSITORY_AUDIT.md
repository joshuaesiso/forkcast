# Historical baseline audit — 2026-11-28

> **Pre-implementation baseline.** This document records the original starter repository before FORKCAST implementation. Later implementation work has superseded its repository-state findings. The date, branch, observations, and findings below are retained as historical evidence and should not be read as a description of the current repository.

# FORKCAST repository audit

**Audit date:** 2026-11-28
**Branch:** `chore/codex-repository-audit`
**Scope:** Read-only review of the existing application, configuration, dependencies, environment handling, and repository state. No application code or configuration was changed for this audit.

## Summary

FORKCAST is currently a small, uncustomized Next.js App Router starter. It has a single starter homepage, root layout and global stylesheet, a few starter SVG assets, and no decision, scenario, API, or persistence implementation. The requested AI, validation, animation, and icon packages are already declared, but the application does not import them yet.

There was no existing `docs/` directory or equivalent engineering audit, design system, or implementation plan. This document and the two companion documents were therefore created as the requested foundation.

## Repository state

- The current branch is `chore/codex-repository-audit`; it was not changed.
- The working tree was clean before these documents were added.
- The latest commit observed was `dea3753 chore: add FORKCAST application dependencies`.
- `node_modules/`, `.next/`, and `.vercel/` exist locally. `.next/` and `.vercel/` are ignored; `node_modules/` and generated Next files are ignored as well.
- No `.env*` files or environment-variable references were found in the tracked application files. No API key was read or requested.

## Structure inspected

| Path | Existing contents / role |
| --- | --- |
| `src/app/page.tsx` | Only page route (`/`); default create-next-app starter UI. |
| `src/app/layout.tsx` | Root App Router layout, Geist font setup, generic starter metadata. |
| `src/app/globals.css` | Tailwind CSS import, starter background/foreground variables, system color preference, and body styles. |
| `src/app/favicon.ico` | Starter favicon. |
| `public/` | Starter Next.js, Vercel, file, globe, and window SVGs. |
| `package.json`, `package-lock.json` | npm manifest and lockfile. Scripts are `dev`, `build`, `start`, and `lint`; no test or standalone type-check script exists. |
| `tsconfig.json` | Strict TypeScript, `noEmit`, bundler module resolution, Next plugin, and `@/*` alias to `src/*`. JavaScript is allowed. |
| `eslint.config.mjs` | ESLint 9 flat config using Next Core Web Vitals and Next TypeScript presets. |
| `next.config.ts` | Next.js options include `cacheComponents: true`, `partialPrefetching: true`, and a custom Turbopack CSS loader rule for Tailwind. |
| `AGENTS.md` | Repository instruction to consult the installed Next.js docs before writing code; it also notes that `next dev` maintains the instruction block. |
| `README.md` | Unmodified create-next-app setup and deployment instructions. |
| `.gitignore` | Ignores build output, dependencies, `.vercel/`, and all `.env*` files. |

The installed Next.js version is **16.4.6**. The corresponding guides under `node_modules/next/dist/docs/` were consulted for App Router project structure, Server and Client Components, Route Handlers, environment variables, Cache Components, and error handling. In this version, Route Handlers follow the installed Cache Components model; generation requests should use request-specific `POST` handlers and must not be put behind a shared result cache.

## Existing implementation details

- `src/app/page.tsx` renders the standard starter links and Next.js logo; it has no FORKCAST experience or form.
- `src/app/layout.tsx` declares the title `Create Next App` and a generated description. It loads `Geist` and `Geist_Mono` with `next/font/google` and exposes their CSS variables.
- `src/app/globals.css` imports Tailwind 4 with `@import "tailwindcss"`. It defines light/dark starter colors and maps the sans and mono theme fonts to Geist variables. The `body` rule separately sets Arial/Helvetica, so the global default and Tailwind `font-sans` usage are not fully aligned.
- The page and root layout are server-rendered by default; there are no `use client` boundaries, forms, reusable product components, or client state today.
- `next.config.ts` opts into Cache Components and Partial Prefetching. The installed Next.js docs say a `GET` Route Handler can be prerendered when deterministic; request-body generation should be implemented as `POST` handlers.
- The TypeScript configuration is strict and includes Next-generated type directories, but no explicit `typecheck` npm script is provided.

## Dependency review

Versions below are declared in `package.json`; compatible locked versions are recorded in `package-lock.json`.

| Package(s) | Current role / audit finding |
| --- | --- |
| `next` 16.4.6, `react` / `react-dom` 19.3.0 | App Router and UI runtime. |
| `tailwindcss` 4.3.3, `@tailwindcss/turbopack` 4.3.3 | Styling and the configured Turbopack CSS rule. |
| `openai` `^7.65.0` | Present for planned model requests; no application import exists. |
| `zod` `^4.6.7` | Present for planned input/output schemas; no application import exists. |
| `framer-motion` `^14.14.0` | Present but not currently imported. Use only for purposeful, restrained interaction; keep motion within client components. |
| `lucide-react` `^1.82.0` | Present but not currently imported. Prefer it over bespoke icon dependencies if icons are needed. |
| `eslint` 9 and `eslint-config-next` 16.4.6 | Lint tooling, aligned by major Next.js version. |
| TypeScript and `@types/*` | Type checking and React/Node declarations. |

No dependency additions, removals, or updates are recommended as part of this audit. Reassess unused packages after the product UI is implemented rather than removing dependencies preemptively.

## Environment and deployment review

- `.gitignore` ignores `.env*`, which helps prevent local secrets from being committed. It also ignores a potential `.env.example`; if a future example is needed, add an explicit safe exception without adding secret values.
- No env template, env validation module, or variable use currently exists. Keep the OpenAI secret server-only (for example, an `OPENAI_API_KEY` runtime variable) and never use a `NEXT_PUBLIC_` prefix for it.
- `.vercel/` contains local Vercel project files but is ignored and not tracked. No Vercel project configuration was changed or evaluated for remote settings.
- The root layout's `next/font/google` imports can make a clean build depend on font download availability unless the font assets are available to the build. The build was not run, so this is an item to verify in CI/deployment rather than a confirmed failure.
- There is no automated test script or test framework configuration. The available baseline checks are lint and build; neither was run during this docs-only assignment.

## Risks and recommendations

| Area | Evidence | Risk / recommendation |
| --- | --- | --- |
| Product architecture | Only a starter page and root layout exist. | No decision/scenario domain model, validation boundary, endpoint, loading behavior, or result state exists yet. Establish a shared typed contract before API and UI implementation. |
| Next.js compatibility | Next.js 16.4.6, Cache Components, and Partial Prefetching are enabled. | Follow the installed version's guides for route handlers, caching, and component boundaries. Keep AI generation request-specific and use `POST`; verify any cache-related behavior during build. |
| CSS/build integration | Tailwind 4 uses `@import "tailwindcss"` with a custom `turbopack.rules` CSS loader. | This is a non-default integration point worth validating with the installed Next/Tailwind versions before changing it. No incompatibility was observed by inspection. |
| Secret handling | No key reference exists; `.env*` is ignored. | Keep credentials in server runtime configuration, out of client bundles, prompts, returned JSON, and logs. Validate env configuration server-side and return a safe configuration error if missing. |
| Public endpoint abuse and spend | No endpoint or rate limit exists. The assignment excludes auth and a database. | A public model endpoint can be abused and create provider costs. Before deployment, enforce input/body/token bounds, timeouts, and a distributed or platform-level rate limit; do not rely on process memory for a global quota. |
| Decision privacy | Inputs may describe consequential or sensitive personal decisions; no storage or privacy behavior exists. | Avoid logging submitted decision text or model output. Keep state transient in the initial implementation and decide what provider data handling to disclose before public launch. |
| Model output trust | OpenAI and Zod are dependencies, but no structured-output boundary exists. | Treat both user input and model output as untrusted. Validate shape and length server-side, render text as text, and do not present model-generated probabilities as factual. |
| Typography/styles | Geist fonts are loaded; body uses Arial while Tailwind maps `font-sans` to Geist. | Define deliberate display and interface font stacks and align the root body rules with design tokens. The current starter styling does not meet the stated visual direction. |
| Accessibility | No product controls exist to assess yet. Starter content has heading/link semantics but no form or state announcements. | Build the input as a labeled semantic form; preserve keyboard/focus access, contrast, non-color cues, reduced-motion behavior, and announced loading/errors/results. |
| Metadata and assets | Generic create-next-app title/description and starter artwork remain. | Replace product metadata and review favicon/OG assets as part of the homepage stage; no SEO setup is present. |
| Verification | No test script; tests and build were not run. | Establish schema and route tests before relying on AI responses, then run lint/build and a production-like smoke check before deployment. |

## Commands and checks

Read-only inspection used `pwd`, `git status --short --branch`, `git ls-files`, `git log -1`, `ls`, `find`, `rg`, `cat`, and `node -p` for the installed Next.js version. The installed Next.js docs were read from `node_modules/next/dist/docs/`.

No lint, build, test, install, or deployment command was run. No application files, package files, Git settings, or Vercel settings were modified.
