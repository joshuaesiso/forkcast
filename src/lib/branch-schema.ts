import { z } from "zod";
import {
  SimulationModeSchema,
  SimulationResultSchema,
  TimeHorizonSchema,
} from "./simulation-schema";

const BranchDecisionSchema = z
  .string()
  .max(1200)
  .refine((value) => value.trim().length >= 12);

const AlternativeDecisionSchema = z
  .string()
  .trim()
  .min(12)
  .max(1200);

const OptionalBranchContextSchema = z.string().max(1800);

export const OriginalBranchSchema = z
  .object({
    decisionId: z.string().uuid(),
    decision: BranchDecisionSchema,
    circumstances: OptionalBranchContextSchema.optional(),
    constraints: OptionalBranchContextSchema.optional(),
    timeHorizon: TimeHorizonSchema,
    mode: SimulationModeSchema,
    result: SimulationResultSchema,
  })
  .strict()
  .superRefine((branch, context) => {
    if (branch.result.timeHorizon !== branch.timeHorizon) {
      context.addIssue({
        code: "custom",
        path: ["result", "timeHorizon"],
        message: "The original result must retain its selected time horizon.",
      });
    }
  });

export const VariableChangeSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    originalValue: z.string().trim().min(3).max(240),
    newValue: z.string().trim().min(3).max(240),
  })
  .strict()
  .superRefine((change, context) => {
    if (change.originalValue.toLocaleLowerCase() === change.newValue.toLocaleLowerCase()) {
      context.addIssue({
        code: "custom",
        path: ["newValue"],
        message: "The new value must differ from the original value.",
      });
    }
  });

const ComparisonEvidenceSchema = z.string().min(3).max(220);

export const BranchComparisonPointSchema = z
  .object({
    analysis: z.string().min(1).max(360),
    originalEvidence: ComparisonEvidenceSchema,
    alternativeEvidence: ComparisonEvidenceSchema,
  })
  .strict();

const ComparisonPointsSchema = z.array(BranchComparisonPointSchema).min(1).max(3);

const ScenarioComparisonSchema = z
  .object({
    originalEvidence: ComparisonEvidenceSchema,
    alternativeEvidence: ComparisonEvidenceSchema,
    analysis: z.string().min(1).max(360),
  })
  .strict();

export const BranchComparisonSchema = z
  .object({
    whatChanged: ComparisonPointsSchema,
    whatRemainedSimilar: ComparisonPointsSchema,
    risksIntroducedOrIncreased: ComparisonPointsSchema,
    risksReducedOrRemoved: ComparisonPointsSchema,
    opportunitiesGained: ComparisonPointsSchema,
    opportunitiesPotentiallyLost: ComparisonPointsSchema,
    assumptionsStillUntested: ComparisonPointsSchema,
    evidenceToGather: ComparisonPointsSchema,
    scenarioComparisons: z
      .object({
        breakthrough: ScenarioComparisonSchema,
        twist: ScenarioComparisonSchema,
        warning: ScenarioComparisonSchema,
      })
      .strict(),
  })
  .strict();

export const BranchRequestSchema = z
  .object({
    originalBranch: OriginalBranchSchema,
    alternativeBranchId: z.string().uuid(),
    variableChange: VariableChangeSchema,
    alternativeDecision: AlternativeDecisionSchema,
    confirmedSingleVariableChange: z.literal(true),
  })
  .strict()
  .superRefine((request, context) => {
    if (request.alternativeBranchId === request.originalBranch.decisionId) {
      context.addIssue({
        code: "custom",
        path: ["alternativeBranchId"],
        message: "The alternative branch needs its own identifier.",
      });
    }
    if (
      request.alternativeDecision.trim().toLocaleLowerCase() ===
      request.originalBranch.decision.trim().toLocaleLowerCase()
    ) {
      context.addIssue({
        code: "custom",
        path: ["alternativeDecision"],
        message: "Describe how the decision changes in the alternative path.",
      });
    }
  });

export const AlternativeBranchSchema = z
  .object({
    branchId: z.string().uuid(),
    decision: AlternativeDecisionSchema,
    circumstances: OptionalBranchContextSchema.optional(),
    constraints: OptionalBranchContextSchema.optional(),
    timeHorizon: TimeHorizonSchema,
    mode: SimulationModeSchema,
    result: SimulationResultSchema,
  })
  .strict()
  .superRefine((branch, context) => {
    if (branch.result.timeHorizon !== branch.timeHorizon) {
      context.addIssue({
        code: "custom",
        path: ["result", "timeHorizon"],
        message: "The alternative result must retain the original horizon.",
      });
    }
  });

export const BranchResultSchema = z
  .object({
    originalBranch: OriginalBranchSchema,
    alternativeBranch: AlternativeBranchSchema,
    variableChange: VariableChangeSchema,
    comparison: BranchComparisonSchema,
  })
  .strict()
  .superRefine((branch, context) => {
    if (branch.originalBranch.decisionId === branch.alternativeBranch.branchId) {
      context.addIssue({
        code: "custom",
        path: ["alternativeBranch", "branchId"],
        message: "The branch identifiers must be different.",
      });
    }
    if (branch.originalBranch.mode !== branch.alternativeBranch.mode) {
      context.addIssue({
        code: "custom",
        path: ["alternativeBranch", "mode"],
        message: "Original and alternative results must use the same mode.",
      });
    }
    if (branch.originalBranch.timeHorizon !== branch.alternativeBranch.timeHorizon) {
      context.addIssue({
        code: "custom",
        path: ["alternativeBranch", "timeHorizon"],
        message: "The alternative must preserve the original horizon.",
      });
    }
  });

export const BranchGenerationSchema = z
  .object({
    changeAssessment: z
      .object({
        isSingleVariableChange: z.boolean(),
        clarificationQuestion: z.string().min(1).max(200).nullable(),
      })
      .strict(),
    alternativeResult: SimulationResultSchema,
    comparison: BranchComparisonSchema,
  })
  .strict();

const BranchErrorCodeSchema = z.enum([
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
  "CLARIFICATION_REQUIRED",
]);

export const BranchApiResponseSchema = z.discriminatedUnion("ok", [
  z
    .object({
      ok: z.literal(true),
      branch: BranchResultSchema,
    })
    .strict(),
  z
    .object({
      ok: z.literal(false),
      error: z
        .object({
          code: BranchErrorCodeSchema,
          message: z.string().min(1).max(240),
        })
        .strict(),
    })
    .strict(),
]);

export type OriginalBranch = z.infer<typeof OriginalBranchSchema>;
export type VariableChange = z.infer<typeof VariableChangeSchema>;
export type BranchComparisonPoint = z.infer<typeof BranchComparisonPointSchema>;
export type BranchComparison = z.infer<typeof BranchComparisonSchema>;
export type BranchRequest = z.infer<typeof BranchRequestSchema>;
export type AlternativeBranch = z.infer<typeof AlternativeBranchSchema>;
export type BranchResult = z.infer<typeof BranchResultSchema>;
export type BranchGeneration = z.infer<typeof BranchGenerationSchema>;
export type BranchApiResponse = z.infer<typeof BranchApiResponseSchema>;
export type BranchErrorCode = z.infer<typeof BranchErrorCodeSchema>;
