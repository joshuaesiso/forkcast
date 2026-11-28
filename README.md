# FORKCAST

**Don't just make a decision. Stress-test it first.**

FORKCAST is an AI decision stress-testing platform that helps people explore plausible futures, challenge assumptions, and compare alternative paths before committing to consequential decisions.

Rather than claiming to predict what will happen, FORKCAST gives users a structured environment for thinking through uncertainty.

## The experience

1. **Describe a decision** — provide the circumstances, constraints, and time horizon.
2. **Explore three scenario lenses**:
   - **The Breakthrough:** a favourable but plausible future.
   - **The Twist:** an unexpected development that could change the situation.
   - **The Warning:** an adverse but plausible future.
3. **Examine the reasoning** — review assumptions, risks, opportunities, evidence, and uncertainties.
4. **Create an alternative path** — change an important decision variable while preserving the original decision.
5. **Compare paths** — examine what may change, what remains, and the potential trade-offs.

Scenarios are explorations, not predictions, guarantees, or objectively calculated probabilities. AI-generated analysis should be treated as hypotheses to examine, not facts.

## Try FORKCAST

**Live application:** https://forkcast-nine-khaki.vercel.app

The application includes a clearly labelled fictional demo experience so the core workflow can be explored without live AI credentials.

## Built with

- [Next.js](https://nextjs.org/) and React
- TypeScript
- Tailwind CSS
- [OpenAI API](https://platform.openai.com/docs/)
- Zod for structured validation
- Framer Motion
- Lucide React
- [Vercel](https://vercel.com/) for deployment

## Run locally

### Requirements

- Node.js and npm
- An OpenAI API key only if you intend to enable live generation

### Installation

```bash
git clone https://github.com/joshuaesiso/forkcast.git
cd forkcast
npm install
```

Create a local `.env.local` file in the project root if you need live AI generation:

```env
OPENAI_API_KEY=your_openai_api_key
OPENAI_MODEL=your_supported_model
FORKCAST_LIVE_GENERATION_ENABLED=false
```

Keep live generation disabled unless you have configured appropriate shared rate limits and usage controls. Set `FORKCAST_LIVE_GENERATION_ENABLED=true` only in a suitably protected environment after those controls are in place. Never expose the API key through a `NEXT_PUBLIC_` variable or commit it to Git.

Start the development server:

```bash
npm run dev
```

Open http://localhost:3000.

## Project status

FORKCAST is an early-stage, independently built project. The current focus is demonstrating the core decision exploration, scenario generation, alternative branching, and comparison experience. Live AI availability depends on server configuration and provider access; demo mode is available without an API key.

## Responsible use

FORKCAST is a decision-support and exploration tool, not a substitute for professional advice or independent research. It does not know the future. Users should verify important information, challenge generated assumptions, and make their own decisions.

For live generation and branching, decision content is sent to OpenAI. The application does not promise zero retention; applicable provider abuse-monitoring policies may still apply. Avoid entering highly sensitive personal or confidential information.

## Repository

https://github.com/joshuaesiso/forkcast
