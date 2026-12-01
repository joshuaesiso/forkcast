"use client";

import { useState, type FormEvent } from "react";
import {
  BranchApiResponseSchema,
  BranchRequestSchema,
  type BranchComparison,
  type BranchResult,
  type OriginalBranch,
  type VariableChange,
} from "@/lib/branch-schema";
import { CANONICAL_DEMO_ALTERNATIVE } from "@/lib/demo-branch-contract";
import {
  SimulationApiResponseSchema,
  SimulationRequestSchema,
  type Scenario,
  type TimeHorizon,
} from "@/lib/simulation-schema";
import {
  createDemoRequest,
} from "@/lib/simulation-demo";

type ScenarioKind = "breakthrough" | "twist" | "warning";

type DemoScenario = {
  kind: ScenarioKind;
  label: string;
  title: string;
  summary: string;
  assumption: string;
  uncertainty: string;
  opportunity: string;
  risk: string;
  experiment: string;
};

const horizons: TimeHorizon[] = ["6 months", "1 year", "3 years", "5 years"];
const livePrivacyNotice =
  "For live generation and branching, decision content is sent to OpenAI to generate results. FORKCAST does not promise zero retention; OpenAI’s applicable abuse-monitoring retention policies may still apply. Avoid entering highly sensitive personal or confidential information.";
const exampleDecision = "Should I leave my job to build my startup full-time?";
const exampleContext =
  "I have about eight months of personal runway, two early pilot conversations, and no paying customers yet. This is fictional example context.";

const demoScenarios: DemoScenario[] = [
  {
    kind: "breakthrough",
    label: "The Breakthrough",
    title: "A focused pilot turns interest into traction",
    summary:
      "If one pilot becomes a repeatable paid use case, full-time focus may speed up learning and delivery.",
    assumption:
      "The pilot conversations reflect a problem customers will pay to solve.",
    uncertainty: "Whether interest will convert into recurring paid use.",
    opportunity:
      "One narrow customer group could reveal a clearer product direction.",
    risk: "Working full-time may shorten the runway before demand is proven.",
    experiment:
      "Offer a six-week paid pilot to one design partner and agree on a stop/go signal first.",
  },
  {
    kind: "twist",
    label: "The Twist",
    title: "A first customer reshapes the product",
    summary:
      "A pilot may uncover a more valuable adjacent problem than the one in the original plan.",
    assumption:
      "The customer has a real need that can be served without turning the product into bespoke work.",
    uncertainty:
      "Whether other teams share the same need or this is a one-off request.",
    opportunity:
      "A narrow use case could become a stronger starting point than the broad initial idea.",
    risk:
      "Following one customer's request could distract from the original target market.",
    experiment:
      "Interview three people outside the first pilot and check whether they describe the same problem unprompted.",
  },
  {
    kind: "warning",
    label: "The Warning",
    title: "Runway closes before repeat demand appears",
    summary:
      "If sales take longer than expected, fixed costs may rise before the product has reliable repeat use.",
    assumption:
      "Current savings and pilot timing are enough to support the planned search for demand.",
    uncertainty: "How long a first sale and repeat purchase will actually take.",
    opportunity:
      "Keeping the role temporarily could preserve income while testing the highest-risk assumption.",
    risk:
      "Leaving before the demand signal is clear may create financial pressure and reduce options.",
    experiment:
      "Set a 60-day validation milestone while still employed, with a personal runway floor you will not cross.",
  },
];

type DisplayError = { code: string; message: string };

export default function DecisionStudio() {
  const [decision, setDecision] = useState("");
  const [circumstances, setCircumstances] = useState("");
  const [constraints, setConstraints] = useState("");
  const [horizon, setHorizon] = useState<TimeHorizon>("1 year");
  const [activeScenario, setActiveScenario] =
    useState<ScenarioKind>("breakthrough");
  const [result, setResult] = useState<OriginalBranch | null>(null);
  const [error, setError] = useState<DisplayError | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittingMode, setSubmittingMode] = useState<"live" | "demo" | null>(null);
  const [notice, setNotice] = useState("");

  const selectedScenario =
    demoScenarios.find((scenario) => scenario.kind === activeScenario) ??
    demoScenarios[0];

  async function runSimulation(mode: "live" | "demo") {
    if (isSubmitting) return;

    setIsSubmitting(true);
    setSubmittingMode(mode);
    setError(null);
    setResult(null);
    setNotice("");

    const requestBody =
      mode === "demo"
        ? createDemoRequest(horizon)
        : {
            mode,
            decision: decision.trim(),
            circumstances: circumstances.trim() || undefined,
            constraints: constraints.trim() || undefined,
            timeHorizon: horizon,
          };

    try {
      const response = await fetch("/api/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
      });
      const rawResponse: unknown = await response.json();
      const parsedResponse = SimulationApiResponseSchema.safeParse(rawResponse);

      if (!parsedResponse.success) {
        setError({
          code: "INVALID_RESPONSE",
          message:
            "The simulation service returned an unreadable response. Please try again or use the demo.",
        });
        return;
      }

      if (!parsedResponse.data.ok) {
        setError(parsedResponse.data.error);
        return;
      }

      if (!response.ok) {
        setError({
          code: "UPSTREAM_ERROR",
          message:
            "The simulation service could not complete the request. Please try again or use the demo.",
        });
        return;
      }

      const submittedRequest = SimulationRequestSchema.parse(requestBody);
      setResult({
        decisionId: crypto.randomUUID(),
        decision: submittedRequest.decision,
        circumstances: submittedRequest.circumstances,
        constraints: submittedRequest.constraints,
        timeHorizon: submittedRequest.timeHorizon,
        mode: parsedResponse.data.mode,
        result: parsedResponse.data.result,
      });
      setNotice(
        mode === "demo"
          ? "The fictional demo is ready. It does not use the decision you entered."
          : "Your live AI scenario set is ready for review.",
      );
    } catch {
      setError({
        code: "NETWORK_ERROR",
        message:
          "Could not reach the simulation service. Check your connection or explore the fictional demo.",
      });
    } finally {
      setIsSubmitting(false);
      setSubmittingMode(null);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void runSimulation("live");
  }

  function loadExample() {
    setDecision(exampleDecision);
    setCircumstances(exampleContext);
    setConstraints("I want to protect a minimum personal savings buffer.");
    setHorizon("1 year");
    setResult(null);
    setError(null);
    setNotice("The fictional example is loaded. Edit it to fit your decision.");
    document.getElementById("decision-input")?.focus();
  }

  function updateBrief(field: "decision" | "circumstances" | "constraints", value: string) {
    if (field === "decision") setDecision(value);
    if (field === "circumstances") setCircumstances(value);
    if (field === "constraints") setConstraints(value);
    setResult(null);
    setError(null);
    setNotice("");
  }

  return (
    <>
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="FORKCAST home">
          <span className="wordmark-mark" aria-hidden="true">
            <svg viewBox="0 0 28 28" fill="none">
              <path d="M14 23V14M14 14L7 7M14 14l7-7M7 7v5M21 7v5" />
              <circle cx="14" cy="23" r="2" />
              <circle cx="7" cy="6" r="2" />
              <circle cx="21" cy="6" r="2" />
            </svg>
          </span>
          <span>FORKCAST</span>
        </a>
        <a className="header-link" href="#decision">
          Stress-test a decision <span aria-hidden="true">↘</span>
        </a>
      </header>

      <main id="top">
        <section className="hero-grid" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-dot" aria-hidden="true" />
              Decision stress-testing for what comes next
            </p>
            <h1 id="hero-title">
              Before you commit,
              <br />
              <em>stress-test</em> the decision.
            </h1>
            <p className="hero-description">
              Explore possible futures. Challenge the assumptions behind your
              choice. Compare another path before you commit.
            </p>
            <div className="audience-note" aria-label="Designed for">
              <span>For students</span>
              <span className="audience-divider" aria-hidden="true">/</span>
              <span>For founders</span>
              <span className="audience-divider" aria-hidden="true">/</span>
              <span>For consequential choices</span>
            </div>
          </div>

          <aside className="workflow-note" aria-label="How Forkcast works">
            <p className="workflow-kicker">A clearer way to think it through</p>
            <ol className="workflow-list">
              <li><span className="workflow-number">01</span><span>Map your context and constraints</span></li>
              <li><span className="workflow-number">02</span><span>Examine three plausible paths</span></li>
              <li><span className="workflow-number">03</span><span>Change one variable and compare</span></li>
            </ol>
            <p className="workflow-footnote">
              Possibilities to explore, never promises about what will happen.
            </p>
          </aside>
        </section>

        <section className="workspace-grid" aria-label="Decision workspace">
          <div className="input-panel" id="decision">
            <div className="panel-heading">
              <div>
                <p className="section-kicker">Start with the decision</p>
                <h2>What are you weighing?</h2>
              </div>
              <span className="step-marker">01 / 03</span>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="field-group">
                <label className="field-label" htmlFor="decision-input">
                  Describe the choice in your own words
                </label>
                <p className="field-hint" id="decision-hint">
                  What are you deciding, and what makes it difficult right now?
                </p>
                <textarea
                  id="decision-input"
                  name="decision"
                  className="decision-textarea"
                  placeholder="I’m deciding whether to…"
                  value={decision}
                  disabled={isSubmitting}
                  onChange={(event) => updateBrief("decision", event.target.value)}
                  aria-describedby="decision-hint"
                  maxLength={1200}
                  minLength={12}
                  required
                />
                <div className="field-meta">
                  <span>Be as specific as feels useful.</span>
                  <span>{decision.length} / 1200</span>
                </div>
              </div>

              <details className="context-disclosure">
                <summary>
                  <span className="summary-plus" aria-hidden="true">+</span>
                  Add circumstances and constraints
                  <span className="optional-label">Optional</span>
                </summary>
                <div className="context-content">
                  <label className="field-label" htmlFor="circumstances-input">
                    Your circumstances
                  </label>
                  <p className="field-hint" id="circumstances-hint">
                    What is happening around this decision? Include responsibilities,
                    support, location, or other context if useful.
                  </p>
                  <textarea
                    id="circumstances-input"
                    name="circumstances"
                    className="context-textarea"
                    placeholder="The situation around this choice…"
                    value={circumstances}
                    disabled={isSubmitting}
                    onChange={(event) => updateBrief("circumstances", event.target.value)}
                    aria-describedby="circumstances-hint"
                    maxLength={1800}
                  />
                  <div className="field-meta">
                    <span>Only include details you’re comfortable sharing.</span>
                    <span>{circumstances.length} / 1800</span>
                  </div>

                  <label className="field-label context-subfield" htmlFor="constraints-input">
                    Constraints to respect
                  </label>
                  <p className="field-hint" id="constraints-hint">
                    What cannot change, or what limits your options? For example,
                    budget, deadlines, or commitments.
                  </p>
                  <textarea
                    id="constraints-input"
                    name="constraints"
                    className="context-textarea"
                    placeholder="Limits, commitments, and non-negotiables…"
                    value={constraints}
                    disabled={isSubmitting}
                    onChange={(event) => updateBrief("constraints", event.target.value)}
                    aria-describedby="constraints-hint"
                    maxLength={1800}
                  />
                  <div className="field-meta">
                    <span>Only include details you’re comfortable sharing.</span>
                    <span>{constraints.length} / 1800</span>
                  </div>
                </div>
              </details>

              <fieldset className="horizon-fieldset">
                <legend>What time horizon matters most?</legend>
                <div className="horizon-options">
                  {horizons.map((option) => (
                    <label className="horizon-option" key={option}>
                      <input
                        type="radio"
                        name="timeHorizon"
                        value={option}
                        checked={horizon === option}
                        disabled={isSubmitting}
                        onChange={() => {
                          setHorizon(option);
                          setResult(null);
                          setError(null);
                          setNotice("");
                        }}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="form-actions form-actions-stacked">
                <div className="form-button-row">
                  <button
                    className="primary-button"
                    type="submit"
                    disabled={isSubmitting}
                  >
                    {isSubmitting
                      ? submittingMode === "demo"
                        ? "Loading fictional demo…"
                        : "Building your scenarios…"
                      : "Stress-test this decision"}
                    {!isSubmitting && <span aria-hidden="true">↗</span>}
                  </button>
                  <button
                    className="demo-action-button"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void runSimulation("demo")}
                  >
                    Try the demo <span>· no API key</span>
                  </button>
                </div>
                <span className="privacy-note">
                  {livePrivacyNotice} Demo uses fictional sample data only.
                </span>
              </div>
            </form>

            <p className="form-notice" role="status" aria-live="polite">
              {notice}
            </p>

            {isSubmitting && (
              <div className="loading-state" role="status" aria-live="polite">
                <span className="loading-spinner" aria-hidden="true" />
                <span>
                  {submittingMode === "demo"
                    ? "Preparing the prewritten fictional example…"
                    : `Examining plausible paths across ${horizon.toLowerCase()}…`}
                </span>
              </div>
            )}

            {error && (
              <div className="request-error" role="alert">
                <p>{error.message}</p>
                <p className="request-error-note">
                  Demo mode uses a separate fictional founder example and does not
                  use the decision you entered.
                </p>
                <button
                  className="text-button"
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void runSimulation("demo")}
                >
                  Explore the fictional demo <span aria-hidden="true">↗</span>
                </button>
              </div>
            )}
          </div>

          <aside className="demo-panel" aria-labelledby="demo-title">
            <div className="demo-topline">
              <span className="demo-badge">
                <span className="demo-badge-dot" aria-hidden="true" />
                Interactive example
              </span>
              <span className="demo-index">EXAMPLE 01</span>
            </div>
            <h2 id="demo-title">One decision. Three lenses.</h2>
            <p className="demo-decision">“{exampleDecision}”</p>
            <p className="demo-context">
              <span>Fictional context</span> Eight months of personal runway,
              two early pilot conversations, and no paying customers.
            </p>

            <div className="scenario-switcher" role="group" aria-label="Choose a demonstration scenario">
              {demoScenarios.map((scenario) => (
                <button
                  className={`scenario-switch scenario-${scenario.kind}${activeScenario === scenario.kind ? " is-selected" : ""}`}
                  key={scenario.kind}
                  type="button"
                  aria-pressed={activeScenario === scenario.kind}
                  onClick={() => setActiveScenario(scenario.kind)}
                >
                  {scenario.label.replace("The ", "")}
                </button>
              ))}
            </div>

            <article
              className={`demo-scenario-card scenario-card-${selectedScenario.kind}`}
              aria-live="polite"
              aria-atomic="true"
            >
              <p className="scenario-label">{selectedScenario.label}</p>
              <h3>{selectedScenario.title}</h3>
              <p className="scenario-summary">{selectedScenario.summary}</p>
              <div className="scenario-detail-list">
                <p><span>Assumption</span>{selectedScenario.assumption}</p>
                <p><span>Uncertainty</span>{selectedScenario.uncertainty}</p>
                <p><span>Opportunity</span>{selectedScenario.opportunity}</p>
                <p><span>Risk</span>{selectedScenario.risk}</p>
                <p className="experiment-detail"><span>Evidence to gather</span>{selectedScenario.experiment}</p>
              </div>
            </article>

            <div className="demo-footer">
              <p>
                Fictional, prewritten illustration. These hypotheses are not
                AI output or a forecast.
              </p>
              <button
                className="text-button"
                type="button"
                disabled={isSubmitting}
                onClick={loadExample}
              >
                Use this example in the form <span aria-hidden="true">↗</span>
              </button>
            </div>
          </aside>
        </section>

        {result && (
          <SimulationResults
            key={result.decisionId}
            original={result}
          />
        )}

        <section className="principles-row" aria-label="FORKCAST principles">
          <div><span className="principle-number">A</span><p>Possibilities, not predictions</p></div>
          <div><span className="principle-number">B</span><p>Assumptions made visible</p></div>
          <div><span className="principle-number">C</span><p>Change one thing. Compare paths.</p></div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="footer-wordmark" href="#top">FORKCAST</a>
        <p>Explore possible futures. Keep the decision yours.</p>
      </footer>
    </>
  );
}

function SimulationResults({
  original,
}: {
  original: OriginalBranch;
}) {
  const { result } = original;
  const isDemo = original.mode === "demo";
  const scenarios: Scenario[] = Object.values(result.scenarios);
  const [draft, setDraft] = useState(() => initialBranchDraft(original));
  const [branch, setBranch] = useState<BranchResult | null>(null);
  const [branchError, setBranchError] = useState("");
  const [isBranching, setIsBranching] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(true);
  const [branchView, setBranchView] = useState<BranchView>("compare");

  function updateDraft(field: keyof BranchDraft, value: string | boolean) {
    setDraft((current) => ({ ...current, [field]: value }));
    setBranchError("");
  }

  async function submitAlternative(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBranching) return;

    const candidate = BranchRequestSchema.safeParse({
      originalBranch: original,
      alternativeBranchId: crypto.randomUUID(),
      variableChange: {
        name: draft.variableName,
        originalValue: draft.originalValue,
        newValue: draft.newValue,
      },
      alternativeDecision: draft.alternativeDecision,
      confirmedSingleVariableChange: draft.confirmedSingleVariableChange,
    });

    if (!candidate.success) {
      setBranchError(
        draft.confirmedSingleVariableChange
          ? candidate.error.issues[0]?.message ??
              "Describe one clear variable change and review the alternative decision."
          : "Confirm that the named variable is the only intended change. If the alternative needs several unrelated changes, clarify it before generating.",
      );
      return;
    }

    setIsBranching(true);
    setBranchError("");
    try {
      const response = await fetch("/api/branch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(candidate.data),
      });
      const rawResponse: unknown = await response.json();
      const parsedResponse = BranchApiResponseSchema.safeParse(rawResponse);

      if (!parsedResponse.success) {
        setBranchError(
          "The branching service returned an unreadable response. Your original path is unchanged.",
        );
        return;
      }
      if (!parsedResponse.data.ok) {
        setBranchError(parsedResponse.data.error.message);
        return;
      }
      if (!response.ok) {
        setBranchError(
          "The alternative could not be generated. Your original path is unchanged.",
        );
        return;
      }

      setBranch(parsedResponse.data.branch);
      setBranchView("compare");
      setIsFormOpen(false);
    } catch {
      setBranchError(
        "Could not reach the branching service. Your original path is unchanged; check your connection and try again.",
      );
    } finally {
      setIsBranching(false);
    }
  }

  return (
    <section className="simulation-results" aria-labelledby="results-title">
      <div className="results-heading">
        <div>
          <p className="section-kicker">Original path</p>
          <h2 id="results-title">Three paths to examine.</h2>
        </div>
        <div className="result-badges">
          <span className={`result-mode-badge ${isDemo ? "is-demo" : "is-live"}`}>
            {isDemo ? "Fictional demo output" : "Live AI output"}
          </span>
          <span className="result-horizon">{original.timeHorizon}</span>
        </div>
      </div>

      <div className={`result-brief ${isDemo ? "result-brief-demo" : ""}`}>
        <div>
          <p className="result-brief-label">
            {isDemo ? "Fictional sample decision" : "You provided"}
          </p>
          <p className="result-source-decision">{original.decision}</p>
          <div className="result-source-context">
            {original.circumstances && <p><strong>Circumstances:</strong> {original.circumstances}</p>}
            {original.constraints && <p><strong>Constraints:</strong> {original.constraints}</p>}
            {isDemo && <p className="demo-independence-note">This is fictional sample content.</p>}
          </div>
        </div>
        <div className="ai-summary">
          <p className="result-brief-label">
            {isDemo ? "Sample summary" : "AI-written decision summary"}
          </p>
          <p>{result.decisionSummary}</p>
        </div>
      </div>

      <p className="results-integrity-note">
        These are possibilities to stress-test, not predictions. Assumptions and
        uncertainties are generated hypotheses, not user-provided facts.
      </p>

      <div className="scenario-results-grid">
        {scenarios.map((scenario) => (
          <ScenarioResultCard key={scenario.id} scenario={scenario} />
        ))}
      </div>

      <div className="branch-entry">
        {!isFormOpen ? (
          <button
            className="branch-open-button"
            type="button"
            onClick={() => setIsFormOpen(true)}
          >
            {branch ? "Explore a different alternative path" : "Explore an alternative path"}
            <span aria-hidden="true">↗</span>
          </button>
        ) : (
          <form className="branch-form" onSubmit={submitAlternative}>
            <div className="branch-form-heading">
              <div>
                <p className="section-kicker">Change one variable</p>
                <h3>Explore an alternative path</h3>
              </div>
              {branch && (
                <button
                  className="branch-cancel-button"
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isBranching}
                >
                  Close
                </button>
              )}
            </div>
            <p className="branch-form-intro">
              Keep the circumstances, constraints, and {original.timeHorizon} horizon as they are. Name one variable and its replacement value. If the alternative needs several unrelated changes, clarify it before continuing.
            </p>
            {isDemo && (
              <p className="branch-demo-note">
                The fields below show the predefined demo alternative. It uses prewritten fictional scenarios and does not dynamically analyze custom demo changes.
              </p>
            )}
            <div className="branch-fields-grid">
              <label>
                <span>Variable to change</span>
                <input
                  required
                  maxLength={80}
                  value={draft.variableName}
                  readOnly={isDemo}
                  onChange={(event) => updateDraft("variableName", event.target.value)}
                  placeholder="For example, commitment level"
                />
              </label>
              <label>
                <span>Original value</span>
                <input
                  required
                  maxLength={240}
                  value={draft.originalValue}
                  readOnly={isDemo}
                  onChange={(event) => updateDraft("originalValue", event.target.value)}
                  placeholder="What the original path assumes"
                />
              </label>
              <label>
                <span>New value</span>
                <input
                  required
                  maxLength={240}
                  value={draft.newValue}
                  readOnly={isDemo}
                  onChange={(event) => updateDraft("newValue", event.target.value)}
                  placeholder="What changes in the alternative"
                />
              </label>
              <label className="branch-decision-field">
                <span>Alternative decision wording</span>
                <textarea
                  required
                  minLength={12}
                  maxLength={1200}
                  rows={2}
                  value={draft.alternativeDecision}
                  readOnly={isDemo}
                  onChange={(event) => updateDraft("alternativeDecision", event.target.value)}
                  placeholder="Describe the alternative while keeping other details fixed"
                />
              </label>
            </div>

            <div className="branch-change-review" aria-live="polite">
              <p className="result-brief-label">Review the proposed change</p>
              <p><strong>{draft.variableName || "Variable"}:</strong> {draft.originalValue || "original value"} <span aria-hidden="true">→</span> {draft.newValue || "new value"}</p>
              <p><strong>Alternative:</strong> {draft.alternativeDecision || "Add the alternative decision wording above."}</p>
              <p><strong>Unchanged:</strong> {original.circumstances || "No circumstances provided"}; {original.constraints || "no constraints provided"}; {original.timeHorizon} horizon.</p>
            </div>

            <label className="branch-confirmation">
              <input
                type="checkbox"
                checked={draft.confirmedSingleVariableChange}
                onChange={(event) => updateDraft("confirmedSingleVariableChange", event.target.checked)}
              />
              <span>I reviewed this alternative. The named variable is the only intended change.</span>
            </label>

            {branchError && <div className="branch-error" role="alert">{branchError}</div>}
            {isBranching && (
              <p className="branch-loading" role="status">
                <span className="loading-spinner" aria-hidden="true" />
                {isDemo ? "Preparing the fictional alternative and comparison…" : "Generating the alternative and comparison…"}
              </p>
            )}
            <div className="branch-form-actions">
              <button className="primary-button" type="submit" disabled={isBranching}>
                {isBranching ? "Generating alternative…" : "Generate alternative path"}
                {!isBranching && <span aria-hidden="true">↗</span>}
              </button>
              {branch && !isBranching && (
                <button className="branch-cancel-button" type="button" onClick={() => setIsFormOpen(false)}>
                  Keep current comparison
                </button>
              )}
              <p className="privacy-note">
                {isDemo
                  ? "This branch uses prewritten fictional sample content."
                  : livePrivacyNotice}
              </p>
            </div>
          </form>
        )}
      </div>

      {branch && (
        <BranchExplorer
          branch={branch}
          view={branchView}
          onViewChange={setBranchView}
        />
      )}
    </section>
  );
}

type BranchDraft = {
  variableName: string;
  originalValue: string;
  newValue: string;
  alternativeDecision: string;
  confirmedSingleVariableChange: boolean;
};

type BranchView = "compare" | "original" | "alternative";

function initialBranchDraft(original: OriginalBranch): BranchDraft {
  if (original.mode === "demo") {
    return {
      ...CANONICAL_DEMO_ALTERNATIVE,
      confirmedSingleVariableChange: false,
    };
  }
  return {
    variableName: "Decision approach",
    originalValue: "",
    newValue: "",
    alternativeDecision: "",
    confirmedSingleVariableChange: false,
  };
}

function BranchExplorer({
  branch,
  view,
  onViewChange,
}: {
  branch: BranchResult;
  view: BranchView;
  onViewChange: (view: BranchView) => void;
}) {
  const { originalBranch, alternativeBranch, comparison } = branch;
  const options: { id: BranchView; label: string }[] = [
    { id: "compare", label: "Compare paths" },
    { id: "original", label: "Original path" },
    { id: "alternative", label: "Alternative path" },
  ];

  return (
    <section className="branch-explorer" aria-labelledby="branch-results-title">
      <div className="branch-explorer-heading">
        <div>
          <p className="section-kicker">{branch.originalBranch.mode === "demo" ? "Fictional sample comparison" : "Alternative branch"}</p>
          <h3 id="branch-results-title">Two paths to compare.</h3>
        </div>
        <span className={`result-mode-badge ${branch.originalBranch.mode === "demo" ? "is-demo" : "is-live"}`}>
          {branch.originalBranch.mode === "demo" ? "Fictional demo" : "Live AI analysis"}
        </span>
      </div>

      <div className="branch-view-switcher" role="group" aria-label="Choose which branch view to show">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={view === option.id}
            className={view === option.id ? "is-selected" : ""}
            onClick={() => onViewChange(option.id)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className="branch-status" role="status">
        Alternative path ready. The original scenario set remains available and unchanged.
      </p>

      {view === "compare" ? (
        <>
          <div className="branch-path-grid">
            <BranchPathPanel
              title="Original path"
              branch={originalBranch}
              change={branch.variableChange}
              isAlternative={false}
            />
            <BranchPathPanel
              title="Alternative path"
              branch={alternativeBranch}
              change={branch.variableChange}
              isAlternative
            />
          </div>
          <BranchComparisonPanel comparison={comparison} />
        </>
      ) : (
        <BranchPathPanel
          title={view === "original" ? "Original path" : "Alternative path"}
          branch={view === "original" ? originalBranch : alternativeBranch}
          change={branch.variableChange}
          isAlternative={view === "alternative"}
        />
      )}
      <p className="branch-integrity-note">
        Scenario differences are AI-generated hypotheses for discussion, not guaranteed causal effects or recommendations.
      </p>
    </section>
  );
}

function BranchPathPanel({
  title,
  branch,
  change,
  isAlternative,
}: {
  title: string;
  branch: OriginalBranch | BranchResult["alternativeBranch"];
  change: VariableChange;
  isAlternative: boolean;
}) {
  const modeName = branch.mode === "demo" ? "Fictional demo output" : "Live AI output";
  const scenarios: Scenario[] = Object.values(branch.result.scenarios);

  return (
    <article className={`branch-path-panel ${isAlternative ? "is-alternative" : "is-original"}`}>
      <div className="branch-path-heading">
        <div>
          <p className="section-kicker">{title}</p>
          <h4>{branch.decision}</h4>
        </div>
        <span className={`result-mode-badge ${branch.mode === "demo" ? "is-demo" : "is-live"}`}>{modeName}</span>
      </div>
      <div className="branch-path-context">
        <p><strong>{change.name}</strong> · {isAlternative ? `${change.originalValue} → ${change.newValue}` : change.originalValue}</p>
        {branch.circumstances && <p><strong>Same circumstances:</strong> {branch.circumstances}</p>}
        {branch.constraints && <p><strong>Same constraints:</strong> {branch.constraints}</p>}
        <p><strong>Horizon:</strong> {branch.timeHorizon}</p>
      </div>
      <p className="branch-path-summary">{branch.result.decisionSummary}</p>
      <div className="branch-path-scenarios">
        {scenarios.map((scenario) => (
          <ScenarioResultCard key={scenario.id} scenario={scenario} />
        ))}
      </div>
    </article>
  );
}

type ComparisonCategory = Exclude<keyof BranchComparison, "scenarioComparisons">;

const comparisonSections: {
  key: ComparisonCategory;
  title: string;
}[] = [
  { key: "whatChanged", title: "What changed" },
  { key: "whatRemainedSimilar", title: "What remained similar" },
  { key: "risksIntroducedOrIncreased", title: "Risks introduced or increased" },
  { key: "risksReducedOrRemoved", title: "Risks reduced or removed" },
  { key: "opportunitiesGained", title: "Opportunities gained" },
  { key: "opportunitiesPotentiallyLost", title: "Opportunities potentially lost" },
  { key: "assumptionsStillUntested", title: "Assumptions still untested" },
  { key: "evidenceToGather", title: "Evidence to gather" },
];

function BranchComparisonPanel({ comparison }: { comparison: BranchComparison }) {
  const scenarioNames: Record<ScenarioKind, string> = {
    breakthrough: "The Breakthrough",
    twist: "The Twist",
    warning: "The Warning",
  };

  return (
    <div className="branch-comparison-panel">
      <div className="branch-comparison-heading">
        <div>
          <p className="section-kicker">Structured comparison</p>
          <h4>How the paths differ</h4>
        </div>
        <p>Each point includes source wording from both scenario sets.</p>
      </div>
      <div className="branch-comparison-grid">
        {comparisonSections.map(({ key, title }) => (
          <section className="branch-comparison-section" key={key}>
            <h5>{title}</h5>
            <ul>
              {comparison[key].map((point, index) => (
                <li key={`${key}-${index}`}>
                  <p>{point.analysis}</p>
                  <blockquote>
                    <span>Original</span> “{point.originalEvidence}”
                  </blockquote>
                  <blockquote>
                    <span>Alternative</span> “{point.alternativeEvidence}”
                  </blockquote>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section className="scenario-comparison-section">
        <h5>Scenario by scenario</h5>
        <div className="scenario-comparison-grid">
          {(["breakthrough", "twist", "warning"] as const).map((kind) => {
            const item = comparison.scenarioComparisons[kind];
            return (
              <article key={kind}>
                <h6>{scenarioNames[kind]}</h6>
                <p>{item.analysis}</p>
                <blockquote><span>Original</span> “{item.originalEvidence}”</blockquote>
                <blockquote><span>Alternative</span> “{item.alternativeEvidence}”</blockquote>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function ScenarioResultCard({ scenario }: { scenario: Scenario }) {
  return (
    <article className={`scenario-result-card scenario-result-${scenario.id}`}>
      <div className="scenario-result-heading">
        <p className="scenario-label">{scenario.name}</p>
        <span className="scenario-result-mark" aria-hidden="true">
          {scenario.id === "breakthrough"
            ? "↗"
            : scenario.id === "twist"
              ? "⤨"
              : "↘"}
        </span>
      </div>
      <p className="scenario-narrative">{scenario.narrative}</p>

      <details className="result-details" open>
        <summary>Key milestones</summary>
        <ol className="result-milestones">
          {scenario.milestones.map((milestone) => (
            <li key={`${milestone.timeframe}-${milestone.development}`}>
              <span>{milestone.timeframe}</span>
              <p>{milestone.development}</p>
            </li>
          ))}
        </ol>
      </details>

      <ResultList title="AI-generated assumptions" items={scenario.assumptions} />
      <ResultList title="Uncertainties" items={scenario.uncertainties} />
      <ResultList title="Opportunities" items={scenario.opportunities} />
      <ResultList title="Risks" items={scenario.risks} />
      <ResultList title="Evidence to gather" items={scenario.evidenceToGather} />
    </article>
  );
}

function ResultList({ title, items }: { title: string; items: string[] }) {
  return (
    <details className="result-details">
      <summary>{title}</summary>
      <ul>
        {items.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </details>
  );
}
