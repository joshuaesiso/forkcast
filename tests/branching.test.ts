import assert from "node:assert/strict";
import { test } from "node:test";
import { zodTextFormat } from "openai/helpers/zod";
import type { ParsedResponse } from "openai/resources/responses/responses.js";
import { createDemoBranchGeneration } from "../src/lib/branch-demo.js";
import { branchComparisonIsGrounded } from "../src/lib/branch-comparison.js";
import { BranchClarificationError } from "../src/lib/branch-errors.js";
import { createBranchHandler } from "../src/lib/branch-handler.js";
import { CANONICAL_DEMO_ALTERNATIVE } from "../src/lib/demo-branch-contract.js";
import { SimulationServiceError } from "../src/lib/simulation-errors.js";
import {
  BranchApiResponseSchema,
  BranchGenerationSchema,
  BranchRequestSchema,
  BranchResultSchema,
  type BranchRequest,
} from "../src/lib/branch-schema.js";
import {
  buildBranchResponseParameters,
  extractBranchGeneration,
} from "../src/lib/branch-service.js";
import {
  createDemoRequest,
  createDemoSimulation,
} from "../src/lib/simulation-demo.js";
import type { TimeHorizon } from "../src/lib/simulation-schema.js";

const ORIGINAL_ID = "2a0ac199-b377-4f02-9f9c-b9f4e02b7e01";
const ALTERNATIVE_ID = "365f4c66-2518-493a-b71f-d76002d4a4b0";

function branchRequest(
  mode: "live" | "demo" = "demo",
  timeHorizon: TimeHorizon = "1 year",
): BranchRequest {
  const demoContext = mode === "demo" ? createDemoRequest(timeHorizon) : null;
  return BranchRequestSchema.parse({
    originalBranch: {
      decisionId: ORIGINAL_ID,
      decision:
        demoContext?.decision ??
        "Should I leave my job to build my startup full-time?",
      circumstances:
        demoContext?.circumstances ??
        "A founder has eight months of personal runway and two pilot conversations.",
      constraints:
        demoContext?.constraints ??
        "Protect a personal savings buffer and preserve current study commitments.",
      timeHorizon,
      mode,
      result: createDemoSimulation(timeHorizon),
    },
    alternativeBranchId: ALTERNATIVE_ID,
    variableChange: {
      name: CANONICAL_DEMO_ALTERNATIVE.variableName,
      originalValue: CANONICAL_DEMO_ALTERNATIVE.originalValue,
      newValue: CANONICAL_DEMO_ALTERNATIVE.newValue,
    },
    alternativeDecision: CANONICAL_DEMO_ALTERNATIVE.alternativeDecision,
    confirmedSingleVariableChange: true,
  });
}

function post(handler: (request: Request) => Promise<Response>, body: unknown) {
  return handler(
    new Request("http://localhost/api/branch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

test("branch request requires one explicit variable change and a separate branch id", () => {
  const request = branchRequest();
  assert.equal(BranchRequestSchema.safeParse(request).success, true);

  const unchangedValue = structuredClone(request);
  unchangedValue.variableChange.newValue = unchangedValue.variableChange.originalValue;
  assert.equal(BranchRequestSchema.safeParse(unchangedValue).success, false);

  const sameDecision = structuredClone(request);
  sameDecision.alternativeDecision = sameDecision.originalBranch.decision;
  assert.equal(BranchRequestSchema.safeParse(sameDecision).success, false);

  const sameId = structuredClone(request);
  sameId.alternativeBranchId = sameId.originalBranch.decisionId;
  assert.equal(BranchRequestSchema.safeParse(sameId).success, false);

  const unconfirmed = { ...request, confirmedSingleVariableChange: false };
  assert.equal(BranchRequestSchema.safeParse(unconfirmed).success, false);
  const clientOverride = { ...request, liveGenerationEnabled: true };
  assert.equal(BranchRequestSchema.safeParse(clientOverride).success, false);
});

test("branch generation schema is supported by the installed OpenAI structured-output helper", () => {
  const format = zodTextFormat(BranchGenerationSchema, "forkcast_branch");
  assert.equal(format.type, "json_schema");
  assert.equal(format.strict, true);
  assert.equal(format.name, "forkcast_branch");
});

test("demo branching works without credentials and returns a grounded comparison", async () => {
  const request = branchRequest("demo");
  const originalSnapshot = structuredClone(request.originalBranch);
  const handler = createBranchHandler({
    isLiveEnabled: () => false,
    isLiveConfigured: () => false,
    generateLive: async () => {
      throw new Error("The live provider must not run in demo mode");
    },
  });

  const response = await post(handler, request);
  const parsed = BranchApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.branch.originalBranch, originalSnapshot);
    assert.equal(parsed.branch.originalBranch.mode, "demo");
    assert.equal(parsed.branch.alternativeBranch.mode, "demo");
    assert.equal(parsed.branch.alternativeBranch.branchId, ALTERNATIVE_ID);
    assert.equal(parsed.branch.alternativeBranch.timeHorizon, "1 year");
    assert.match(parsed.branch.alternativeBranch.result.decisionSummary, /Fictional sample/);
    assert.deepEqual(parsed.branch.alternativeBranch.decision, CANONICAL_DEMO_ALTERNATIVE.alternativeDecision);
    assert.equal(
      branchComparisonIsGrounded(
        request,
        parsed.branch.alternativeBranch.result,
        parsed.branch.comparison,
      ),
      true,
    );
  }
});

test("demo branching rejects altered alternatives and noncanonical original samples", async () => {
  let liveGeneratorCalls = 0;
  const handler = createBranchHandler({
    isLiveEnabled: () => false,
    isLiveConfigured: () => false,
    generateLive: async (request) => {
      liveGeneratorCalls += 1;
      return createDemoBranchGeneration(request);
    },
  });

  const alteredDecision = branchRequest("demo");
  alteredDecision.alternativeDecision = "I want to move abroad and become a musician.";

  const alteredReplacement = branchRequest("demo");
  alteredReplacement.variableChange.newValue = "Study medicine abroad full-time";

  const alteredOriginal = branchRequest("demo");
  alteredOriginal.originalBranch.decision = "Should I move abroad and become a musician?";

  for (const request of [alteredDecision, alteredReplacement, alteredOriginal]) {
    assert.equal(BranchRequestSchema.safeParse(request).success, true);
    const response = await post(handler, request);
    const parsed = BranchApiResponseSchema.parse(await response.json());
    assert.equal(response.status, 400);
    assert.equal(parsed.ok, false);
    if (!parsed.ok) {
      assert.equal(parsed.error.code, "INVALID_REQUEST");
      assert.match(parsed.error.message, /predefined alternative and prewritten scenarios/);
    }
  }
  assert.equal(liveGeneratorCalls, 0);
});

test("disabled live branching fails closed without invoking the provider", async () => {
  let providerCalls = 0;
  const handler = createBranchHandler({
    isLiveEnabled: () => false,
    isLiveConfigured: () => true,
    generateLive: async (request) => {
      providerCalls += 1;
      return createDemoBranchGeneration(request);
    },
  });

  const response = await post(handler, branchRequest("live"));
  const body = BranchApiResponseSchema.parse(await response.json());
  assert.equal(response.status, 503);
  assert.equal(providerCalls, 0);
  assert.equal(body.ok, false);
  if (!body.ok) {
    assert.equal(body.error.code, "LIVE_DISABLED");
    assert.match(body.error.message, /disabled/);
  }
});

test("live branching preserves original context and the selected horizon", async () => {
  const request = branchRequest("live", "3 years");
  request.variableChange = {
    name: "Study load",
    originalValue: "Study full-time",
    newValue: "Study part-time",
  };
  request.alternativeDecision =
    "Reduce my course load to part-time while keeping my current role.";
  const originalSnapshot = structuredClone(request.originalBranch);
  const received: BranchRequest[] = [];
  const handler = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async (receivedRequest) => {
      received.push(receivedRequest);
      return createDemoBranchGeneration(receivedRequest);
    },
  });

  const response = await post(handler, request);
  const parsed = BranchApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 200);
  assert.equal(parsed.ok, true);
  assert.equal(received.length, 1);
  assert.deepEqual(received[0]?.originalBranch, originalSnapshot);
  assert.deepEqual(received[0]?.variableChange, request.variableChange);
  assert.equal(received[0]?.alternativeDecision, request.alternativeDecision);
  if (parsed.ok) {
    assert.deepEqual(parsed.branch.originalBranch, originalSnapshot);
    assert.equal(parsed.branch.alternativeBranch.timeHorizon, "3 years");
    assert.equal(parsed.branch.alternativeBranch.result.timeHorizon, "3 years");
    assert.equal(parsed.branch.alternativeBranch.mode, "live");
  }
});

test("the original snapshot survives generator mutation and malformed alternative output", async () => {
  const request = branchRequest("live");
  const originalSnapshot = structuredClone(request.originalBranch);
  const handler = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async (receivedRequest) => {
      const validGeneration = createDemoBranchGeneration(receivedRequest);
      receivedRequest.originalBranch.decision = "mutated by the generator";
      return validGeneration;
    },
  });

  const response = await post(handler, request);
  const parsed = BranchApiResponseSchema.parse(await response.json());

  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.deepEqual(parsed.branch.originalBranch, originalSnapshot);
    assert.equal(parsed.branch.alternativeBranch.decision, request.alternativeDecision);
  }

  const invalidOutput = createDemoBranchGeneration(branchRequest("live"));
  invalidOutput.alternativeResult.timeHorizon = "5 years";
  assert.equal(BranchGenerationSchema.safeParse(invalidOutput).success, true);
  assert.equal(
    BranchResultSchema.safeParse({
      originalBranch: originalSnapshot,
      alternativeBranch: {
        branchId: ALTERNATIVE_ID,
        decision: request.alternativeDecision,
        circumstances: request.originalBranch.circumstances,
        constraints: request.originalBranch.constraints,
        timeHorizon: request.originalBranch.timeHorizon,
        mode: request.originalBranch.mode,
        result: invalidOutput.alternativeResult,
      },
      variableChange: request.variableChange,
      comparison: invalidOutput.comparison,
    }).success,
    false,
  );
});

test("live branch reports missing configuration without invoking the provider", async () => {
  const handler = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => false,
    generateLive: async () => {
      throw new Error("Must not run without configuration");
    },
  });
  const response = await post(handler, branchRequest("live"));
  const parsed = BranchApiResponseSchema.parse(await response.json());

  assert.equal(response.status, 503);
  assert.equal(parsed.ok, false);
  if (!parsed.ok) assert.equal(parsed.error.code, "LIVE_UNAVAILABLE");
});

test("provider errors and rate limits keep details out of the API response", async () => {
  const providerFailure = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => {
      throw new Error("private provider response");
    },
  });
  const errorResponse = await post(providerFailure, branchRequest("live"));
  const errorBody = BranchApiResponseSchema.parse(await errorResponse.json());
  assert.equal(errorResponse.status, 502);
  assert.equal(errorBody.ok, false);
  if (!errorBody.ok) {
    assert.equal(errorBody.error.code, "UPSTREAM_ERROR");
    assert.doesNotMatch(errorBody.error.message, /private provider/);
  }

  const rateLimited = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => {
      throw new SimulationServiceError("RATE_LIMITED");
    },
  });
  const rateResponse = await post(rateLimited, branchRequest("live"));
  const rateBody = BranchApiResponseSchema.parse(await rateResponse.json());
  assert.equal(rateResponse.status, 429);
  assert.equal(rateBody.ok, false);
  if (!rateBody.ok) assert.equal(rateBody.error.code, "RATE_LIMITED");
});

test("refused and incomplete provider responses are rejected", () => {
  const request = branchRequest("live");
  const incomplete = {
    status: "incomplete",
    output: [],
    output_parsed: null,
  } as unknown as ParsedResponse<unknown>;
  assert.throws(
    () => extractBranchGeneration(incomplete, request),
    { message: "INCOMPLETE_RESPONSE" },
  );

  const refused = {
    status: "completed",
    output: [{ type: "message", content: [{ type: "refusal" }] }],
    output_parsed: null,
  } as unknown as ParsedResponse<unknown>;
  assert.throws(
    () => extractBranchGeneration(refused, request),
    { message: "REFUSED" },
  );
});

test("comparison rejects evidence that is not present in both source paths", () => {
  const request = branchRequest("live");
  const generation = createDemoBranchGeneration(request);
  generation.comparison.whatChanged[0].alternativeEvidence = "invented evidence";
  const parsedResponse = {
    status: "completed",
    output: [],
    output_parsed: generation,
  } as unknown as ParsedResponse<unknown>;

  assert.throws(
    () => extractBranchGeneration(parsedResponse, request),
    { message: "INVALID_MODEL_OUTPUT" },
  );
});

test("unclear multi-variable alternatives return a clarification instead of a branch", async () => {
  const request = branchRequest("live");
  const generation = createDemoBranchGeneration(request);
  generation.changeAssessment = {
    isSingleVariableChange: false,
    clarificationQuestion:
      "Are you changing work commitment, study status, or both?",
  };
  const parsedResponse = {
    status: "completed",
    output: [],
    output_parsed: generation,
  } as unknown as ParsedResponse<unknown>;

  assert.throws(
    () => extractBranchGeneration(parsedResponse, request),
    (error: unknown) =>
      error instanceof BranchClarificationError &&
      error.question.includes("study status"),
  );

  const handler = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => {
      throw new BranchClarificationError(
        "Are you changing work commitment, study status, or both?",
      );
    },
  });
  const response = await post(handler, request);
  const body = BranchApiResponseSchema.parse(await response.json());
  assert.equal(response.status, 422);
  assert.equal(body.ok, false);
  if (!body.ok) {
    assert.equal(body.error.code, "CLARIFICATION_REQUIRED");
    assert.match(body.error.message, /study status/);
  }
});

test("invalid JSON and oversized branch requests are rejected safely", async () => {
  const handler = createBranchHandler({
    isLiveEnabled: () => true,
    isLiveConfigured: () => true,
    generateLive: async () => createDemoBranchGeneration(branchRequest("live")),
  });
  const invalid = await handler(
    new Request("http://localhost/api/branch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{broken json",
    }),
  );
  assert.equal(invalid.status, 400);

  const tooLarge = await handler(
    new Request("http://localhost/api/branch", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": String(70 * 1024),
      },
      body: JSON.stringify(branchRequest("live")),
    }),
  );
  assert.equal(tooLarge.status, 413);
});

test("branch Responses request disables stored response state", () => {
  const parameters = buildBranchResponseParameters(
    "test-model",
    branchRequest("live"),
  );
  assert.equal(parameters.model, "test-model");
  assert.equal(parameters.store, false);
});
