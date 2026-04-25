import { AlertTriangle, BookOpen, Network, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

type Status = "red" | "amber" | "green";

const status = "amber" as Status;

const config = {
  red: { label: "Saturated", desc: "Heavily explored space — 2,341 priors.", color: "signal-red", grad: "var(--gradient-signal-r)", score: 18 },
  amber: { label: "Adjacent", desc: "Partial coverage — open seams in defect chemistry.", color: "signal-amber", grad: "var(--gradient-signal-a)", score: 64 },
  green: { label: "Frontier", desc: "Sparse priors — high information yield.", color: "signal-green", grad: "var(--gradient-signal-g)", score: 91 },
};

export const NoveltySignal = () => {
  const c = config[status];

  return (
    <section className="paper-card relative overflow-hidden">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 02</span>
            <h3 className="font-display text-xl text-ink">Novelty Signal</h3>
          </div>
          <button className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground hover:text-primary">
            Methodology ↗
          </button>
        </header>

        <div className="grid grid-cols-12 gap-6">
          {/* Big signal */}
          <div className="col-span-12 md:col-span-5">
            <div className="relative aspect-square max-w-[200px]">
              {/* Concentric rings */}
              <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
                <circle cx="100" cy="100" r="92" fill="none" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="2 4" />
                <circle cx="100" cy="100" r="72" fill="none" stroke="hsl(var(--border))" strokeWidth="1" />
                <circle cx="100" cy="100" r="52" fill="none" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="2 4" />
                {/* progress arc */}
                <circle
                  cx="100" cy="100" r="82"
                  fill="none"
                  stroke={`hsl(var(--${c.color}))`}
                  strokeWidth="2"
                  strokeDasharray={`${(c.score / 100) * 515} 515`}
                  strokeLinecap="round"
                  transform="rotate(-90 100 100)"
                />
                {/* tick marks */}
                {Array.from({ length: 24 }).map((_, i) => (
                  <line
                    key={i}
                    x1="100" y1="8" x2="100" y2="14"
                    stroke="hsl(var(--ink) / 0.4)"
                    strokeWidth="1"
                    transform={`rotate(${i * 15} 100 100)`}
                  />
                ))}
              </svg>

              <div
                className="absolute inset-[28%] rounded-full flex flex-col items-center justify-center text-paper animate-pulse-signal"
                style={{ background: c.grad, boxShadow: `0 0 60px hsl(var(--${c.color}) / 0.4)` }}
              >
                <span className="font-display text-4xl leading-none">{c.score}</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] mt-1 opacity-90">/ 100</span>
              </div>
            </div>
          </div>

          {/* Status panel */}
          <div className="col-span-12 md:col-span-7 flex flex-col">
            <div className="flex items-center gap-3 mb-2">
              <span className={cn("h-3 w-3 rounded-full", `bg-${c.color}`)} />
              <span className={cn("font-mono text-xs uppercase tracking-[0.22em]", `text-${c.color}`)}>
                {status === "red" ? "RED" : status === "amber" ? "AMBER" : "GREEN"} — {c.label}
              </span>
            </div>
            <p className="font-display text-2xl leading-tight text-ink mb-4">
              “Defect-engineered Cu-Zn shows <em>under-explored</em> activation pathways below 0.5 eV.”
            </p>
            <p className="text-sm text-ink-soft mb-5">{c.desc}</p>

            <div className="grid grid-cols-3 gap-3 mt-auto pt-4 border-t border-dashed border-border">
              <Stat icon={BookOpen} label="Priors" value="412" sub="indexed" />
              <Stat icon={Network} label="Overlap" value="0.36" sub="cosine" />
              <Stat icon={TrendingUp} label="Yield" value="+2.1σ" sub="info gain" />
            </div>

            <div className="mt-4 flex items-start gap-2 px-3 py-2 rounded-sm bg-signal-amber/10 border border-signal-amber/30">
              <AlertTriangle className="h-3.5 w-3.5 text-signal-amber shrink-0 mt-0.5" />
              <p className="text-xs text-ink-soft">
                3 conflicting results detected (Nature ’22, JACS ’23). Recommend adversarial review before protocol.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const Stat = ({ icon: Icon, label, value, sub }: { icon: typeof BookOpen; label: string; value: string; sub: string }) => (
  <div>
    <div className="flex items-center gap-1.5 mb-1">
      <Icon className="h-3 w-3 text-muted-foreground" />
      <span className="lab-label">{label}</span>
    </div>
    <div className="font-display text-xl text-ink leading-none">{value}</div>
    <div className="font-mono text-[10px] text-muted-foreground mt-0.5">{sub}</div>
  </div>
);
