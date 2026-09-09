import { AlertTriangle, BookOpen, Network, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getNoveltyVerdict } from "@/lib/novelty";
import { ProvenanceKey, ProvenanceMark } from "@/components/dashboard/ProvenanceMark";
import { estimated } from "@/lib/provenance";

export type EvidencePaper = {
  title: string;
  url: string;
};

const config = {
  red: {
    label: "Prior Art Found",
    desc: "Strong overlap detected with existing work.",
    color: "signal-red",
    grad: "var(--gradient-signal-r)",
    dotClass: "bg-signal-red",
    textClass: "text-signal-red",
    warningClass: "bg-signal-red/10 border-signal-red/30",
  },
  amber: {
    label: "Similar Work",
    desc: "Related studies exist; novelty may require tighter differentiation.",
    color: "signal-amber",
    grad: "var(--gradient-signal-a)",
    dotClass: "bg-signal-amber",
    textClass: "text-signal-amber",
    warningClass: "bg-signal-amber/10 border-signal-amber/30",
  },
  green: {
    label: "High Innovation Potential",
    desc: "Low overlap detected across indexed literature.",
    color: "signal-green",
    grad: "var(--gradient-signal-g)",
    dotClass: "bg-signal-green",
    textClass: "text-signal-green",
    warningClass: "bg-signal-green/10 border-signal-green/30",
  },
};

type NoveltySignalProps = {
  score: number;
  papers: EvidencePaper[];
  hypothesis?: string;
  rationale?: string;
};

export const NoveltySignal = ({ score, papers, hypothesis, rationale }: NoveltySignalProps) => {
  const clampedScore = Math.max(0, Math.min(100, score));
  const verdict = getNoveltyVerdict(clampedScore);
  const c = config[verdict.status];
  const overlap = (1 - clampedScore / 100).toFixed(2);
  const isIdle = !hypothesis;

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
        {!isIdle && <ProvenanceKey className="mb-4" />}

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
                  strokeDasharray={`${(clampedScore / 100) * 515} 515`}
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
                <span className="font-display text-4xl leading-none">{Math.round(clampedScore)}</span>
                <span className="font-mono text-[9px] uppercase tracking-[0.18em] mt-1 opacity-90">/ 100</span>
              </div>
            </div>
          </div>

          {/* Status panel */}
          <div className="col-span-12 md:col-span-7 flex flex-col">
            <div className="flex items-center gap-3 mb-2">
              <span className={cn("h-3 w-3 rounded-full", isIdle ? "bg-muted-foreground" : c.dotClass)} />
              <span
                className={cn(
                  "font-mono text-xs uppercase tracking-[0.22em]",
                  isIdle ? "text-muted-foreground" : c.textClass,
                )}
              >
                {isIdle ? "IDLE — Awaiting Inquiry" : `${verdict.status.toUpperCase()} — ${c.label}`}
              </span>
            </div>
            <p className="font-display text-2xl leading-tight text-ink mb-4">
              {hypothesis ? `“${hypothesis}”` : "Pose a hypothesis to score its novelty."}
            </p>
            <p className="text-sm text-ink-soft mb-5">
              {isIdle ? "No inquiry has been run yet." : rationale || c.desc}
            </p>

            <div className="grid grid-cols-3 gap-3 mt-auto pt-4 border-t border-dashed border-border">
              <Stat
                icon={BookOpen}
                label="Priors"
                value={
                  <ProvenanceMark provenance={{ kind: "sourced" }} showAssumption={false}>
                    {String(papers.length)}
                  </ProvenanceMark>
                }
                sub="indexed"
              />
              <Stat
                icon={Network}
                label="Overlap"
                value={
                  <ProvenanceMark provenance={estimated()} showAssumption={false}>
                    {overlap}
                  </ProvenanceMark>
                }
                sub="prior art"
              />
              <Stat
                icon={TrendingUp}
                label="Novelty"
                value={
                  <ProvenanceMark provenance={estimated()} showAssumption={false}>
                    {`${Math.round(clampedScore)}`}
                  </ProvenanceMark>
                }
                sub="/ 100"
              />
            </div>

            {!isIdle && (
              <div className={cn("mt-4 flex items-start gap-2 px-3 py-2 rounded-sm border", c.warningClass)}>
                <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0 mt-0.5", c.textClass)} />
                <p className="text-xs text-ink-soft">{verdict.recommendation}</p>
              </div>
            )}

            <div className="mt-4">
              <div className="lab-label mb-2">Evidence</div>
              {papers.length === 0 ? (
                <p className="text-xs text-ink-soft">No Tavily evidence returned yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {papers.map((paper) => (
                    <li key={`${paper.title}-${paper.url}`} className="text-ink-soft">
                      <a
                        href={paper.url}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-dotted underline-offset-2 hover:text-ink"
                      >
                        {paper.title}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

const Stat = ({
  icon: Icon,
  label,
  value,
  sub,
}: {
  icon: typeof BookOpen;
  label: string;
  value: ReactNode;
  sub: string;
}) => (
  <div>
    <div className="flex items-center gap-1.5 mb-1">
      <Icon className="h-3 w-3 text-muted-foreground" />
      <span className="lab-label">{label}</span>
    </div>
    <div className="font-display text-xl text-ink leading-none">{value}</div>
    <div className="font-mono text-[10px] text-muted-foreground mt-0.5">{sub}</div>
  </div>
);
