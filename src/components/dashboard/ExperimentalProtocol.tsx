import { ChevronRight, CircleDot, Clock, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";
import { protocolDuration } from "@/lib/report";
import { estimated, PROTOCOL_DURATION_DEFAULT } from "@/lib/provenance";
import { ProvenanceMark } from "@/components/dashboard/ProvenanceMark";
import type { GovernanceNotice, ProtocolStep } from "@/types/research";

interface ExperimentalProtocolProps {
  steps?: ProtocolStep[];
  governance?: GovernanceNotice | null;
  isLoading?: boolean;
  onExport?: () => void;
}

type Step = ProtocolStep & {
  n: string;
  status: "done" | "active" | "pending";
};

export const ExperimentalProtocol = ({
  steps = [],
  governance = null,
  isLoading,
  onExport,
}: ExperimentalProtocolProps) => {
  const displaySteps: Step[] = steps.map((s, i) => ({
    ...s,
    n: (i + 1).toString().padStart(2, "0"),
    status: i === 0 ? "active" : "pending",
  }));

  if (isLoading) {
    return (
      <section className="paper-card h-full flex items-center justify-center py-24">
        <div className="text-center space-y-4">
          <div className="relative mx-auto h-10 w-10">
            <CircleDot className="h-10 w-10 text-primary animate-pulse-signal" />
            <span className="absolute -inset-2 rounded-sm border border-primary/20 animate-ping" />
          </div>
          <p className="font-mono text-[10px] text-primary uppercase tracking-[0.3em] animate-pulse">
            Synthesizing Protocol...
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="paper-card h-full">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 03</span>
            <h3 className="font-display text-xl text-ink">Experimental Protocol</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-muted-foreground">
              {displaySteps.length} steps · {protocolDuration(displaySteps)}
            </span>
            <button
              type="button"
              onClick={onExport}
              className="px-2.5 py-1 rounded-sm bg-ink text-paper font-mono text-[10px] uppercase tracking-wider hover:bg-primary"
            >
              Export · PDF
            </button>
          </div>
        </header>

        {displaySteps.length > 0 && (
          <p className="mb-4 font-mono text-[10px] text-muted-foreground">{PROTOCOL_DURATION_DEFAULT}</p>
        )}

        {governance && (
          <div className="mb-5 rounded-sm border border-ink/30 bg-secondary/30 px-4 py-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Step 0 · unnumbered
            </div>
            <h4 className="mt-1 font-display text-lg text-ink leading-snug">{governance.title}</h4>
            <p className="mt-1 text-sm text-ink-soft leading-relaxed">{governance.detail}</p>
            <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-ink-soft">
              {governance.approvals.join(" · ")}
            </p>
          </div>
        )}

        {displaySteps.length > 0 ? (
          <ol className="relative">
            <span className="absolute left-[19px] top-3 bottom-3 w-px bg-border" />

            {displaySteps.map((s, i) => (
              <li key={s.n} className={cn("relative pl-12 pr-2", i !== displaySteps.length - 1 && "pb-5")}>
                <div className="absolute left-0 top-0">
                  <div
                    className={cn(
                      "relative h-10 w-10 rounded-sm border flex items-center justify-center bg-card transition-colors duration-500",
                      s.status === "active" ? "border-primary text-primary" : "border-border text-muted-foreground",
                    )}
                  >
                    {s.status === "active" ? (
                      <>
                        <CircleDot className="h-4 w-4 animate-pulse-signal" />
                        <span className="absolute -inset-px rounded-sm border border-primary/40 animate-pulse-signal" />
                      </>
                    ) : (
                      <span className="font-mono text-[11px]">{s.n}</span>
                    )}
                  </div>
                </div>

                <div className="group">
                  <div className="flex items-baseline justify-between gap-3 mb-0.5">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[10px] text-muted-foreground uppercase tracking-widest">
                        STEP {s.n}
                      </span>
                      {s.status === "active" && (
                        <span className="font-mono text-[10px] text-primary uppercase animate-pulse">
                          ▸ in progress
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground tabular-nums">
                      <Clock className="h-3 w-3" />
                      <ProvenanceMark provenance={s.durationProvenance ?? estimated()}>
                        {s.duration}
                      </ProvenanceMark>
                    </div>
                  </div>

                  <h4 className="font-display text-lg text-ink leading-snug">{s.title}</h4>
                  <p className="text-sm text-ink-soft mt-1 leading-relaxed">{s.detail}</p>

                  {(s.quantities ?? []).length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-xs text-ink-soft">
                      {(s.quantities ?? []).map((quantity) => (
                        <li key={`${quantity.label}-${quantity.value}`}>
                          <ProvenanceMark provenance={quantity.provenance}>
                            {quantity.label} {quantity.value}
                          </ProvenanceMark>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-secondary border border-border font-mono text-[10px] uppercase tracking-wider text-ink-soft">
                      <FlaskConical className="h-2.5 w-2.5" />
                      {s.technique}
                      {s.confidence ? ` · ${s.confidence}` : ""}
                    </span>

                    <button className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-primary">
                      Details <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                  {s.confidence === "low" && s.confidenceReason && (
                    <p className="mt-1 font-mono text-[10px] text-muted-foreground">
                      {s.confidence} — {s.confidenceReason}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="py-20 text-center border border-dashed border-border rounded-sm bg-secondary/5">
            <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em]">
              Waiting for Hypothesis Processing...
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
