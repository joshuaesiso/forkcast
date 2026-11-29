import { createBranchHandler } from "@/lib/branch-handler";
import { generateLiveBranch } from "@/lib/branch-service";
import {
  hasOpenAIConfiguration,
  isLiveGenerationEnabled,
} from "@/lib/simulation-service";

export const POST = createBranchHandler({
  isLiveEnabled: isLiveGenerationEnabled,
  isLiveConfigured: hasOpenAIConfiguration,
  generateLive: generateLiveBranch,
});
