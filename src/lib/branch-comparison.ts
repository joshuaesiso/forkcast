import type {
  BranchComparison,
  BranchRequest,
} from "./branch-schema";
import type { SimulationResult } from "./simulation-schema";

function collectStrings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(collectStrings);
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(collectStrings);
  }
  return [];
}

function includesEvidence(source: string, evidence: string): boolean {
  return source.includes(evidence);
}

export function branchComparisonIsGrounded(
  request: BranchRequest,
  alternativeResult: SimulationResult,
  comparison: BranchComparison,
): boolean {
  const originalSource = collectStrings({
    result: request.originalBranch.result,
  }).join("\n");
  const alternativeSource = collectStrings({
    result: alternativeResult,
  }).join("\n");

  const pointGroups = [
    comparison.whatChanged,
    comparison.whatRemainedSimilar,
    comparison.risksIntroducedOrIncreased,
    comparison.risksReducedOrRemoved,
    comparison.opportunitiesGained,
    comparison.opportunitiesPotentiallyLost,
    comparison.assumptionsStillUntested,
    comparison.evidenceToGather,
  ];

  for (const group of pointGroups) {
    for (const point of group) {
      if (
        !includesEvidence(originalSource, point.originalEvidence) ||
        !includesEvidence(alternativeSource, point.alternativeEvidence)
      ) {
        return false;
      }
    }
  }

  const scenarioKinds = ["breakthrough", "twist", "warning"] as const;
  for (const kind of scenarioKinds) {
    const originalScenario = request.originalBranch.result.scenarios[kind];
    const alternativeScenario = alternativeResult.scenarios[kind];
    const comparisonForScenario = comparison.scenarioComparisons[kind];
    if (
      !includesEvidence(
        collectStrings(originalScenario).join("\n"),
        comparisonForScenario.originalEvidence,
      ) ||
      !includesEvidence(
        collectStrings(alternativeScenario).join("\n"),
        comparisonForScenario.alternativeEvidence,
      )
    ) {
      return false;
    }
  }

  return true;
}
