import {
  SimulationRequestSchema,
  SimulationResultSchema,
  type SimulationErrorCode,
  type SimulationRequest,
  type SimulationResult,
} from "./simulation-schema";
import { createDemoSimulation } from "./simulation-demo";
import { SimulationServiceError } from "./simulation-errors";

export const MAX_SIMULATION_REQUEST_BYTES = 32 * 1024;

const errorMessages: Record<SimulationErrorCode, string> = {
  INVALID_REQUEST: "Check the decision details and time horizon, then try again.",
  REQUEST_TOO_LARGE: "This decision brief is too long. Shorten it and try again.",
  UNSUPPORTED_MEDIA_TYPE: "Send the decision brief as JSON and try again.",
  LIVE_DISABLED:
    "Live AI generation is disabled on this deployment. You can still explore the fictional demo.",
  LIVE_UNAVAILABLE:
    "Live AI generation is not configured yet. You can still explore the fictional demo.",
  RATE_LIMITED:
    "The live service is receiving too many requests. Wait a moment or try the demo.",
  REFUSED:
    "The live service could not generate scenarios for this request. You can explore the fictional demo.",
  INCOMPLETE_RESPONSE:
    "The live response was incomplete. Please try again or explore the demo.",
  INVALID_MODEL_OUTPUT:
    "The live service returned an incomplete scenario format. Please try again or explore the demo.",
  UPSTREAM_TIMEOUT:
    "Live generation took too long. Please try again or explore the demo.",
  UPSTREAM_ERROR:
    "Live generation is temporarily unavailable. Please try again or explore the demo.",
};

const errorStatus: Record<SimulationErrorCode, number> = {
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
};

type BodyReadResult =
  | { ok: true; value: unknown }
  | {
      ok: false;
      code: "INVALID_REQUEST" | "REQUEST_TOO_LARGE";
    };

type SimulationHandlerDependencies = {
  isLiveEnabled: () => boolean;
  isLiveConfigured: () => boolean;
  generateLive: (request: SimulationRequest) => Promise<SimulationResult>;
};

function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

function failure(code: SimulationErrorCode): Response {
  return jsonResponse(
    { ok: false, error: { code, message: errorMessages[code] } },
    errorStatus[code],
  );
}

async function readLimitedJson(request: Request): Promise<BodyReadResult> {
  const contentLength = request.headers.get("content-length");
  if (contentLength && /^\d+$/.test(contentLength)) {
    if (Number(contentLength) > MAX_SIMULATION_REQUEST_BYTES) {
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
      if (byteLength > MAX_SIMULATION_REQUEST_BYTES) {
        try {
          await reader.cancel();
        } catch {
          // The request is already being rejected; cancellation is best-effort.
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

export function createSimulationHandler(
  dependencies: SimulationHandlerDependencies,
): (request: Request) => Promise<Response> {
  return async function POST(request: Request): Promise<Response> {
    const contentType = request.headers.get("content-type") ?? "";
    if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
      return failure("UNSUPPORTED_MEDIA_TYPE");
    }

    const body = await readLimitedJson(request);
    if (!body.ok) return failure(body.code);

    const parsedRequest = SimulationRequestSchema.safeParse(body.value);
    if (!parsedRequest.success) return failure("INVALID_REQUEST");

    const simulationRequest = parsedRequest.data;
    if (simulationRequest.mode === "demo") {
      return jsonResponse({
        ok: true,
        mode: "demo",
        result: createDemoSimulation(simulationRequest.timeHorizon),
      });
    }

    if (!dependencies.isLiveEnabled()) return failure("LIVE_DISABLED");
    if (!dependencies.isLiveConfigured()) return failure("LIVE_UNAVAILABLE");

    try {
      const result = await dependencies.generateLive(simulationRequest);
      const validatedResult = SimulationResultSchema.safeParse(result);
      if (
        !validatedResult.success ||
        validatedResult.data.timeHorizon !== simulationRequest.timeHorizon
      ) {
        return failure("INVALID_MODEL_OUTPUT");
      }
      return jsonResponse({
        ok: true,
        mode: "live",
        result: validatedResult.data,
      });
    } catch (error) {
      if (error instanceof SimulationServiceError) return failure(error.code);
      return failure("UPSTREAM_ERROR");
    }
  };
}
