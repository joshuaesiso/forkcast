import {
  BranchGenerationSchema,
  type BranchComparisonPoint,
  type BranchRequest,
  type BranchGeneration,
} from "./branch-schema";
import { branchComparisonIsGrounded } from "./branch-comparison";
import { SimulationResultSchema } from "./simulation-schema";

const horizonEnd = {
  "6 months": "By month 6",
  "1 year": "By the end of year 1",
  "3 years": "By the end of year 3",
  "5 years": "By the end of year 5",
} as const;

function makePoint(
  analysis: string,
  originalEvidence: string,
  alternativeEvidence: string,
): BranchComparisonPoint {
  return { analysis, originalEvidence, alternativeEvidence };
}

function shortEvidence(text: string): string {
  return text.slice(0, 200);
}

export function createDemoBranchGeneration(
  request: BranchRequest,
): BranchGeneration {
  const timeHorizon = request.originalBranch.timeHorizon;
  const end = horizonEnd[timeHorizon];
  const alternativeResult = SimulationResultSchema.parse({
    decisionSummary: `Fictional sample alternative: ${request.alternativeDecision}`,
    timeHorizon,
    scenarios: {
      breakthrough: {
        id: "breakthrough",
        name: "The Breakthrough",
        narrative:
          "Fictional sample: keeping paid work while building part-time may preserve income while a focused pilot tests demand. If the founder can protect a regular block of time, this path could create useful customer evidence without requiring an immediate full-time commitment.",
        milestones: [
          {
            timeframe: "First 30 days",
            development:
              "Set a weekly work block and agree a narrow pilot with one prospective customer.",
          },
          {
            timeframe: end,
            development:
              "Review paid repeat use, study or work commitments, and whether the savings buffer stayed intact.",
          },
        ],
        assumptions: [
          "A manageable weekly schedule is enough to learn from an initial pilot.",
          "The founder can keep paid work while meeting existing study or personal commitments.",
        ],
        uncertainties: [
          "Whether customer learning will progress quickly enough alongside paid work.",
          "How much protected time the pilot will require in practice.",
        ],
        opportunities: [
          "The founder may test demand while retaining earned income and preserving options.",
          "A focused pilot could clarify whether more time should later be committed.",
        ],
        risks: [
          "Part-time progress may be slower than a full-time search for customers.",
          "A weekly schedule may become difficult to sustain during busy periods.",
        ],
        evidenceToGather: [
          "Track protected build hours and customer follow-through for six weeks.",
          "Ask the pilot customer to define a useful result and whether they would pay to continue.",
        ],
      },
      twist: {
        id: "twist",
        name: "The Twist",
        narrative:
          "Fictional sample: a customer or work contact may introduce an adjacent problem that fits the founder's limited weekly schedule better than the original product idea. That could sharpen the first use case, though a single request may not represent wider demand.",
        milestones: [
          {
            timeframe: "During the first pilot",
            development:
              "Record any adjacent need and separate recurring patterns from one customer's preference.",
          },
          {
            timeframe: end,
            development:
              "Check whether several independent people describe the same problem before changing direction.",
          },
        ],
        assumptions: [
          "The adjacent problem can be tested without expanding the weekly workload too far.",
          "Other people may share the need raised by the first contact.",
        ],
        uncertainties: [
          "Whether an adjacent need appears beyond the first customer or contact.",
          "Whether a narrower use case would be more valuable than the original idea.",
        ],
        opportunities: [
          "A smaller pilot may fit around existing commitments and expose a clearer use case.",
          "A new contact could offer a low-cost way to test the adjacent problem.",
        ],
        risks: [
          "Following one request could distract from the original target market.",
          "Adding scope could make the part-time schedule harder to maintain.",
        ],
        evidenceToGather: [
          "Interview three people outside the first pilot about how they handle the adjacent problem.",
          "Ask whether they would commit time or money before building the new feature.",
        ],
      },
      warning: {
        id: "warning",
        name: "The Warning",
        narrative:
          "Fictional sample: balancing paid work, study or personal commitments, and startup delivery may leave too little time for either. Progress could stall if the founder has no protected schedule or a clear signal for when to pause and reassess.",
        milestones: [
          {
            timeframe: "Before the first pilot",
            development:
              "Choose a realistic weekly time limit and a minimum savings buffer that will not be crossed.",
          },
          {
            timeframe: end,
            development:
              "Review the actual workload and customer evidence; adjust the schedule if either constraint is under pressure.",
          },
        ],
        assumptions: [
          "The founder can protect a regular work block without harming existing commitments.",
          "The available savings buffer covers the time needed to test demand part-time.",
        ],
        uncertainties: [
          "How long it will take to find repeat demand with limited weekly hours.",
          "Whether work or study demands will leave enough capacity for the pilot.",
        ],
        opportunities: [
          "Keeping earned income may reduce immediate pressure while demand is unproven.",
          "A clear time limit and stop point may help protect other commitments.",
        ],
        risks: [
          "Part-time progress may be slower while the founder balances existing commitments.",
          "Without a protected schedule, the pilot may not produce a clear signal either way.",
        ],
        evidenceToGather: [
          "Track weekly hours and missed commitments for six weeks before extending the plan.",
          "Set a stop or review point tied to repeat customer use and the savings buffer.",
        ],
      },
    },
  });

  const original = request.originalBranch.result;
  const alt = alternativeResult;
  const change = request.variableChange;
  const comparison = {
    whatChanged: [
      makePoint(
        `${change.name} changes from “${change.originalValue}” to “${change.newValue}.”`,
        shortEvidence(original.scenarios.breakthrough.narrative),
        shortEvidence(alt.scenarios.breakthrough.narrative),
      ),
    ],
    whatRemainedSimilar: [
      makePoint(
        `Both paths retain the ${timeHorizon} horizon and the same stated circumstances and constraints.`,
        timeHorizon,
        timeHorizon,
      ),
    ],
    risksIntroducedOrIncreased: [
      makePoint(
        "The alternative still carries a risk of slower customer learning while work is done part-time.",
        original.scenarios.warning.risks[0],
        alt.scenarios.warning.risks[0],
      ),
    ],
    risksReducedOrRemoved: [
      makePoint(
        "Keeping paid work may reduce immediate income pressure, while schedule pressure remains.",
        original.scenarios.warning.risks[0],
        alt.scenarios.warning.opportunities[0],
      ),
    ],
    opportunitiesGained: [
      makePoint(
        "The alternative creates room to test demand while retaining earned income.",
        original.scenarios.warning.opportunities[0],
        alt.scenarios.breakthrough.opportunities[0],
      ),
    ],
    opportunitiesPotentiallyLost: [
      makePoint(
        "A slower schedule may delay the faster learning that full-time focus could allow.",
        shortEvidence(original.scenarios.breakthrough.narrative),
        alt.scenarios.breakthrough.risks[0],
      ),
    ],
    assumptionsStillUntested: [
      makePoint(
        "Both paths depend on untested assumptions about demand and available time.",
        original.scenarios.breakthrough.assumptions[0],
        alt.scenarios.breakthrough.assumptions[0],
      ),
    ],
    evidenceToGather: [
      makePoint(
        "Track customer follow-through and whether the alternative schedule is sustainable.",
        original.scenarios.breakthrough.evidenceToGather[0],
        alt.scenarios.warning.evidenceToGather[0],
      ),
    ],
    scenarioComparisons: {
      breakthrough: {
        originalEvidence: shortEvidence(original.scenarios.breakthrough.narrative),
        alternativeEvidence: shortEvidence(alt.scenarios.breakthrough.narrative),
        analysis:
          "The original emphasizes speed from full-time focus; the alternative keeps a pilot in view while retaining income, with progress depending on protected weekly time.",
      },
      twist: {
        originalEvidence: shortEvidence(original.scenarios.twist.narrative),
        alternativeEvidence: shortEvidence(alt.scenarios.twist.narrative),
        analysis:
          "Both paths allow an adjacent customer need to emerge; the alternative frames the test around a smaller schedule and a check for wider demand.",
      },
      warning: {
        originalEvidence: shortEvidence(original.scenarios.warning.narrative),
        alternativeEvidence: shortEvidence(alt.scenarios.warning.narrative),
        analysis:
          "The original highlights runway pressure before demand is clear; the alternative retains income but adds the challenge of balancing commitments.",
      },
    },
  };

  const parsed = BranchGenerationSchema.parse({
    changeAssessment: {
      isSingleVariableChange: true,
      clarificationQuestion: null,
    },
    alternativeResult,
    comparison,
  });
  if (!branchComparisonIsGrounded(request, parsed.alternativeResult, parsed.comparison)) {
    throw new Error("The fictional branch comparison is not grounded in its source paths.");
  }
  return parsed;
}
