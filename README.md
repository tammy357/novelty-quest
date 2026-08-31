# Novelty Quest

Novelty Quest is an AI-assisted research workbench that helps you:
- submit a scientific hypothesis
- retrieve supporting literature evidence
- score novelty
- generate an experimental protocol, budget, and timeline

## Run Locally

### 1) Clone the repo

```bash
git clone <your-repo-url>
cd novelty-quest
```

### 2) Install dependencies

```bash
npm install
```

### 3) Add environment variables

Create a `.env` file in the project root:

```env
TAVILY_API_KEY=your_tavily_key
GROQ_API_KEY=your_groq_key
GROQ_MODEL=openai/gpt-oss-20b
GOOGLE_GENERATIVE_AI_API_KEY=your_google_ai_key
GEMINI_MODEL=gemini-2.5-flash
```

You can also copy from the template:

```bash
cp .env.example .env
```

### 4) Start development server

```bash
npm run dev
```

Open the local URL printed in terminal (usually `http://localhost:8080`).

### 5) Production build (optional)

```bash
npm run build
npm run preview
```

## Deploy

### Vercel

1. Import the GitHub repo in Vercel.
2. Add env vars in Project Settings:
   - `TAVILY_API_KEY`
   - `GROQ_API_KEY`
   - `GROQ_MODEL`
   - `GOOGLE_GENERATIVE_AI_API_KEY`
   - `GEMINI_MODEL`
3. Deploy.

### Netlify

Keys are **not** copied from your laptop `.env` and are **not** set automatically on deploy. Netlify only receives GitHub source (which never contains secrets). Add them once in the Netlify UI; they are then injected as `process.env.*` into `netlify/functions/research.ts`.

1. Open [Netlify](https://app.netlify.com) → your site (`novelty-quest`) → **Project configuration** → **Environment variables**.
2. Add these for Production (and Preview if you want deploy-previews to work):

   | Variable | Secret? | Example |
   | --- | --- | --- |
   | `TAVILY_API_KEY` | yes | `tvly-...` |
   | `GROQ_API_KEY` | yes | `gsk_...` |
   | `GROQ_MODEL` | no | `openai/gpt-oss-20b` |

   Gemini is optional; Groq is what the workbench uses first.
3. Trigger a **new deploy** after saving variables. Existing deploys do not pick up new env vars until they are rebuilt.
4. Confirm production deploys from `main`. Merging the GitHub PR into `main` is what updates https://novelty-quest.netlify.app/.

`netlify.toml` builds the Vite app and rewrites `POST /api/research` to the Netlify Function. Do not prefix these keys with `VITE_` — that would bake them into the public JS bundle.

## Security Notes

- Secrets must stay server-side (never commit real keys).
- `.env` is ignored by git.
- Do not use `VITE_*` for secret keys.

## Scripts

- `npm run dev` - start local dev server
- `npm run build` - production build
- `npm run preview` - preview production build
- `npm run lint` - lint project
- `npm run test` - run tests
