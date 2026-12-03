# Country Analyst Assistant

Turns a country briefing into reviewed priorities and streamed recommendations.
Built with Next.js 16, React 19, TypeScript, Tailwind CSS with shadcn/ui, and Mastra for the LLM call.

## Live demo

Try it without any setup at https://country-analyst-assistant.vercel.app/.

## Recording

[link (Google Drive)](https://drive.google.com/file/d/1zsPlS-E7ORNm50gE6L_ZgmNcdXApochT/view?usp=sharing)

## Getting started

Requires Node 20.9 or later.

```bash
npm install
cp .env.example .env.local
```

Set `OPENROUTER_API_KEY` in `.env.local` to your own OpenRouter key. You can create one for free at [openrouter.ai/keys](https://openrouter.ai/keys). The default `MODEL` is a free model, so no credits are needed. Then start the app:

```bash
npm run dev
```

Open http://localhost:3000.

| Script              | What it does         |
| ------------------- | -------------------- |
| `npm run dev`       | Start the dev server |
| `npm test`          | Run the tests        |
| `npm run typecheck` | Type-check           |
| `npm run lint`      | Lint                 |

## Configuration

| Variable                               | Description                                                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `MODEL`                                | Any Mastra model id, `<provider or gateway>/<model>` ([list](https://mastra.ai/models)). Default in `.env.example`: `openrouter/nvidia/nemotron-3-ultra-550b-a55b:free`. |
| `OPENROUTER_API_KEY`                   | Required for `openrouter/` models.                                                                                                                                       |
| `AZURE_RESOURCE_NAME`, `AZURE_API_KEY` | Required for `azure-openai/` models.                                                                                                                                     |
| `LLM_FIRST_CHUNK_TIMEOUT_MS`           | Optional. How long to wait for the model's first output, default `30000`.                                                                                                |
| `LLM_TOTAL_TIMEOUT_MS`                 | Optional. Hard limit for one whole generation, default `300000`.                                                                                                         |

The variables are validated when the server starts, with a message naming any that are missing. Keys are only read on the server.

**Another provider:** change `MODEL` and set that provider's key variable, as listed on [mastra.ai/models](https://mastra.ai/models).

**Azure OpenAI:** set `MODEL=azure-openai/<deployment name>`, `AZURE_RESOURCE_NAME` and `AZURE_API_KEY`. The app registers Mastra's Azure gateway for that deployment, so no code changes. If it fails, see [Mastra's Azure OpenAI gateway docs](https://mastra.ai/models/gateways/azure-openai).

## Sample data

The Solana briefing and the three reference notes are in [`src/features/analysis/data/sample.ts`](src/features/analysis/data/sample.ts). **Use example** on the first step fills in the briefing.

## Using the app

1. **Briefing:** type a briefing or use the example, then analyze it. Progress shows each step as it runs; it can be stopped and retried.
2. **Priorities:** edit, reorder, remove, add or exclude the proposed priorities, then generate.
3. **Results:** the recommendations stream in as Markdown. Stop, retry, copy the answer, or ask follow-up questions.

The pills at the top move between steps that have been submitted. They are locked while something is streaming. Progress is saved in the browser, so a refresh brings back the analysis and the current step. **Start over** clears it.

## Technologies

- **App**
  - **Next.js 16 and React 19:** the page and the two API routes. The React Compiler handles memoization.
  - **TypeScript:** types across client and server, with request and event types inferred from the zod schemas.
- **UI**
  - **Tailwind CSS 4 and shadcn/ui** (on Radix): styling and accessible primitives such as buttons, checkboxes and collapsibles.
  - **lucide-react:** icons.
  - **Streamdown:** renders the model's Markdown while it streams, including half-written syntax.
- **Streaming and validation**
  - **eventsource-parser:** splits the streamed response into whole SSE events on the client.
  - **zod:** validates request bodies on the server and every event on the client.
- **LLM**
  - **Mastra:** the model abstraction for the generation agent. Switching provider, for example to Azure OpenAI, is a config change.
  - **OpenRouter:** the default provider, with a free model.
- **Tests and tooling**
  - **Vitest, Testing Library and jsdom:** unit and integration tests.
  - **MSW:** mocks both endpoints in the integration tests and controls the stream event by event.
  - **ESLint, Prettier, Husky and lint-staged:** linting and formatting, checked on commit.

## Design decisions

- **One page, three steps.** Each step is its own view component, so it can move to its own route later without changes.
- **Changing an earlier step.** Edits stay a draft until submitted. Resubmitting a step clears the steps after it, since they were built from it.
- **Saved progress.** Only submitted steps and finished answers are saved, not drafts or text still streaming. A refresh during a run is treated as an interruption: the step reopens with what was settled, and a first generation starts again.
- **Stopping and retrying an analysis.** Stopping keeps the briefing. Retry starts a new run with a new `runId`, and Edit briefing goes back to the form.
- **Stopping and retrying a generation.** Every retry is a new run with a new `runId`, sending the same question again. What happens to the answer depends on how the run ended:
  - **Stopped by the user:** the text received so far stays on screen, marked as stopped. Retry replaces it with a new answer. A stopped answer is never sent back to the model, so follow-up questions don't build on a half-written answer.
  - **Failed or interrupted:** the partial text is dropped and an error is shown. The question stays in the conversation, so Retry asks it again.
  - **Completed:** the answer is kept. Regenerate starts the conversation over from the approved priorities.
- **Errors.** Users see a plain message. Retry is offered only when trying again could help:
  - **Retryable:** a timeout, a rate limit (429), the provider or server being unavailable (5xx), an empty answer, an unexpected error, and a stream that closed without finishing.
  - **Not retryable:** a request the provider or our API rejected (other 4xx, such as invalid input). Sending the same request again would fail the same way, so the user is offered to edit the input instead.

## Technical approach

- **Structure.**
  - `src/lib/`: shared code (SSE helpers, env, HTTP).
  - `src/components/`: shared components, with the shadcn primitives in `ui/`.
  - `src/features/<feature>/`: feature-specific code (`components`, `hooks`, `state`, `services`, `types`, `data`, and `server/` for server-only code).

- **Streaming.** Generic SSE helpers live in `lib/sse/`, and the contract-specific code in `features/analysis/` builds on them.
  - **Server, `createEventStream`:** a generic helper that turns an `execute({ send })` function into an SSE stream. It adds the `runId` and an increasing `seq` to every event, closes the stream when `execute` finishes, and stops when the request is aborted. `createEventStreamResponse` wraps it in a `text/event-stream` response with headers that prevent buffering.
  - **Client, `readEvents`:** a generic reader for a streamed `fetch` body. `eventsource-parser` handles chunks that split an event, so it only yields whole events, each one JSON-decoded and validated with a zod schema.
  - **Client, `streamRun`:** applies the run contract on top of `readEvents`. It ignores events from other runs or with a repeated `seq`, and stops at the first terminal event. It never throws, and ends in one of four outcomes: completed, failed, aborted (the user stopped) or interrupted (the stream closed without a terminal event).
  - **Client, hooks:** `useAnalysisRun` and `useGenerationRun` wrap `streamRun` for one endpoint each. They feed events into that run's reducer and expose start, stop and retry to the views.
- **State.** Three pure reducers in `state/`, each owned by one component. Drafts (unsubmitted briefing text, priority edits) stay in the views' local state.
  - **`analysisFlowReducer`** (owned by `AnalysisFlow`): the flow across steps. Holds only what the user submitted and what runs settled on: briefing, analysis notes, proposed and approved priorities, and the finished conversation. Submitting a step clears the steps after it. This is the state saved to `localStorage`.
  - **`analysisReducer`** in `analyze-run-reducer.ts` (owned by the analysis run panel through `useAnalysisRun`): one analysis run. Its status, the progress steps, the proposed priorities and the error.
  - **`generationReducer`** (owned by `ResultsView` through `useGenerationRun`): one conversation. The turns, the answer streaming in, the status and the error. It decides what a finished run leaves behind: a completed or stopped answer is kept, and a failed or interrupted one is dropped.
- **Storage.**
  - The flow state and current step are saved to `localStorage` (`services/analysis-storage.ts`).
  - They are read on app load, so a refresh doesn't lose progress.
- **`/api/analyze` (mocked).**
  - Reports two timed steps: analyzing the briefing and checking the reference notes.
  - Always proposes the same three priorities, one per reference note.
- **`/api/generate`.**
  - Streams the answer from a Mastra agent. Provider code is isolated in `server/llm/`.
  - Stateless: the client sends the briefing, priorities and whole conversation on every turn.
- **Model output.**
  - Markdown is rendered with Streamdown, with its sanitize and harden plugins, which strip unsafe elements, attributes and URLs.
  - Raw HTML is shown as text, images are dropped, and only `https` and `mailto` links are kept.

## Tests

```bash
npm test
```

- **Integration tests** (`analysis-flow.test.tsx`) render the whole flow in jsdom with Testing Library. MSW mocks both endpoints and gives each test control of the stream, so events arrive exactly when the test sends them. They cover the full path from briefing to follow-up, stopping and retrying an analysis, stopping and retrying a generation, restoring after a refresh, and starting over.
- **Unit tests** cover `streamRun` (stop, interruption, events after a terminal event, other runs and repeated `seq`, chunk splits, HTTP errors) and the reducers' stop, retry and reset rules.

## AI tools used

- **Claude Code** was used for planning, implementation and tests. I reviewed every change.
  - `.claude/settings.json` denies reading or editing `.env` files, so keys stay out of the agent's context.
  - A Stop hook (`.claude/hooks/typecheck-lint.sh`) runs TypeScript and ESLint before the agent finishes, and sends any errors back to it to fix.
- **Claude Design** was used to explore the UI and produce the mockup and design tokens the app follows (see `docs/design-system.md`).
- **Mastra** is the AI library in the app itself: a provider-agnostic agent that streams the model's response, so the same code works with OpenRouter, Azure OpenAI or any other supported provider.

## Tradeoffs and limitations

- The mocked analysis ignores the briefing beyond counting its words.
- Only one analysis is saved, in this browser. Unsubmitted drafts and an answer still streaming are lost on refresh.
- No automatic reconnection or resuming of streams (not required).
- Free models can be slow or rate limited. Those failures are shown as retryable.
- No server tests.

## Future work

- Several saved analyses, with routing (for example `/analysis/[id]`) to reopen one and continue. The analysis id would stay a client and navigation concept, and the API would still receive the full context on each request.
- Use a real LLM in `/api/analyze` to propose priorities from the briefing and reference notes, instead of the fixed mocked ones.
- Evaluate RxJS for consuming the event streams, for example to compose cancellation, retries and timeouts.
- Simpler focus handling, CSS-based scroll following for the streaming answer, and faster tests using fake timers for the progress wrap-up.
