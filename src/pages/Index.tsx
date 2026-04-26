import { useState } from "react";
import { ProjectSidebar } from "@/components/dashboard/ProjectSidebar";
import { TopBar } from "@/components/dashboard/TopBar";
import { HypothesisSearch } from "@/components/dashboard/HypothesisSearch";
import { NoveltySignal } from "@/components/dashboard/NoveltySignal";
import { ExperimentalProtocol } from "@/components/dashboard/ExperimentalProtocol";
import { BudgetTable } from "@/components/dashboard/BudgetTable";
import { GanttChart } from "@/components/dashboard/GanttChart";
import { searchResearch } from "@/lib/tavily";
import { synthesizePlan } from "@/lib/planner";

const Index = () => {
  const [isSearching, setIsSearching] = useState(false);
  
  const [noveltyData, setNoveltyData] = useState<{
    score: number;
    papers: { title: string; url: string }[];
  }>({ score: 0, papers: [] });

  const [protocolSteps, setProtocolSteps] = useState<any[]>([]);
  const [budgetItems, setBudgetItems] = useState<any[]>([]);
  const [timelineTasks, setTimelineTasks] = useState<any[]>([]);

  const handleSearch = async (hypothesis: string) => {
    setIsSearching(true);
    // Reset state to show loading transitions
    setProtocolSteps([]);
    setBudgetItems([]);
    setTimelineTasks([]);

    try {
      // 1. Tavily Search
      const results = await searchResearch(hypothesis);
      const calculatedScore = results.length > 0 ? Math.min(40 + (results.length * 5), 98) : 0;
      
      setNoveltyData({
        score: calculatedScore,
        papers: results.map((r: any) => ({ title: r.title, url: r.url }))
      });

      // 2. Gemini Synthesis
      const plan = await synthesizePlan(hypothesis, results);
      
      if (plan && typeof plan === 'object') {
        setProtocolSteps(plan.protocol || []);
        setBudgetItems(plan.budget || []);
        setTimelineTasks(plan.timeline || []);
        console.log("✅ DASHBOARD SYNTHESIS COMPLETE");
      }

    } catch (error) {
      console.error("❌ SEARCH ERROR:", error);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-background">
      <ProjectSidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-8 space-y-8">
            <header className="flex items-end justify-between gap-6 pb-2 border-b border-ink/20">
              <div>
                <div className="lab-label mb-2">Investigation · RX-2207 / iteration 14</div>
                <h1 className="font-display text-5xl md:text-6xl text-ink leading-none tracking-tight">
                  The AI Scientist
                </h1>
                <p className="mt-3 max-w-xl text-ink-soft">
                  An autonomous research workbench. Pose a hypothesis. Score its novelty.
                  Synthesize protocol, budget, and timeline.
                </p>
              </div>
            </header>

            <HypothesisSearch onSearch={handleSearch} isLoading={isSearching} />

            <NoveltySignal score={noveltyData.score} papers={noveltyData.papers} />

            <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
              <div className="xl:col-span-3">
                <ExperimentalProtocol 
                  key={`protocol-${protocolSteps.length}-${isSearching}`} 
                  steps={protocolSteps} 
                  isLoading={isSearching} 
                />
              </div>
              <div className="xl:col-span-2">
                <BudgetTable 
                  key={`budget-${budgetItems.length}-${isSearching}`}
                  items={budgetItems} 
                  isLoading={isSearching}
                />
              </div>
            </div>

            <GanttChart 
              key={`gantt-${timelineTasks.length}-${isSearching}`}
              data={timelineTasks} 
              isLoading={isSearching}
            />

            <footer className="pt-6 pb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-foreground border-t border-border">
              <span>The AI Scientist · workbench v0.4</span>
              <span>autonomy level {isSearching ? "PROCESSING..." : "3"}</span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Index;