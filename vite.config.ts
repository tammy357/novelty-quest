import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { buildResearchBundle } from "./server/research-core";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    server: {
      host: "::",
      port: 8080,
      strictPort: false,
      hmr: {
        overlay: true,
      },
    },
    plugins: [
      react(),
      mode === "development" && componentTagger(),
      mode === "development" && {
        name: "local-research-api",
        configureServer(server) {
          server.middlewares.use("/api/research", async (req, res, next) => {
            if (req.method !== "POST") {
              next();
              return;
            }

            try {
              const body = await new Promise<string>((resolve, reject) => {
                let raw = "";
                req.on("data", (chunk) => {
                  raw += chunk;
                });
                req.on("end", () => resolve(raw));
                req.on("error", reject);
              });

              const payload = body ? JSON.parse(body) : {};
              const result = await buildResearchBundle(payload, {
                tavilyApiKey: env.TAVILY_API_KEY || env.VITE_TAVILY_API_KEY,
                groqApiKey: env.GROQ_API_KEY || env.VITE_GROQ_API_KEY,
                groqModel: env.GROQ_MODEL || env.VITE_GROQ_MODEL,
                googleGenerativeAiApiKey:
                  env.GOOGLE_GENERATIVE_AI_API_KEY || env.VITE_GOOGLE_GENERATIVE_AI_API_KEY,
                geminiModel: env.GEMINI_MODEL || env.VITE_GEMINI_MODEL,
              });

              res.statusCode = 200;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify(result));
            } catch (error) {
              const message = error instanceof Error ? error.message : "Unknown local API error";
              res.statusCode = 500;
              res.setHeader("Content-Type", "application/json");
              res.end(JSON.stringify({ error: message }));
            }
          });
        },
      },
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
      dedupe: ["react", "react-dom", "react/jsx-runtime", "react/jsx-dev-runtime", "@tanstack/react-query", "@tanstack/query-core"],
    },
  };
});
