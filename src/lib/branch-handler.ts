import {
  BranchGenerationSchema,
  BranchRequestSchema,
  BranchResultSchema,
  type BranchErrorCode,
  type BranchGeneration,
  type BranchRequest,
} from "./branch-schema";
import { createDemoBranchGeneration } from "./branch-demo";
import { CANONICAL_DEMO_ALTERNATIVE } from "./demo-branch-contract";
import { branchComparisonIsGrounded } from "./branch-comparison";
import { BranchClarificationError } from "./branch-errors";
import { SimulationServiceError } from "./simulation-errors";
import { createDemoRequest, createDemoSimulation } from "./simulation-demo";
import { SimulationResultSchema } from "./simulation-schema";

export const MAX_BRANCH_REQUEST_BYTES = 64 * 1024;

const errorMessages: Record<BranchErrorCode, string> = {
  INVALID_REQUEST:
    "Review the alternative and describe one clear variable change before trying again.",
  REQUEST_TOO_LARGE:
    "The original scenario set is too large to branch. Start a fresh scenario and try again.",
  UNSUPPORTED_MEDIA_TYPE: "Send the branch request as JSON and try again.",
  LIVE_DISABLED:
    "Live AI generation is disabled on this deployment. Your original path is unchanged.",
  LIVE_UNAVAILABLE:
    "Live branching is not configured yet. A fictional demo branch is available from the sample scenario.",
  RATE_LIMITED:
    "The live service is receiving too many requests. Wait a moment and try again.",
  REFUSED:
    "The live service could not create this alternative. Your original path is still available.",
  INCOMPLETE_RESPONSE:
    "The live branch response was incomplete. Your original path is still available; try again.",
  INVALID_MODEL_OUTPUT:
    "The live service returned an incomplete branch or comparison. Your original path is still available; try again.",
  UPSTREAM_TIMEOUT:
    "Live branching took too long. Your original path is still available; try again.",
  UPSTREAM_ERROR:
    "Live branching is temporarily unavailable. Your original path is still available; try again.",
  CLARIFICATION_REQUIRED:
    "Clarify the change so it affects one decision variable and keeps the other details fixed.",
};

const errorStatus: Record<BranchErrorCode, number> = {
  INVALID_REQUEST: 400,
  REQUEST_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  LIVE_DISABLED: 503,
  LIVE_UNAVAILABLE: 503,
  RATE_LIMITED: 429,
  REFUSED: 422,
  INCOMPLETE_RESPONSE: 502,
  INVALID_MODEL_OUTPUT: 502,
  UPSTREAM_TIMEOUT: 504,
  UPSTREAM_ERROR: 502,
  CLARIFICATION_REQUIRED: 422,
};

type BodyReadResult =
  | { ok: true; value: unknown }
  | { ok: false; code: "INVALID_REQUEST" | "REQUEST_TOO_LARGE" };

type BranchHandlerDependencies = {
  isLiveEnabled: () => boolean;
  isLiveConfigured: () => boolean;
  generateLive: (request: BranchRequest) => Promise<BranchGeneration>;
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function failure(code: BranchErrorCode, message?: string): Response {
  return jsonResponse(
    { ok: false, error: { code, message: message ?? errorMessages[code] } },
    errorStatus[code],
  );
}

function isCanonicalDemoBranchRequest(request: BranchRequest): boolean {
  const { originalBranch, variableChange } = request;
  const canonicalDemoRequest = createDemoRequest(originalBranch.timeHorizon);
  const canonicalDemoResult = createDemoSimulation(originalBranch.timeHorizon);

  return (
    originalBranch.decision === canonicalDemoRequest.decision &&
    originalBranch.circumstances === canonicalDemoRequest.circumstances &&
    originalBranch.constraints === canonicalDemoRequest.constraints &&
    JSON.stringify(originalBranch.result) === JSON.stringify(canonicalDemoResult) &&
    variableChange.name === CANONICAL_DEMO_ALTERNATIVE.variableName &&
    variableChange.originalValue === CANONICAL_DEMO_ALTERNATIVE.originalValue &&
    variableChange.newValue === CANONICAL_DEMO_ALTERNATIVE.newValue &&
    request.alternativeDecision ===
      CANONICAL_DEMO_ALTERNATIVE.alternativeDecision
  );
}

async function readLimitedJson(request: Request): Promise<BodyReadResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength)) {
    if (Number(contentLength) > MAX_BRANCH_REQUEST_BYTES) {
      return { ok: false, code: "REQUEST_TOO_LARGE" };
    }
  }

  if (!request.body) return { ok: false, code: "INVALID_REQUEST" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let byteLength = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      byteLength += value.byteLength;
      if (byteLength > MAX_BRANCH_REQUEST_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // Cancellation is best-effort after the request has been rejected.
        }
        return { ok: false, code: "REQUEST_TOO_LARGE" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, code: "INVALID_REQUEST" };
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(byteLength);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const raw = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { ok: true, value: JSON.parse(raw) as unknown };
  } catch {
    return { ok: false, code: "INVALID_REQUEST" };
  }
}

export function createBranchHandler(
  dependencies: BranchHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async function POST(request: Request): Promise<Response> {
    const contentType = request.headers.get("content-type") ?? "";
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      return failure("UNSUPPORTED_MEDIA_TYPE");
    }

    const body = await readLimitedJson(request);
    if (!body.ok) return failure(body.code);

    const parsedRequest = BranchRequestSchema.safeParse(body.value);
    if (!parsedRequest.success) return failure("INVALID_REQUEST");

    const requestData = parsedRequest.data;
    const originalSnapshot = structuredClone(requestData.originalBranch);
    const isolatedRequest = structuredClone(requestData);
    let generation: BranchGeneration;

    if (originalSnapshot.mode === "demo") {
      if (!isCanonicalDemoBranchRequest(isolatedRequest)) {
        return failure(
          "INVALID_REQUEST",
          "This fictional demo supports only its predefined alternative and prewritten scenarios. Reset the demo example to continue.",
        );
      }
      try {
        generation = createDemoBranchGeneration(isolatedRequest);
      } catch {
        return failure("INVALID_MODEL_OUTPUT");
      }
    } else {
      if (!dependencies.isLiveEnabled()) return failure("LIVE_DISABLED");
      if (!dependencies.isLiveConfigured()) return failure("LIVE_UNAVAILABLE");
      try {
        generation = await dependencies.generateLive(isolatedRequest);
      } catch (error) {
        if (error instanceof BranchClarificationError) {
          const question = error.question.slice(0, 190);
          return failure(
            "CLARIFICATION_REQUIRED",
            `Please clarify the alternative: ${question}`,
          );
        }
        if (error instanceof SimulationServiceError) return failure(error.code);
        return failure("UPSTREAM_ERROR");
      }
    }

    const parsedGeneration = BranchGenerationSchema.safeParse(generation);
    if (!parsedGeneration.success) return failure("INVALID_MODEL_OUTPUT");
    const alternativeResult = SimulationResultSchema.safeParse(
      parsedGeneration.data.alternativeResult,
    );
    if (
      !alternativeResult.success ||
      alternativeResult.data.timeHorizon !== originalSnapshot.timeHorizon ||
      !branchComparisonIsGrounded(
        isolatedRequest,
        alternativeResult.data,
        parsedGeneration.data.comparison,
      )
    ) {
      return failure("INVALID_MODEL_OUTPUT");
    }

    const parsedBranch = BranchResultSchema.safeParse({
      originalBranch: originalSnapshot,
      alternativeBranch: {
        branchId: isolatedRequest.alternativeBranchId,
        decision: isolatedRequest.alternativeDecision,
        circumstances: originalSnapshot.circumstances,
        constraints: originalSnapshot.constraints,
        timeHorizon: originalSnapshot.timeHorizon,
        mode: originalSnapshot.mode,
        result: alternativeResult.data,
      },
      variableChange: isolatedRequest.variableChange,
      comparison: parsedGeneration.data.comparison,
    });
    if (!parsedBranch.success) return failure("INVALID_MODEL_OUTPUT");

    return jsonResponse({ ok: true, branch: parsedBranch.data });
  };
}
