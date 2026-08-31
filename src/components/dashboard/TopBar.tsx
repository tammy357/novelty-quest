import { Bell, GitBranch } from "lucide-react";
import { ShareMenu } from "@/components/dashboard/ShareMenu";
import type { ResearchReport } from "@/lib/report";

interface TopBarProps {
  report: ResearchReport;
  onPrint: () => void;
}

export const TopBar = ({ report, onPrint }: TopBarProps) => {
  return (
    <header className="border-b border-border bg-paper/80 backdrop-blur-sm sticky top-0 z-30">
      <div className="flex items-center justify-between px-8 py-3">
        <div className="flex items-center gap-4">
          <nav className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
            <span>Lab α-7</span>
            <span className="text-border">/</span>
            <span>Materials</span>
            <span className="text-border">/</span>
            <span className="text-ink">RX-2207</span>
          </nav>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm border border-signal-green/40 bg-signal-green/10 font-mono text-[10px] uppercase tracking-wider text-signal-green">
            <span className="signal-dot bg-signal-green" /> live
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-border hover:border-primary/50 text-ink-soft font-mono text-[11px] uppercase tracking-wider">
            <GitBranch className="h-3 w-3" /> iter-14
          </button>
          <ShareMenu report={report} onPrint={onPrint} />
          <button className="relative p-2 rounded-sm hover:bg-secondary">
            <Bell className="h-3.5 w-3.5 text-ink-soft" />
            <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-signal-red" />
          </button>
        </div>
      </div>
    </header>
  );
};
