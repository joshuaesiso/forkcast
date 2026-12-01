import assert from "node:assert/strict";
import { test } from "node:test";
import { zodTextFormat } from "openai/helpers/zod";
import { createSimulationHandler } from "../src/lib/simulation-handler.js";
import {
  createDemoRequest,
  createDemoSimulation,
  DEMO_DECISION,
} from "../src/lib/simulation-demo.js";
import { SimulationServiceError } from "../src/lib/simulation-errors.js";
import {
  SimulationApiResponseSchema,
  SimulationRequestSchema,
  SimulationResultSchema,
  type SimulationRequest,
  type TimeHorizon,
} from "../src/lib/simulation-schema.js";
import {
  buildSimulationResponseParameters,
  extractSimulationResult,
  isLiveGenerationEnabled,
  readOpenAIConfiguration,
} from "../src/lib/simulation-service.js";
import type { ParsedResponse } from "openai/resources/responses/responses.js";

const horizons: TimeHorizon[] = ["6 months", "1 year", "3 years", "5 years"];

function liveRequest(timeHorizon: TimeHorizon): SimulationRequest {
  return SimulationRequestSchema.parse({
    decision: "Should I defer university to work on a startup?",
    circumstances: "I have a university place and a part-time role.",
    constraints: "I need to return to study within the year.",
    timeHorizon,
    mode: "live",
  });
}

function post(handler: (request: Request) => Promise<Response>, body: unknown) {
  return handler(
    new Request("http://localhost/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

test("request schema accepts each supported horizon and trims decision text", () => {
  for (const timeHorizon of horizons) {
    const parsed = SimulationRequestSchema.parse({
      decision: "  Should I change my course?  ",
      timeHorizon,
    });

    assert.equal(parsed.timeHorizon, timeHorizon);
    assert.equal(parsed.decision, "Should I change my course?");
    assert.equal(parsed.mode, "live");
  }
});

test("request schema rejects short, missing, invalid, and unexpected fields", () => {
  assert.equal(
    SimulationRequestSchema.safeParse({
      decision: "Too short",
      timeHorizon: "1 year",
    }).success,
    false,
  );
  assert.equal(
    SimulationRequestSchema.safeParse({
      decision: "A sufficiently long decision",
      timeHorizon: "1 year",
      liveGenerationEnabled: true,
    }).success,
    false,
  );
  assert.equal(
    SimulationRequestSchema.safeParse({ decision: "A sufficiently long decision" })
      .success,
    false,
  );
  assert.equal(
    SimulationRequestSchema.safeParse({
      decision: "A sufficiently long decision",
      timeHorizon: "10 years",
    }).success,
    false,
  );
  assert.equal(
    SimulationRequestSchema.safeParse({
      decision: "A sufficiently long decision",
      timeHorizon: "1 year",
      apiKey: "must not be accepted",
    }).success,
    false,
  );
});

test("response schema requires all three named scenarios and bounded detail", () => {
  const result = createDemoSimulation("3 years");
  assert.equal(SimulationResultSchema.safeParse(result).success, true);

  const invalid = structuredClone(result);
  invalid.scenarios.twist.name = "The Breakthrough" as "The Twist";
  assert.equal(SimulationResultSchema.safeParse(invalid).success, false);

  const missingEvidence = structuredClone(result);
  missingEvidence.scenarios.warning.evidenceToGather = [];
  assert.equal(SimulationResultSchema.safeParse(missingEvidence).success, false);
});

test("the installed OpenAI Zod helper creates a strict Responses text format", () => {
  const format = zodTextFormat(SimulationResultSchema, "forkcast_simulation");
  assert.equal(format.type, "json_schema");
  assert.equal(format.strict, true);
  assert.equal(format.name, "forkcast_simulation");
});

test("incomplete and refused Responses API output is rejected explicitly", () => {
  const incomplete = {
    status: "incomplete",
    output: [],
    output_parsed: null,
  } as unknown as ParsedResponse<unknown>;
  assert.throws(
    () => extractSimulationResult(incomplete, "1 year"),
    { message: "INCOMPLETE_RESPONSE" },
  );

  const refused = {
    status: "completed",
    output: [{ type: "message", content: [{ type: "refusal" }] }],
    output_parsed: null,
  } as unknown as ParsedResponse<unknown>;
  assert.throws(
    () => extractSimulationResult(refused, "1 year"),
    { message: "REFUSED" },
  );
});

test("demo mode works with no live configuration and returns distinguishable sample data", async () => {
  const handler = createSimulationHandler({
    isLiveEnabled: () => false,
    isLiveConfigured: () => false,
    generateLive: async () => {
      throw new Error("Live generator should not be called in demo mode");
    },
  });

  for (const timeHorizon of horizons) {
    const response = await post(handler, createDemoRequest(timeHorizon));
    const body = SimulationApiResponseSchema.parse(await response.json());

    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    if (body.ok) {
      assert.equal(body.mode, "demo");
      assert.equal(body.result.timeHorizon, timeHorizon);
      assert.match(body.result.decisionSummary, /Fictional sample/);
      assert.equal(body.result.scenarios.breakthrough.id, "breakthrough");
    }
  }
});

test("disabled live generation fails closed without invoking the provider", async () => {
  let providerCalls = 0;
  const handler = createSimulationHandler({
    isLiveEnabled: () => false,
    isLiveConfigured: () => true,
    generateLive: async () => {
      providerCalls += 1;
      return createDemoSimulation("1 year");
    },
  });

  const response = await post(handler, liveRequest("1 year"));
  const body = SimulationApiResponseSchema.parse(await response.json());
  assert.equal(response.status, 503);
  assert.equal(providerCalls, 0);
  assert.equal(body.ok, false);
  if (!body.ok) {
    assert.equal(body.error.code, "LIVE_DISABLED");
    assert.match(body.error.message, /disabled/);
  }
});

test("live request reports missing configuration without calling the provider", async () => {
  const handler = createSimulationHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => false,
    generateLive: async () => {
      throw new Error("Live generator should not be called without configuration");
    },
  });

  const response = await post(handler, liveRequest("1 year"));
  const body = SimulationApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 503);
  assert.equal(body.ok, false);
  if (!body.ok) assert.equal(body.error.code, "LIVE_UNAVAILABLE");
});

test("live configuration requires both a key and environment-selected model", () => {
  assert.equal(isLiveGenerationEnabled({}), false);
  assert.equal(isLiveGenerationEnabled({ FORKCAST_LIVE_GENERATION_ENABLED: "false" }), false);
  assert.equal(isLiveGenerationEnabled({ FORKCAST_LIVE_GENERATION_ENABLED: "TRUE" }), false);
  assert.equal(isLiveGenerationEnabled({ FORKCAST_LIVE_GENERATION_ENABLED: "true" }), true);
  assert.equal(readOpenAIConfiguration({}), null);
  assert.equal(
    readOpenAIConfiguration({ OPENAI_API_KEY: "test-key" }),
    null,
  );
  assert.deepEqual(
    readOpenAIConfiguration({
      OPENAI_API_KEY: "test-key",
      OPENAI_MODEL: "test-model",
    }),
    { apiKey: "test-key", model: "test-model" },
  );
});

test("live mode returns a live label and passes each selected horizon through", async () => {
  const receivedHorizons: TimeHorizon[] = [];
  const handler = createSimulationHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async (request) => {
      receivedHorizons.push(request.timeHorizon);
      return createDemoSimulation(request.timeHorizon);
    },
  });

  for (const timeHorizon of horizons) {
    const response = await post(handler, liveRequest(timeHorizon));
    const body = SimulationApiResponseSchema.parse(await response.json());
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    if (body.ok) {
      assert.equal(body.mode, "live");
      assert.equal(body.result.timeHorizon, timeHorizon);
    }
  }

  assert.deepEqual(receivedHorizons, horizons);
});

test("provider failure is mapped to a safe error and never exposes provider text", async () => {
  const handler = createSimulationHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => {
      throw new Error("provider detail containing a secret-like value");
    },
  });

  const response = await post(handler, liveRequest("1 year"));
  const body = SimulationApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 502);
  assert.equal(body.ok, false);
  if (!body.ok) {
    assert.equal(body.error.code, "UPSTREAM_ERROR");
    assert.doesNotMatch(body.error.message, /secret-like|provider detail/);
  }
});

test("provider rate limits return a retryable 429 response", async () => {
  const handler = createSimulationHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => {
      throw new SimulationServiceError("RATE_LIMITED");
    },
  });

  const response = await post(handler, liveRequest("6 months"));
  const body = SimulationApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 429);
  assert.equal(body.ok, false);
  if (!body.ok) assert.equal(body.error.code, "RATE_LIMITED");
});

test("invalid JSON request is rejected before generation", async () => {
  let called = false;
  const handler = createSimulationHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => {
      called = true;
      return createDemoSimulation("1 year");
    },
  });
  const response = await handler(
    new Request("http://localhost/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision: "short", timeHorizon: "1 year" }),
    }),
  );
  const body = SimulationApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 400);
  assert.equal(called, false);
  assert.equal(body.ok, false);
  if (!body.ok) assert.equal(body.error.code, "INVALID_REQUEST");
});

test("oversized request body is rejected", async () => {
  const handler = createSimulationHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => false,
    generateLive: async () => createDemoSimulation("1 year"),
  });
  const largeBody = JSON.stringify({ decision: "x".repeat(40_000) });
  const response = await handler(
    new Request("http://localhost/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: largeBody,
    }),
  );
  const body = SimulationApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 413);
  assert.equal(body.ok, false);
  if (!body.ok) assert.equal(body.error.code, "REQUEST_TOO_LARGE");
});

test("simulation Responses request disables stored response state", () => {
  const parameters = buildSimulationResponseParameters(
    "test-model",
    liveRequest("1 year"),
  );
  assert.equal(parameters.model, "test-model");
  assert.equal(parameters.store, false);
});

test("demo decision is explicitly fictional sample content", () => {
  assert.match(DEMO_DECISION, /startup full-time/);
  assert.match(createDemoSimulation("5 years").decisionSummary, /Fictional sample/);
});
