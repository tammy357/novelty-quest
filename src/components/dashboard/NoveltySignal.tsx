import { AlertTriangle, BookOpen, Network } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { getNoveltyVerdict, type NoveltyStatus } from "@/lib/novelty";
import { buildNoveltyRationale, registryByline, tagSummary } from "@/lib/novelty-verdict";
import { ProvenanceKey, ProvenanceMark } from "@/components/dashboard/ProvenanceMark";
import { sourceTierLabel } from "@/lib/source-tier";
import type { EvidencePaper, NoveltyLabel, Provenance } from "@/types/research";

const config: Record<NoveltyStatus, {
  color: string;
  grad: string;
  dotClass: string;
  textClass: string;
  warningClass: string;
}> = {
  neutral: {
    color: "ink",
    grad: "var(--gradient-neutral)",
    dotClass: "bg-ink",
    textClass: "text-ink",
    warningClass: "bg-ink/5 border-ink/20",
  },
  "low-confidence": {
    color: "signal-amber",
    grad: "var(--gradient-signal-a)",
    dotClass: "bg-signal-amber",
    textClass: "text-signal-amber",
    warningClass: "bg-signal-amber/10 border-signal-amber/30",
  },
};

type NoveltySignalProps = {
  label: NoveltyLabel;
  noveltyRule?: string;
  overlap: number;
  papers: EvidencePaper[];
  methodBackground?: EvidencePaper[];
  hypothesis?: string;
  rationale?: string;
  scoreProvenance?: Provenance;
};

export const NoveltySignal = ({
  label,
  noveltyRule,
  overlap,
  papers,
  methodBackground = [],
  hypothesis,
  rationale,
  scoreProvenance,
}: NoveltySignalProps) => {
  const verdict = getNoveltyVerdict(label);
  const c = config[verdict.status];
  const isIdle = !hypothesis;

  return (
    <section className="paper-card relative overflow-hidden">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 02</span>
            <h3 className="font-display text-xl text-ink">Novelty Signal</h3>
          </div>
        </header>
        {!isIdle && <ProvenanceKey className="mb-4" />}

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 md:col-span-5">
            <div className="relative aspect-square max-w-[200px]">
              <svg viewBox="0 0 200 200" className="absolute inset-0 w-full h-full">
                <circle cx="100" cy="100" r="92" fill="none" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="2 4" />
                <circle cx="100" cy="100" r="72" fill="none" stroke="hsl(var(--border))" strokeWidth="1" />
                <circle cx="100" cy="100" r="52" fill="none" stroke="hsl(var(--border))" strokeWidth="1" strokeDasharray="2 4" />
                <circle
                  cx="100" cy="100" r="82"
                  fill="none"
                  stroke={`hsl(var(--${c.color}))`}
                  strokeWidth="2"
                  strokeDasharray={`${overlap * 515} 515`}
                  strokeLinecap="round"
                  transform="rotate(-90 100 100)"
                />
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
                className="absolute inset-[22%] rounded-full flex flex-col items-center justify-center text-paper px-3 text-center"
                style={{ background: c.grad, boxShadow: `0 0 60px hsl(var(--${c.color}) / 0.4)` }}
              >
                <span className="font-display text-lg leading-tight">{verdict.label}</span>
              </div>
            </div>
          </div>

          <div className="col-span-12 md:col-span-7 flex flex-col">
            <div className="flex items-center gap-3 mb-2">
              <span className={cn("h-3 w-3 rounded-full", isIdle ? "bg-muted-foreground" : c.dotClass)} />
              <span
                className={cn(
                  "font-mono text-xs uppercase tracking-[0.22em]",
                  isIdle ? "text-muted-foreground" : c.textClass,
                )}
              >
                {isIdle ? "IDLE — Awaiting Inquiry" : verdict.label}
              </span>
            </div>
            {!isIdle && verdict.searchNote && (
              <p className={cn("mb-3 text-xs", c.textClass)}>{verdict.searchNote}</p>
            )}
            <p className="font-display text-2xl leading-tight text-ink mb-4">
              {hypothesis ? `“${hypothesis}”` : "Pose a hypothesis to score its novelty."}
            </p>
            <p className="text-sm text-ink-soft mb-5">
              {isIdle ? "No inquiry has been run yet." : rationale || buildNoveltyRationale(papers)}
            </p>

            <div className="grid grid-cols-2 gap-3 mt-auto pt-4 border-t border-dashed border-border">
              <Stat
                icon={BookOpen}
                label="Prior works indexed"
                value={
                  <ProvenanceMark provenance={{ kind: "sourced" }} showAssumption={false}>
                    {String(papers.length)}
                  </ProvenanceMark>
                }
                sub="peer-reviewed + preprint, deduplicated"
              />
              <Stat
                icon={Network}
                label="Overlap"
                value={
                  <ProvenanceMark provenance={scoreProvenance} showAssumption={false}>
                    {overlap.toFixed(2)}
                  </ProvenanceMark>
                }
                sub="only number shown"
              />
            </div>

            {!isIdle && noveltyRule && (
              <p className="mt-3 font-mono text-[11px] uppercase tracking-wider text-ink-soft">
                Rule fired · {noveltyRule}
              </p>
            )}

            {!isIdle && scoreProvenance?.assumption && (
              <p className="mt-3 text-[11px] italic text-ink-soft">{scoreProvenance.assumption}</p>
            )}

            {!isIdle && (
              <div className={cn("mt-4 flex items-start gap-2 px-3 py-2 rounded-sm border", c.warningClass)}>
                <AlertTriangle className={cn("h-3.5 w-3.5 shrink-0 mt-0.5", c.textClass)} />
                <p className="text-xs text-ink-soft">{verdict.recommendation}</p>
              </div>
            )}

            <div className="mt-4">
              <div className="lab-label mb-2">Evidence · sorted by source tier</div>
              {papers.length === 0 ? (
                <p className="text-xs text-ink-soft">No indexed evidence returned yet.</p>
              ) : (
                <EvidenceList papers={papers} />
              )}
            </div>

            {methodBackground.length > 0 && (
              <div className="mt-4">
                <div className="lab-label mb-1">Method background</div>
                <p className="mb-2 font-mono text-[10px] text-muted-foreground">
                  Not indexed literature · excluded from the count and the overlap score
                </p>
                <EvidenceList papers={methodBackground} />
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

const EvidenceList = ({ papers }: { papers: EvidencePaper[] }) => (
  <ul className="space-y-2 text-sm">
    {papers.map((paper) => {
      const byline = registryByline(paper);
      const tags = tagSummary(paper);
      return (
        <li key={`${paper.title}-${paper.url}`} className="text-ink-soft">
          <a
            href={paper.url}
            target="_blank"
            rel="noreferrer"
            className="underline decoration-dotted underline-offset-2 hover:text-ink"
          >
            {paper.title}
          </a>
          <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            {sourceTierLabel(paper.tier)}
          </span>
          {byline && (
            <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">{byline}</span>
          )}
          {tags && <span className="mt-0.5 block font-mono text-[10px] text-muted-foreground">{tags}</span>}
        </li>
      );
    })}
  </ul>
);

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
