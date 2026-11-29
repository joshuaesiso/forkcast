# FORKCAST implementation plan

**Product positioning:** FORKCAST is an AI decision stress-testing platform. Its promise is to help people explore possible futures, challenge assumptions, and compare alternative decisions before committing. The differentiator is the integrated decision workflow, not a unique underlying model.

**Initial users:** university students weighing education and career decisions, and early-stage founders weighing business and strategic decisions.

This plan reflects the current repository: Next.js 16.4.6 App Router under `src/app`, React 19, Tailwind CSS 4, strict TypeScript, and existing OpenAI, Zod, Framer Motion, and Lucide React dependencies.

## Product workflow

1. Capture the decision, the user's circumstances and constraints, and a time horizon.
2. Generate three distinct scenarios that account for the stated constraints: The Breakthrough (optimistic), The Twist (unexpected), and The Warning (adverse).
3. Separate user-provided facts from assumptions and AI-generated hypotheses. Surface uncertainties, risks, opportunities, and practical considerations explicitly.
4. Let the user change one decision variable and generate an alternative branch.
5. Preserve the original branch and clearly identify the changed variable when comparing the paths.
6. Where useful, suggest small practical experiments that can gather evidence before the user commits.

Scenarios are possibilities for reflection. They are not guaranteed predictions, scientific validation, causal findings, or probability estimates. Never invent probability percentages or imply certainty.

## Implementation priorities

### 1. Functional homepage and decision input — implemented

The homepage uses a hybrid editorial introduction and decision workspace. It captures a decision, expandable optional circumstances and constraints, and one of four time horizons. It includes the original interactive fictional example. The brief now submits to the simulation API for live generation, and a separate action requests the prewritten demo without sending the user's brief.

**Acceptance checks:** the form is usable by keyboard and on mobile; the sample can be explored and loaded into the form; loading, validation, and error states are visible; and demo output is clearly distinguished from live output. Results and input remain transient in page state.

### 2. Real AI scenario generation with structured output — implemented; live credentials required

The `POST /api/simulate` Route Handler uses the installed OpenAI Responses API and `zodTextFormat` helper. OpenAI SDK use and environment access live in `src/lib/simulation-service.ts`; the route validates the request and output, handles bounded request bodies, and returns typed success/error envelopes. Live mode requires `FORKCAST_LIVE_GENERATION_ENABLED=true` plus server-side `OPENAI_API_KEY` and `OPENAI_MODEL` settings. The feature flag is off unless explicitly set and cannot be overridden by the client. Both live Responses API requests set `store: false`; this does not promise zero retention or disable applicable abuse-monitoring retention. The interface warns users to avoid highly sensitive personal or confidential information.

The shared schema in `src/lib/simulation-schema.ts` requires a concise summary and exactly the named Breakthrough, Twist, and Warning objects, with narrative, milestones, assumptions, uncertainties, opportunities, risks, and evidence to gather. The prompt passes the selected horizon and constraints. Do not add probability, confidence, or guaranteed-outcome fields. Keep personalized generation request-specific and uncached.

### 3. Assumption analysis — implemented in the contract and result UI

The result view labels the submitted decision/context separately from the AI-written summary and scenario hypotheses. Assumptions and uncertainties are presented as generated analysis, not user-provided facts. The live prompt instructs the model to respect constraints and avoid invented facts; the response schema validates the shape and lengths. Real-model adherence still requires live verification.

### 4. Alternative branching and comparison — implemented; live verification required

The results view offers **Explore an alternative path**. The user names one variable, its original and replacement values, and the alternative decision wording, reviews the proposal, and confirms that this is the only intended change. Live generation assesses whether the proposed wording is clear and requests clarification when it appears to change multiple unrelated dimensions. The server validates the original scenario payload, distinct stable branch identifiers, changed values, and unchanged horizon. It passes the same circumstances and constraints into the alternative generation request and keeps the original snapshot separate from the generated path.

`POST /api/branch` supports fictional demo and live generation. Demo branching uses prewritten founder content and works without OpenAI configuration. Live mode returns three alternative scenarios and a structured comparison in one Responses API request. Comparison points include exact excerpts from both source paths; the server rejects output whose evidence excerpts do not occur in the corresponding source content. The UI can show original, alternative, or comparison views and keeps the original visible if an alternative request fails.

All branch state remains in browser memory. No authentication, payments, database, or external persistence are included. Comparison text remains AI-generated analysis, not causal evidence or a recommendation. Live model adherence and browser interaction still need verification.

### 5. Error handling, testing, and deployment

Handle client validation, malformed input/output, missing server configuration, timeouts, and provider failures. The OpenAI client is configured with `maxRetries: 0`; it does not automatically retry provider requests. After an error, a user can manually submit again from the form, which is distinct from an SDK retry. Provider rate-limit errors are mapped to a safe 429 response and covered by tests, but the application has no distributed or platform-level rate limiter. Live generation is disabled unless the server-side `FORKCAST_LIVE_GENERATION_ENABLED` value is exactly `true`; this feature flag is not a substitute for rate limiting. Keep live generation disabled on public deployments until shared rate and usage controls are configured. Keep decision text and provider details out of generic logs and user-facing errors, and keep all provider credentials server-side.

Focused simulation and branch schema, handler, configuration, demo, refusal, incomplete-response, provider-rate-limit, provider-error, preservation, horizon, and evidence-grounding tests use Node's built-in test runner and the existing TypeScript compiler; no test dependency was added. These tests cover provider 429 handling, not protection by a deployed rate limiter. Lint, TypeScript, and the production build (`next build --webpack`) are local checks only; they do not verify live-provider behavior or deployment. UI checks remain manual because no browser test framework is installed. Add a platform or shared rate-limit and usage-control layer before considering live public traffic.

### 6. Practical experiments — if time permits

Suggest a small, low-cost way to gather relevant evidence for a decision, with an observation or result the user can look for. Frame experiments as options for learning, not guaranteed ways to improve an outcome. This can be introduced first in the static demo and expanded in AI output if the hackathon schedule permits.

## Homepage requirements

- Strong introductory headline and concise explanation of the decision stress-testing workflow.
- Decision-input area visible immediately, with a large conversational text field.
- Expandable optional context for circumstances and constraints.
- Selectable time horizon.
- Interactive demonstration example that clearly separates fictional sample context from assumptions and hypotheses.
- Responsive desktop and mobile layout, accessible form labels and focus states, and useful empty/error feedback.

## Engineering boundaries

- Keep pages and shared layout as Server Components by default; isolate interactive state in small Client Components, following the installed Next.js 16.4.6 guidance.
- Use `POST` Route Handlers for request-specific generation. Validate both inbound requests and model output with the existing Zod dependency. Do not cache personalized scenarios.
- The project enables Cache Components; rely on the default Node.js runtime for the OpenAI Route Handler because this Next.js version rejects a route-level `runtime` export when Cache Components are enabled.
- Keep API credentials on the server and avoid logging decision text by default.
- Do not add authentication, payments, or a database for this hackathon MVP. Do not add dependencies or change Vercel settings without a later implementation need and approval.
- Do not claim unique model capability, scientific validation, causal certainty, or probabilities unsupported by evidence.
