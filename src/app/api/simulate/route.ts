import { createSimulationHandler } from "@/lib/simulation-handler";
import {
  generateLiveSimulation,
  hasOpenAIConfiguration,
  isLiveGenerationEnabled,
} from "@/lib/simulation-service";

export const POST = createSimulationHandler({
  isLiveEnabled: isLiveGenerationEnabled,
  isLiveConfigured: hasOpenAIConfiguration,
  generateLive: generateLiveSimulation,
});
