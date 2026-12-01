# AI-Cloude-Models-test

**AI Model Playground & Benchmark Tool** — a lightweight, open-source workspace for comparing up to three language models side by side, running a repeatable benchmark, exploring professional prompts, and estimating usage costs.

> Built with plain HTML, CSS, and JavaScript. No framework, build step, package manager, or backend required.

![Vanilla JS](https://img.shields.io/badge/Vanilla-JavaScript-f7df1e?logo=javascript&logoColor=111)
![GitHub Pages](https://img.shields.io/badge/Deploy-GitHub%20Pages-222?logo=github)
![License](https://img.shields.io/badge/License-MIT-green)

## Why this project?

Most model comparison demos stop at sending one prompt to two chat windows. AI-Cloude-Models-test is designed as a small model-evaluation workspace:

- Compare **three model slots** using the same prompt.
- Run a repeatable **10-task benchmark** across all configured models.
- Explore the **Prompt DNA Lab**, a controlled prompt-mutation experiment that measures how responses shift under wording, constraint, format, and audience pressure.
- Inspect latency, token usage, estimated cost, and task-level outputs.
- Explore **20 curated prompts** for coding, marketing, and debugging.
- Estimate per-request and monthly cost using editable provider rates.
- Export benchmark evidence as CSV.
- Use a polished dark-first interface with a light theme option.

## Features

### 1. Three-model comparison
Send one prompt to up to three configured models in parallel. Each response card shows:
- Response text
- Measured request latency
- Input, output, and total tokens
- Estimated request cost

### 2. Ten-task benchmark
Every connected model receives the same ten benchmark prompts. The run produces:
- A ranked summary table
- Average latency and token usage
- Total estimated cost
- A task-by-task evidence table
- CSV export

**Scoring methodology (transparent heuristic):**

| Dimension | Weight |
|---|---:|
| Quality proxy | 40% |
| Speed | 30% |
| Cost efficiency | 20% |
| Token efficiency | 10% |

The quality proxy checks response signals such as useful length, structure, examples, technical terms, and code presence for coding tasks. It is **not** a factuality judge or expert evaluation. Scores are intended for quick screening, not as a universal model leaderboard. Inspect the actual outputs and validate important tasks independently.

Speed, cost, and token subscores use simple normalized heuristics. The benchmark is most useful when comparing models on the same device, network, prompts, and pricing assumptions.

### 3. Prompt DNA Lab — behavioral fingerprint

The Prompt DNA Lab is the project's signature experiment. Start with one base prompt and selectively apply four controlled mutations:
- Ambiguity pressure — tests how wording changes affect interpretation.
- Constraint pressure — adds explicit structural and reasoning requirements.
- Format shift — requests a different response structure.
- Audience shift — changes the assumed reader expertise.

Each connected model receives the baseline and every selected variant. The UI reports a response stability index, average response-length drift, latency, successful variant count, and a constraint-signal checklist. It also shows the exact mutation trace so the experiment is reproducible.

The stability index combines lexical overlap (70%) and response-length consistency (30%) against the baseline. It is a diagnostic signal, not a score of correctness: some output change is expected when instructions change. Constraint signals are lightweight checks, not proof that the model fulfilled the request. Review the responses before making a model decision.

### 4. Prompt library
Twenty ready-to-adapt prompts across:
- Coding
- Marketing
- Debugging

Search, filter, and copy prompts. Edit bracketed context such as `[PRODUCT]`, `[AUDIENCE]`, or `[PASTE CODE]` before use.

### 5. Cost calculator
Enter input tokens, output tokens, and monthly request volume. The calculator estimates:
- Cost per request
- Cost per 1,000 requests
- Monthly cost

Rates are editable per model in Model settings and are expressed in USD per one million tokens. Always verify current provider pricing.

### 6. Provider support
The application includes request adapters for:
- OpenAI Chat Completions-compatible endpoints
- Anthropic Messages API
- Google Gemini `generateContent` API

You can edit the endpoint and model ID in Model settings. OpenAI-compatible endpoints may also work with compatible third-party services if their CORS and request format match.

## Project structure

```text
AI-Cloude-Models-test/
├── index.html       # App layout and view containers
├── style.css        # Responsive SaaS interface and themes
├── app.js           # State, provider adapters, benchmark, scoring, calculator
├── prompts.json     # Curated prompt library (20 prompts)
└── README.md        # Documentation
```

## Run locally

Because the app loads `prompts.json` using `fetch`, open it through a local HTTP server rather than directly as a `file://` URL.

### Option A — Python

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

### Option B — VS Code

Install the **Live Server** extension, right-click `index.html`, and choose **Open with Live Server**.

No `npm install` or build command is required.

## Deploy to GitHub Pages

1. Create a repository named `AI-Cloude-Models-test`.
2. Add the five project files to the repository root.
3. Push the `main` branch.
4. Open **Settings → Pages** in the repository.
5. Under **Build and deployment**, select **Deploy from a branch**.
6. Choose `main` and `/ (root)`, then save.
7. Wait for GitHub Pages to publish the site.

The app is static and can be hosted on GitHub Pages without a server.

## Configure models

1. Open **Model settings**.
2. Select a provider for each slot.
3. Enter a display name, exact provider model ID, endpoint, and API key.
4. Enter input/output prices in USD per 1M tokens.
5. Click **Apply configuration**.
6. Return to Overview or Benchmark lab.

The default model IDs and price examples are editable starting values. Provider model availability and pricing change; confirm both with the provider before running a paid workload.

### Provider notes

- **OpenAI-compatible:** Uses `POST /chat/completions` with a Bearer token.
- **Anthropic:** Uses the Messages API and browser-access header.
- **Gemini:** Uses the `generateContent` REST endpoint with the key in the query string.

Some providers reject browser-origin requests. If a request fails with a CORS/network error, that provider does not currently permit this direct browser call from your origin. This static app deliberately does not hide that limitation with a fake success state.

## Security and privacy

This project uses a **bring-your-own-key** browser workflow:

- API keys are held in in-memory JavaScript state only.
- Keys are not written to localStorage, sessionStorage, cookies, or source files.
- Requests are sent directly from the browser to the selected provider.
- The app has no analytics, telemetry, account system, or project backend.

Important:
- A browser-only app cannot keep a provider API key secret from the person using that browser.
- Do not commit API keys or share a configured browser session.
- Use personal, restricted, low-limit keys and monitor provider usage.
- Direct API calls expose request metadata to the provider and may be blocked by CORS.
- For a multi-user or production deployment, add a secure backend proxy with authentication, quotas, rate limiting, secret management, and abuse protection. Never put a shared server key in client-side JavaScript.

## Accuracy and benchmark limitations

- Latency includes browser-to-provider network time and provider processing time.
- Token usage uses provider-reported usage where available; otherwise the app estimates tokens from text length (roughly four characters per token). Estimated values are marked with `*` in comparison results.
- Costs are estimates based on the rates entered by the user.
- The quality proxy is a transparent text heuristic, not a model-as-judge evaluation.
- Benchmark prompts are general-purpose and do not replace a domain-specific evaluation set.
- Provider throttling, regional routing, network congestion, model updates, and nondeterminism can affect results.

For more rigorous evaluation, repeat runs, use a domain-specific golden dataset, score outputs blind, and compare against human-reviewed criteria.

## Accessibility and UX

- Responsive layout for desktop and mobile.
- Semantic navigation and form labels.
- Keyboard-operable buttons and inputs.
- Dark-first theme with a light theme toggle.
- Clear loading, empty, and error states.

## License

Released under the **MIT License**. You may use, modify, distribute, and build on this project. Add a `LICENSE` file with the standard MIT text before publishing if you want the license to be explicit in GitHub's repository metadata.

## Roadmap

- [ ] Add a backend proxy option for production-safe key handling.
- [ ] Add custom benchmark suites and user-defined test cases.
- [ ] Add saved Prompt DNA experiment history and side-by-side mutation response review.
- [ ] Add repeat runs, median latency, and variance reporting.
- [ ] Add human scoring rubrics and blind response review.
- [ ] Add optional model-as-judge evaluation with a separately configured evaluator.
- [ ] Add JSON export and shareable benchmark reports.
- [ ] Add streaming response support.
- [ ] Add image and multimodal test cases.
- [ ] Add provider presets and model catalog refresh.
- [ ] Add local model support through compatible local endpoints.

## Contributing

Issues and pull requests are welcome. Keep provider adapters isolated, document scoring changes, and avoid adding analytics or transmitting credentials outside the selected provider.

---

**AI-Cloude-Models-test** — compare with evidence, not hype.
