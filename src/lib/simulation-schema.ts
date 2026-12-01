import { z } from "zod";

export const TimeHorizonSchema = z.enum([
  "6 months",
  "1 year",
  "3 years",
  "5 years",
]);

export const SimulationModeSchema = z.enum(["live", "demo"]);

const OptionalContextSchema = z.string().max(1800);

export const SimulationRequestSchema = z
  .object({
    decision: z
      .string()
      .trim()
      .min(12, "Describe the decision in at least 12 characters.")
      .max(1200, "Keep the decision under 1,200 characters."),
    circumstances: OptionalContextSchema.optional(),
    constraints: OptionalContextSchema.optional(),
    timeHorizon: TimeHorizonSchema,
    mode: SimulationModeSchema.default("live"),
  })
  .strict();

const MilestoneSchema = z
  .object({
    timeframe: z.string().min(1).max(80),
    development: z.string().min(1).max(320),
  })
  .strict();

const ScenarioDetailsSchema = z
  .object({
    narrative: z.string().min(1).max(1000),
    milestones: z.array(MilestoneSchema).min(2).max(4),
    assumptions: z.array(z.string().min(1).max(300)).min(1).max(4),
    uncertainties: z.array(z.string().min(1).max(300)).min(1).max(4),
    opportunities: z.array(z.string().min(1).max(300)).min(1).max(4),
    risks: z.array(z.string().min(1).max(300)).min(1).max(4),
    evidenceToGather: z.array(z.string().min(1).max(320)).min(1).max(3),
  })
  .strict();

const BreakthroughScenarioSchema = ScenarioDetailsSchema.extend({
  id: z.literal("breakthrough"),
  name: z.literal("The Breakthrough"),
}).strict();

const TwistScenarioSchema = ScenarioDetailsSchema.extend({
  id: z.literal("twist"),
  name: z.literal("The Twist"),
}).strict();

const WarningScenarioSchema = ScenarioDetailsSchema.extend({
  id: z.literal("warning"),
  name: z.literal("The Warning"),
}).strict();

export const SimulationResultSchema = z
  .object({
    decisionSummary: z.string().min(1).max(600),
    timeHorizon: TimeHorizonSchema,
    scenarios: z
      .object({
        breakthrough: BreakthroughScenarioSchema,
        twist: TwistScenarioSchema,
        warning: WarningScenarioSchema,
      })
      .strict(),
  })
  .strict();

const SimulationSuccessSchema = z
  .object({
    ok: z.literal(true),
    mode: SimulationModeSchema,
    result: SimulationResultSchema,
  })
  .strict();

const SimulationErrorCodeSchema = z.enum([
  "INVALID_REQUEST",
  "REQUEST_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "LIVE_DISABLED",
  "LIVE_UNAVAILABLE",
  "RATE_LIMITED",
  "REFUSED",
  "INCOMPLETE_RESPONSE",
  "INVALID_MODEL_OUTPUT",
  "UPSTREAM_TIMEOUT",
  "UPSTREAM_ERROR",
]);

const SimulationFailureSchema = z
  .object({
    ok: z.literal(false),
    error: z
      .object({
        code: SimulationErrorCodeSchema,
        message: z.string().min(1).max(240),
      })
      .strict(),
  })
  .strict();

export const SimulationApiResponseSchema = z.discriminatedUnion("ok", [
  SimulationSuccessSchema,
  SimulationFailureSchema,
]);

export type TimeHorizon = z.infer<typeof TimeHorizonSchema>;
export type SimulationMode = z.infer<typeof SimulationModeSchema>;
export type SimulationRequest = z.infer<typeof SimulationRequestSchema>;
export type SimulationResult = z.infer<typeof SimulationResultSchema>;
export type Scenario =
  SimulationResult["scenarios"][keyof SimulationResult["scenarios"]];
export type SimulationApiResponse = z.infer<
  typeof SimulationApiResponseSchema
>;
export type SimulationSuccess = z.infer<typeof SimulationSuccessSchema>;
export type SimulationFailure = z.infer<typeof SimulationFailureSchema>;
export type SimulationErrorCode = z.infer<typeof SimulationErrorCodeSchema>;
