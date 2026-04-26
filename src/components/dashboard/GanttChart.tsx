import { Calendar } from "lucide-react";

interface TimelineTask {
  week: number;
  task: string;
}

interface GanttChartProps {
  data?: TimelineTask[];
  isLoading?: boolean; // This clears the TS error
}

export const GanttChart = ({ data = [], isLoading }: GanttChartProps) => {
  if (isLoading) {
    return (
      <section className="paper-card flex items-center justify-center py-16 border border-dashed border-border">
        <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em] animate-pulse">
          Generating Execution Roadmap...
        </p>
      </section>
    );
  }

  return (
    <section className="paper-card">
      <div className="px-6 py-6">
        <header className="flex items-center gap-2 mb-8">
          <span className="lab-label">§ 05</span>
          <h3 className="font-display text-xl text-ink">Execution Roadmap</h3>
        </header>

        <div className="relative pt-8 pb-4">
          {/* Week Markers */}
          <div className="absolute top-0 left-0 right-0 flex justify-between px-2">
             {[1,2,3,4,5,6,7,8].map(w => (
               <span key={w} className="font-mono text-[9px] text-muted-foreground uppercase">Wk {w}</span>
             ))}
          </div>

          <div className="space-y-4">
            {data.length > 0 ? (
              data.map((item, idx) => (
                <div key={idx} className="relative group">
                  <div className="flex items-center gap-4">
                    <div className="w-24 font-mono text-[10px] text-ink-soft uppercase tabular-nums">
                      Week {item.week}
                    </div>
                    <div className="flex-1 h-8 rounded-sm bg-secondary border border-border flex items-center px-3 group-hover:border-primary/40 transition-colors">
                      <span className="font-display text-sm text-ink truncate">{item.task}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-10 text-center font-mono text-[10px] text-muted-foreground uppercase tracking-widest">
                Awaiting Operational Synthesis...
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};