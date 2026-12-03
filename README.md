# ScopeCheck

**[Try ScopeCheck live](https://scopecheckapp.netlify.app/)**

Turn pasted requirements into a checklist, lock the original scope, and see what was delivered, missed, or added later.

## Run locally

With Node.js 24 and npm, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Run tests

```sh
npm test
```

## Optional Gemini drafting

**Generate checklist** runs locally. When enabled, **Generate with AI** lets users edit the text they will send to Google and review suggestions before applying them. Use the free integration only for non-sensitive, non-confidential notes.

For local use, add these settings to `.env.local`, replace the placeholder privately, and restart the dev server. Bind it to localhost when testing with a key.

```dotenv
AI_DRAFT_ENABLED=true
GEMINI_API_KEY=replace-with-your-private-key
GEMINI_MODEL=gemini-3.1-flash-lite
```

```sh
npm run dev -- --hostname 127.0.0.1
```

AI is off by default in production. For Netlify configuration, abuse controls, and model and quota details, see [Gemini deployment and quotas](docs/gemini.md).

## Architecture

See the [architecture diagram](docs/architecture.svg) for how the UI, project logic, and browser storage fit together.

See the [changelog](CHANGELOG.md) for recent updates.
