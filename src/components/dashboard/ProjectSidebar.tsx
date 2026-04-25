import { Atom, FlaskConical, Plus, Search, Settings2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

type Project = {
  id: string;
  title: string;
  domain: string;
  signal: "red" | "amber" | "green";
  updated: string;
  active?: boolean;
};

const projects: Project[] = [
  { id: "RX-2207", title: "Catalytic CO₂ → methanol via Cu-Zn defects", domain: "Materials", signal: "green", updated: "2m", active: true },
  { id: "BX-1184", title: "mRNA folding kinetics under crowding", domain: "Biophysics", signal: "amber", updated: "1h" },
  { id: "AX-0921", title: "Sparse autoencoders for protein latent space", domain: "ML / Bio", signal: "green", updated: "3h" },
  { id: "PX-0412", title: "Topological qubit braiding error budget", domain: "Quantum", signal: "red", updated: "yesterday" },
  { id: "CX-0301", title: "Room-temp superconductor literature audit", domain: "Cond. matter", signal: "amber", updated: "2d" },
  { id: "GX-0188", title: "CRISPR off-target via graph neural nets", domain: "Genomics", signal: "green", updated: "5d" },
];

const signalColor = {
  red: "bg-signal-red",
  amber: "bg-signal-amber",
  green: "bg-signal-green",
};

export const ProjectSidebar = () => {
  return (
    <aside className="hidden lg:flex w-72 shrink-0 flex-col bg-sidebar text-sidebar-foreground border-r border-sidebar-border">
      {/* Brand */}
      <div className="px-5 pt-6 pb-5 border-b border-sidebar-border">
        <div className="flex items-center gap-2.5">
          <div className="relative h-8 w-8 rounded-sm bg-sidebar-primary/10 border border-sidebar-primary/30 flex items-center justify-center">
            <Atom className="h-4 w-4 text-sidebar-primary" strokeWidth={1.5} />
            <div className="absolute inset-0 rounded-sm border border-sidebar-primary/40 animate-pulse-signal pointer-events-none" />
          </div>
          <div className="leading-tight">
            <div className="font-display text-lg text-sidebar-accent-foreground">The AI Scientist</div>
            <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-sidebar-foreground/60">v0.4 · workbench</div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="px-5 py-4 border-b border-sidebar-border">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-sidebar-foreground/50" />
          <input
            placeholder="Filter projects…"
            className="w-full bg-sidebar-accent/50 border border-sidebar-border rounded-sm pl-8 pr-3 py-1.5 text-xs text-sidebar-accent-foreground placeholder:text-sidebar-foreground/40 focus:outline-none focus:border-sidebar-primary/50"
          />
        </div>
      </div>

      {/* New */}
      <div className="px-5 py-3">
        <button className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-sm border border-dashed border-sidebar-border hover:border-sidebar-primary/50 hover:bg-sidebar-accent/40 group transition-colors">
          <span className="flex items-center gap-2 text-sm text-sidebar-accent-foreground">
            <Plus className="h-3.5 w-3.5" />
            New investigation
          </span>
          <span className="font-mono text-[10px] text-sidebar-foreground/50 group-hover:text-sidebar-primary">⌘N</span>
        </button>
      </div>

      {/* Recent */}
      <div className="px-5 pb-2">
        <div className="flex items-center justify-between mb-2">
          <span className="lab-label !text-sidebar-foreground/50">Recent · 06</span>
          <Sparkles className="h-3 w-3 text-sidebar-foreground/40" />
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        <ul className="space-y-0.5">
          {projects.map((p) => (
            <li key={p.id}>
              <button
                className={cn(
                  "w-full text-left px-2.5 py-2.5 rounded-sm group transition-colors border border-transparent",
                  p.active
                    ? "bg-sidebar-accent border-sidebar-primary/30"
                    : "hover:bg-sidebar-accent/50",
                )}
              >
                <div className="flex items-start gap-2.5">
                  <span className={cn("mt-1.5 h-1.5 w-1.5 rounded-full shrink-0", signalColor[p.signal])} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[10px] text-sidebar-foreground/50">{p.id}</span>
                      <span className="font-mono text-[10px] text-sidebar-foreground/40">{p.updated}</span>
                    </div>
                    <div
                      className={cn(
                        "text-[13px] leading-snug mt-0.5 line-clamp-2",
                        p.active ? "text-sidebar-accent-foreground" : "text-sidebar-foreground/85 group-hover:text-sidebar-accent-foreground",
                      )}
                    >
                      {p.title}
                    </div>
                    <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-sidebar-foreground/45">
                      {p.domain}
                    </div>
                  </div>
                </div>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Footer */}
      <div className="border-t border-sidebar-border px-5 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-7 w-7 rounded-full bg-sidebar-primary/20 border border-sidebar-primary/40 flex items-center justify-center">
            <FlaskConical className="h-3.5 w-3.5 text-sidebar-primary" />
          </div>
          <div className="leading-tight">
            <div className="text-xs text-sidebar-accent-foreground">Dr. M. Okafor</div>
            <div className="font-mono text-[10px] text-sidebar-foreground/50">Lab α-7 · 14 credits</div>
          </div>
        </div>
        <button className="p-1.5 rounded-sm hover:bg-sidebar-accent/60">
          <Settings2 className="h-3.5 w-3.5 text-sidebar-foreground/60" />
        </button>
      </div>
    </aside>
  );
};
