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
GROQ_MODEL=groq-1.1-mini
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

1. Import the GitHub repo in Netlify.
2. Add the same env vars:
   - `TAVILY_API_KEY`
   - `GOOGLE_GENERATIVE_AI_API_KEY`
   - `GEMINI_MODEL`
3. Deploy.

`netlify.toml` already rewrites `/api/*` to Netlify Functions.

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
