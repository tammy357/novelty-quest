import { ProjectSidebar } from "@/components/dashboard/ProjectSidebar";
import { TopBar } from "@/components/dashboard/TopBar";
import { HypothesisSearch } from "@/components/dashboard/HypothesisSearch";
import { NoveltySignal } from "@/components/dashboard/NoveltySignal";
import { ExperimentalProtocol } from "@/components/dashboard/ExperimentalProtocol";
import { BudgetTable } from "@/components/dashboard/BudgetTable";
import { GanttChart } from "@/components/dashboard/GanttChart";

const Index = () => {
  return (
    <div className="min-h-screen flex bg-background">
      <ProjectSidebar />

      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-8 space-y-8">
            {/* Title block */}
            <header className="flex items-end justify-between gap-6 pb-2 border-b border-ink/20">
              <div>
                <div className="lab-label mb-2">Investigation · RX-2207 / iteration 14 · Materials</div>
                <h1 className="font-display text-5xl md:text-6xl text-ink leading-none tracking-tight">
                  The AI Scientist
                </h1>
                <p className="mt-3 max-w-xl text-ink-soft">
                  An autonomous research workbench. Pose a hypothesis. Score its novelty.
                  Synthesize protocol, budget, and timeline — end to end.
                </p>
              </div>
              <div className="hidden md:block text-right font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                <div>Session 04 · 2026-04-25</div>
                <div className="text-ink mt-1">14:08 UTC</div>
              </div>
            </header>

            <HypothesisSearch />

            <NoveltySignal />

            <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
              <div className="xl:col-span-3">
                <ExperimentalProtocol />
              </div>
              <div className="xl:col-span-2">
                <BudgetTable />
              </div>
            </div>

            <GanttChart />

            <footer className="pt-6 pb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-foreground border-t border-border">
              <span>The AI Scientist · workbench v0.4</span>
              <span>autonomy level 3 · human-in-the-loop</span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Index;
