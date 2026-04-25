import { cn } from "@/lib/utils";

type Task = {
  id: string;
  name: string;
  lane: string;
  start: number; // week 0-12
  end: number;
  status: "done" | "active" | "planned" | "risk";
  dep?: string;
};

const tasks: Task[] = [
  { id: "T1", name: "Substrate prep & QC", lane: "Lab α-7", start: 0, end: 1.5, status: "done" },
  { id: "T2", name: "Defect engineering", lane: "Lab α-7", start: 1.5, end: 3, status: "done" },
  { id: "T3", name: "Zn co-deposition", lane: "Lab α-7", start: 3, end: 4.5, status: "active" },
  { id: "T4", name: "DRIFTS campaign", lane: "Beamline", start: 4.5, end: 7, status: "planned" },
  { id: "T5", name: "GC-MS quantification", lane: "Analytical", start: 6, end: 8.5, status: "planned" },
  { id: "T6", name: "DFT activation barriers", lane: "Compute", start: 2, end: 7, status: "active" },
  { id: "T7", name: "Adversarial review", lane: "Review", start: 7, end: 8, status: "risk" },
  { id: "T8", name: "Manuscript draft", lane: "Writing", start: 8, end: 11, status: "planned" },
  { id: "T9", name: "Pre-print release", lane: "Writing", start: 11, end: 11.5, status: "planned" },
];

const weeks = 12;
const today = 3.6;

const colors = {
  done: "bg-signal-green/30 border-signal-green/60 text-ink",
  active: "bg-primary/15 border-primary text-ink",
  planned: "bg-secondary border-border text-ink-soft",
  risk: "bg-signal-red/15 border-signal-red/60 text-ink",
};

export const GanttChart = () => {
  return (
    <section className="paper-card">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 05</span>
            <h3 className="font-display text-xl text-ink">Project Timeline · Gantt</h3>
          </div>
          <div className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            <Legend color="bg-signal-green/60" label="Done" />
            <Legend color="bg-primary" label="Active" />
            <Legend color="bg-border" label="Planned" />
            <Legend color="bg-signal-red/60" label="Risk" />
          </div>
        </header>

        <div className="relative">
          {/* Header row — weeks */}
          <div className="grid" style={{ gridTemplateColumns: "180px 1fr" }}>
            <div className="lab-label pb-2 border-b border-border">Workstream</div>
            <div className="relative pb-2 border-b border-border">
              <div className="grid grid-cols-12">
                {Array.from({ length: weeks }).map((_, i) => (
                  <div
                    key={i}
                    className={cn(
                      "lab-label text-center border-l border-border/60",
                      i === 0 && "border-l-0",
                    )}
                  >
                    W{String(i + 1).padStart(2, "0")}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Rows */}
          <div className="relative">
            {/* Today line */}
            <div
              className="absolute top-0 bottom-0 z-10 pointer-events-none"
              style={{ left: `calc(180px + ${(today / weeks) * 100}% * (100% - 180px) / 100%)` }}
            >
              {/* simpler: use percentage trick via wrapper */}
            </div>

            {tasks.map((t) => (
              <div
                key={t.id}
                className="grid items-center border-b border-border/40 hover:bg-secondary/40 transition-colors"
                style={{ gridTemplateColumns: "180px 1fr" }}
              >
                <div className="py-2.5 pr-3">
                  <div className="text-sm text-ink leading-tight">{t.name}</div>
                  <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
                    {t.id} · {t.lane}
                  </div>
                </div>
                <div className="relative h-10">
                  {/* week guides */}
                  <div className="absolute inset-0 grid grid-cols-12">
                    {Array.from({ length: weeks }).map((_, i) => (
                      <div key={i} className={cn("border-l border-border/40", i === 0 && "border-l-0")} />
                    ))}
                  </div>
                  {/* bar */}
                  <div
                    className={cn(
                      "absolute top-1/2 -translate-y-1/2 h-6 rounded-sm border-l-2 flex items-center px-2 overflow-hidden",
                      colors[t.status],
                    )}
                    style={{
                      left: `${(t.start / weeks) * 100}%`,
                      width: `${((t.end - t.start) / weeks) * 100}%`,
                    }}
                  >
                    <span className="font-mono text-[10px] uppercase tracking-wider truncate">
                      {t.id}
                    </span>
                    {t.status === "active" && (
                      <span className="absolute inset-y-0 right-0 w-8 bg-gradient-to-r from-transparent to-primary/30" />
                    )}
                  </div>
                </div>
              </div>
            ))}

            {/* Today marker */}
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-20 flex flex-col items-center"
              style={{ left: `calc(180px + ${(today / weeks) * (100 - (180 / 800) * 100)}%)` }}
            >
              <span className="font-mono text-[9px] uppercase tracking-wider text-signal-red bg-paper px-1 -mt-1">today</span>
              <div className="w-px flex-1 bg-signal-red/60" style={{ background: "repeating-linear-gradient(0deg, hsl(var(--signal-red)) 0 4px, transparent 4px 8px)" }} />
            </div>
          </div>
        </div>

        {/* Footer summary */}
        <div className="grid grid-cols-4 gap-4 mt-5 pt-4 border-t border-dashed border-border">
          <Summary label="Elapsed" value="W03 · 4d" />
          <Summary label="Critical path" value="T3 → T4 → T5" />
          <Summary label="Slack" value="6 days" />
          <Summary label="Forecast finish" value="W11 · on time" tone="green" />
        </div>
      </div>
    </section>
  );
};

const Legend = ({ color, label }: { color: string; label: string }) => (
  <span className="flex items-center gap-1.5">
    <span className={cn("inline-block h-2 w-3 rounded-sm", color)} />
    {label}
  </span>
);

const Summary = ({ label, value, tone }: { label: string; value: string; tone?: "green" }) => (
  <div>
    <div className="lab-label">{label}</div>
    <div className={cn("font-display text-base mt-0.5", tone === "green" ? "text-signal-green" : "text-ink")}>
      {value}
    </div>
  </div>
);
