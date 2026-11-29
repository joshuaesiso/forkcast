import {
  SimulationRequestSchema,
  SimulationResultSchema,
  type SimulationRequest,
  type SimulationResult,
  type TimeHorizon,
} from "./simulation-schema";

export const DEMO_DECISION =
  "Should I leave my job to build my startup full-time?";
export const DEMO_CIRCUMSTANCES =
  "A fictional founder has about eight months of personal runway, two early pilot conversations, and no paying customers yet.";
export const DEMO_CONSTRAINTS =
  "The founder wants to protect a minimum personal savings buffer and has not validated repeat demand.";

const finalMilestoneLabel: Record<TimeHorizon, string> = {
  "6 months": "By month 6",
  "1 year": "By the end of year 1",
  "3 years": "By the end of year 3",
  "5 years": "By the end of year 5",
};

export function createDemoSimulation(
  timeHorizon: TimeHorizon,
): SimulationResult {
  const horizonEnd = finalMilestoneLabel[timeHorizon];

  return SimulationResultSchema.parse({
    decisionSummary:
      "Fictional sample: a founder is considering leaving paid work to build a startup full-time.",
    timeHorizon,
    scenarios: {
      breakthrough: {
        id: "breakthrough",
        name: "The Breakthrough",
        narrative:
          "If a focused pilot becomes a repeatable paid use case, full-time attention may speed up learning and delivery. This path depends on customer demand becoming clearer before the founder's financial runway becomes too short.",
        milestones: [
          {
            timeframe: "First 30 days",
            development:
              "Agree a narrow pilot with one prospective customer and define what would count as useful evidence.",
          },
          {
            timeframe: horizonEnd,
            development:
              "Review whether the pilot led to paid repeat use and whether the personal savings floor was preserved.",
          },
        ],
        assumptions: [
          "The early pilot conversations reflect a problem customers will pay to solve.",
          "The founder can keep spending within the stated savings constraint.",
        ],
        uncertainties: [
          "Whether initial interest will convert into recurring paid use.",
          "How long a first sale and repeat purchase will take.",
        ],
        opportunities: [
          "A narrow customer group may reveal a clearer product direction.",
          "A successful pilot could provide a reference for similar customers.",
        ],
        risks: [
          "Working full-time may shorten the runway before demand is proven.",
          "A single pilot may not represent demand across the wider market.",
        ],
        evidenceToGather: [
          "Offer a six-week paid pilot and agree on a stop/go signal with the customer before starting.",
          "Track repeat use and willingness to pay, not only positive interview feedback.",
        ],
      },
      twist: {
        id: "twist",
        name: "The Twist",
        narrative:
          "A first pilot may expose an adjacent problem that matters more to the customer than the founder's original product idea. That could open a new direction, but it could also be a one-off request that pulls the work away from the intended market.",
        milestones: [
          {
            timeframe: "During the first pilot",
            development:
              "A customer asks for a workflow change that reveals an untested need next to the original use case.",
          },
          {
            timeframe: horizonEnd,
            development:
              "Compare the adjacent need across several independent teams before changing the product direction.",
          },
        ],
        assumptions: [
          "The adjacent need can be served without turning the product into bespoke work.",
          "Other teams may share the problem described by the first pilot customer.",
        ],
        uncertainties: [
          "Whether the new need is common or specific to one customer.",
          "Whether serving it would improve or weaken the original product thesis.",
        ],
        opportunities: [
          "A more specific problem may offer a clearer entry point than the broad idea.",
          "Early customer feedback may surface a valuable partnership or referral path.",
        ],
        risks: [
          "Following one request could distract from the original target market.",
          "Reworking the product may consume runway without confirming demand.",
        ],
        evidenceToGather: [
          "Interview three people outside the first pilot and ask how they currently handle the adjacent problem.",
          "Check whether those people would commit time or money before building the requested change.",
        ],
      },
      warning: {
        id: "warning",
        name: "The Warning",
        narrative:
          "If sales take longer than expected, personal and business costs may rise before repeat demand is clear. The founder could face more pressure and fewer options if they leave before testing the highest-risk assumptions.",
        milestones: [
          {
            timeframe: "Before changing work status",
            development:
              "Calculate a personal runway floor and define a validation milestone that can be reached while still employed.",
          },
          {
            timeframe: horizonEnd,
            development:
              "Compare actual spending and repeat demand with the agreed limits; pause or adjust if the signal is weak.",
          },
        ],
        assumptions: [
          "The current runway estimate includes irregular costs and a realistic time to first revenue.",
          "Some validation work can be done before leaving paid work.",
        ],
        uncertainties: [
          "How long it will take to reach paying customers and repeat use.",
          "Whether the founder's personal costs will change during the period.",
        ],
        opportunities: [
          "Keeping the role temporarily could preserve income while testing demand.",
          "A clear stop/go threshold may protect future options.",
        ],
        risks: [
          "Leaving before the demand signal is clear may create financial pressure.",
          "An overly optimistic runway estimate may hide the point when options narrow.",
        ],
        evidenceToGather: [
          "Set a 60-day validation milestone while employed and write down the personal runway floor.",
          "Review actual spending monthly and define in advance what would trigger a pause.",
        ],
      },
    },
  });
}

export function createDemoRequest(timeHorizon: TimeHorizon): SimulationRequest {
  return SimulationRequestSchema.parse({
    decision: DEMO_DECISION,
    circumstances: DEMO_CIRCUMSTANCES,
    constraints: DEMO_CONSTRAINTS,
    timeHorizon,
    mode: "demo",
  });
}
