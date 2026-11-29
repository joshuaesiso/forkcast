# FORKCAST current-state repository audit

**Inspection date:** 2026-11-28
**Branch:** `feat/ai-simulation-engine`
**Scope:** Local source, configuration, tests, and documentation inspection plus the verification commands listed below. No OpenAI request or deployment verification was performed.

> This document describes the inspected local repository. It does not establish that this implementation is deployed or that a remote deployment has matching configuration.

## Status key

- **Implemented and locally verified:** source and automated/local checks support the statement.
- **Implemented, not live-provider verified:** code exists, but no real OpenAI request was made.
- **Not implemented:** no implementation was found in the inspected repository.
- **Recommended future work:** a follow-up needed before relying on public live traffic or model behavior.

## 1. Product architecture and routes

**Implemented and locally verified.** FORKCAST is a Next.js 16.4.6 App Router application using React 19.3, TypeScript, Tailwind CSS 4.3, Zod, and the OpenAI JavaScript SDK. The root route `/` is implemented by `src/app/page.tsx` and renders the interactive client component in `src/app/decision-studio.tsx`. Two request-specific POST Route Handlers are present:

- `POST /api/simulate` — `src/app/api/simulate/route.ts`
- `POST /api/branch` — `src/app/api/branch/route.ts`

OpenAI configuration, client construction, prompts, and Responses API requests are kept in server-side service modules. The route handlers validate requests and responses and disable response caching with `Cache-Control: no-store`.

## 2. Homepage and decision input

**Implemented and locally verified.** The homepage presents the decision input, optional circumstances and constraints, and a time-horizon selection. It includes an interactive fictional example. A separate demo action uses a fixed fictional request; it does not submit the user's entered decision as the demo decision. Loading, validation, network, and provider errors are represented in the client UI. The result view labels the submitted context separately from AI-written summaries and scenario hypotheses.

## 3. Simulation API and structured validation

**Implemented; the live model's adherence is not verified.** `src/lib/simulation-schema.ts` defines strict request, result, and error schemas. The request includes a decision, optional circumstances and constraints, one of four horizons, and a `live` or `demo` mode. A valid simulation result requires the named Breakthrough, Twist, and Warning scenarios and bounded narrative, milestones, assumptions, uncertainties, opportunities, risks, and evidence-to-gather fields.

The simulation service calls the OpenAI Responses API with the installed SDK's Zod structured-output helper. The handler validates the returned result again and checks that its horizon matches the request. This validates output shape and selected invariants; it does not prove that generated claims are true or that the model follows every instruction.

## 4. Alternative branching and comparison

**Implemented; live model behavior is not verified.** `src/lib/branch-schema.ts` validates the original branch, separate branch ID, a named variable with distinct original and replacement values, alternative decision wording, and explicit confirmation. The handler snapshots and clones the original request before generation, validates the returned alternative and comparison, and preserves the original in the response. The UI provides original, alternative, and comparison views.

`src/lib/branch-comparison.ts` checks that each quoted evidence excerpt occurs in the appropriate source scenario text; scenario-by-scenario excerpts are checked against their matching scenario types. These checks establish text traceability only. They do not establish that an analysis is semantically supported by its excerpt, that the comparison is complete, or that one path caused another outcome.

## 5. Demo-mode behavior and limitations

**Implemented and locally verified.** Simulation demo output is generated from fixed fictional founder content in `src/lib/simulation-demo.ts`. Demo branching uses prewritten fictional alternative scenarios and comparison content in `src/lib/branch-demo.ts`. Both paths are handled without calling the live generation service and do not require OpenAI credentials.

The demo is an illustrative founder example, not personalized analysis or a test of OpenAI behavior. The demo branch is not live model-generated and should not be presented as one.

### FC-08 demo-branching consistency

The demo branch form now shows its canonical variable and alternative values as read-only fields and explains that the scenarios are prewritten, not dynamically analyzed from custom demo changes. The server validates the canonical demo decision, context, constraints, scenario result, and alternative values before generating the fixed demo branch; incompatible requests return a controlled `400 INVALID_REQUEST`. Live-mode fields remain editable and the live handler path is unchanged. Regression tests cover successful canonical demo branching, fictional labeling, rejection of altered demo fields and original decisions, unchanged original snapshots, and live-mode custom values reaching the generator.

The remaining limitation is intentional: demo branching supports only this predefined founder sample.

## 6. OpenAI configuration and credential boundary

**Implemented and source-inspected.** `src/lib/simulation-service.ts` reads `OPENAI_API_KEY` and `OPENAI_MODEL` at runtime and creates the SDK client on the server. The API routes import these server-side functions; the client component does not import the service modules. Missing configuration returns a safe unavailable response. No credential values are recorded in this audit.

Live request content is sent to OpenAI. The UI says FORKCAST does not promise zero retention, applicable OpenAI abuse-monitoring retention policies may still apply, and users should avoid highly sensitive personal or confidential information.

## 7. Live-generation feature flag

**Implemented and locally verified.** `isLiveGenerationEnabled` returns true only when the server-side `FORKCAST_LIVE_GENERATION_ENABLED` value equals the exact string `true`; unset or any other value is false. The route handlers pass the function into the handlers, which check it during each live request before invoking the provider. Both handlers return `503 LIVE_DISABLED` when off. Demo requests are handled before this live-only check. The strict request schemas do not accept a client-provided flag.

The flag controls whether live generation is permitted; it does not impose request or spend limits. The runtime environment of any deployed service was not inspected.

## 8. Responses API storage and retention

**Implemented and locally verified at the request-builder level.** Both simulation and branch Responses API request builders set `store: false`, and their service functions pass those parameters directly to `responses.parse`. Tests assert the built request values.

`store: false` is not a Zero Data Retention guarantee and does not disable every form of provider retention. Applicable abuse-monitoring retention policies may still apply, as stated in the UI disclosure.

## 9. Request bounds, timeouts, output limits, and errors

**Implemented and source-inspected.** Request bodies are read with streaming byte limits: 32 KiB for simulation and 64 KiB for branching. The OpenAI client timeout is 25 seconds and `maxRetries` is configured to `0`. Maximum output settings are 5,000 tokens for simulation and 8,500 tokens for branching. Responses are marked `Cache-Control: no-store`.

Handlers map invalid input, oversized requests, unsupported media types, disabled or missing live configuration, provider rate-limit errors, refusals, incomplete or invalid model output, timeouts, upstream failures, and branch clarification into bounded, user-safe API errors. Provider 429 handling and its response mapping are tested. The OpenAI SDK is not configured to automatically retry. A user can manually resubmit after an error from the still-available form; this is not an automatic retry.

## 10. Test coverage and local verification

**Implemented and locally verified on 2026-11-28.** The Node test suite contains 30 passing tests covering request/result schemas, structured-output helper compatibility, simulation and branch handler behavior, demo paths and FC-08 canonical-demo enforcement, disabled-live provider-call guards, missing configuration, provider errors and rate-limit mapping, response parsing failures, branch preservation and comparison grounding, and `store: false` request builders.

The following commands were run locally and passed:

| Command | Result |
| --- | --- |
| `npm test` | Exit 0; 30 passed, 0 failed. |
| `npm run lint` | Exit 0. |
| `npx tsc --noEmit` | Exit 0. |
| `npm run build -- --webpack` | Exit 0; Next.js built `/`, `/api/branch`, and `/api/simulate`. |
| `git diff --check` | Exit 0. |

These are local checks. No real OpenAI integration test, browser automation test, or deployment smoke test was performed.

## 11. Known limitations and status

### Implemented and verified locally

- Strict request and response validation, bounded request bodies, and bounded Responses API output settings.
- Default-off live-generation flag, safe disabled/configuration errors, and separate demo paths.
- Simulation and branch handler tests, including disabled-provider and demo behavior.
- Comparison evidence substring checks and local verification commands listed above.

### Implemented but not live-provider verified

- OpenAI Responses API simulation and branch requests, structured output, and model-generated comparisons. No real provider call was made, so provider availability, actual model adherence, and live latency remain unverified.

### Not implemented

- No production-grade distributed rate limiting, shared usage budgets, concurrency controls, or durable spend accounting. No distributed or platform-level rate limiter or shared usage-control service was found.
- No authentication, database, payment flow, or persistent decision storage. Browser result and branch state is transient.
- No automated semantic validation that comparison analysis is entailed by evidence excerpts.
- No real OpenAI integration test or automated browser/UI test.

### FC-01 live-generation protection status

**Outstanding.** The locally inspected implementation has a default-off server-side live-generation flag, but does not implement or independently verify distributed rate limiting, shared usage budgets, concurrency controls, or durable spend accounting. The flag is not a substitute for those protections. Their presence and configuration on any public deployment have not been verified.

### Recommended future work

- Live generation must remain disabled on public deployments until distributed rate limiting, shared usage budgets, concurrency controls, and durable spend accounting are implemented and independently verified. The feature flag alone does not provide these protections.
- Add live-provider integration checks in a controlled environment without logging decision content or credentials.
- Add browser-level checks for comparison readability at desktop/mobile widths and zoom, and evaluate semantic support for model-generated comparison claims.
- Verify deployment and runtime configuration independently before making any deployment claim.

## 12. Deployment status

**Not verified.** This audit covers the local repository and the local checks listed above. It does not assert that the latest implementation is deployed, that any Vercel environment matches this source, or that live generation is enabled anywhere.
