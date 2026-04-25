import { Check, ChevronRight, CircleDot, Clock, FlaskConical } from "lucide-react";
import { cn } from "@/lib/utils";

type Step = {
  n: string;
  title: string;
  detail: string;
  duration: string;
  status: "done" | "active" | "pending";
  technique?: string;
};

const steps: Step[] = [
  { n: "01", title: "Substrate preparation", detail: "Anneal Cu(111) wafer at 873 K, 4 h. Confirm terrace width via STM.", duration: "5h", status: "done", technique: "STM / LEED" },
  { n: "02", title: "Defect introduction", detail: "Ar⁺ sputter @ 1 keV; target vacancy density 0.04 ML.", duration: "45m", status: "done", technique: "XPS" },
  { n: "03", title: "Zn co-deposition", detail: "PVD Zn @ 0.2 Å/s, sample at 423 K. Stop at θ_Zn = 0.18 ML.", duration: "1h 20m", status: "active", technique: "QCM + AES" },
  { n: "04", title: "CO₂ exposure & DRIFTS", detail: "Pulse 50 mbar CO₂/H₂ (1:3), record IR every 30 s for 6 h.", duration: "6h", status: "pending", technique: "DRIFTS" },
  { n: "05", title: "Methanol quantification", detail: "Online GC-MS sampling, baseline-correct against blank Cu reference.", duration: "ongoing", status: "pending", technique: "GC-MS" },
];

export const ExperimentalProtocol = () => {
  return (
    <section className="paper-card">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 03</span>
            <h3 className="font-display text-xl text-ink">Experimental Protocol</h3>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] text-muted-foreground">5 steps · 13.0h</span>
            <button className="px-2.5 py-1 rounded-sm bg-ink text-paper font-mono text-[10px] uppercase tracking-wider hover:bg-primary">
              Export · PDF
            </button>
          </div>
        </header>

        <ol className="relative">
          {/* Vertical rail */}
          <span className="absolute left-[19px] top-3 bottom-3 w-px bg-border" />

          {steps.map((s, i) => (
            <li key={s.n} className={cn("relative pl-12 pr-2", i !== steps.length - 1 && "pb-5")}>
              {/* Marker */}
              <div className="absolute left-0 top-0">
                <div
                  className={cn(
                    "relative h-10 w-10 rounded-sm border flex items-center justify-center bg-card",
                    s.status === "done" && "border-signal-green/50 text-signal-green",
                    s.status === "active" && "border-primary text-primary",
                    s.status === "pending" && "border-border text-muted-foreground",
                  )}
                >
                  {s.status === "done" ? (
                    <Check className="h-4 w-4" strokeWidth={2.5} />
                  ) : s.status === "active" ? (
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
                    <span className="font-mono text-[10px] text-muted-foreground">STEP {s.n}</span>
                    {s.status === "active" && (
                      <span className="font-mono text-[10px] text-primary uppercase tracking-wider">▸ in progress</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 font-mono text-[10px] text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {s.duration}
                  </div>
                </div>
                <h4 className="font-display text-lg text-ink leading-snug">{s.title}</h4>
                <p className="text-sm text-ink-soft mt-1">{s.detail}</p>
                <div className="mt-2 flex items-center justify-between">
                  {s.technique && (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-secondary border border-border font-mono text-[10px] uppercase tracking-wider text-ink-soft">
                      <FlaskConical className="h-2.5 w-2.5" />
                      {s.technique}
                    </span>
                  )}
                  <button className="opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-primary">
                    Inspect <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
};
