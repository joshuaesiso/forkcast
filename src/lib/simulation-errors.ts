import type { SimulationErrorCode } from "./simulation-schema";

export type SimulationServiceErrorCode = Extract<
  SimulationErrorCode,
  | "LIVE_UNAVAILABLE"
  | "RATE_LIMITED"
  | "REFUSED"
  | "INCOMPLETE_RESPONSE"
  | "INVALID_MODEL_OUTPUT"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_ERROR"
>;

export class SimulationServiceError extends Error {
  readonly code: SimulationServiceErrorCode;

  constructor(code: SimulationServiceErrorCode) {
    super(code);
    this.name = "SimulationServiceError";
    this.code = code;
  }
}
