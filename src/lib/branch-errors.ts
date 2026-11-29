export class BranchClarificationError extends Error {
  readonly question: string;

  constructor(question: string) {
    super("CLARIFICATION_REQUIRED");
    this.name = "BranchClarificationError";
    this.question = question;
  }
}
