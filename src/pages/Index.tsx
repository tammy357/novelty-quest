import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ProjectSidebar } from "@/components/dashboard/ProjectSidebar";
import { TopBar } from "@/components/dashboard/TopBar";
import { HypothesisSearch } from "@/components/dashboard/HypothesisSearch";
import { NoveltySignal } from "@/components/dashboard/NoveltySignal";
import { ExperimentalProtocol } from "@/components/dashboard/ExperimentalProtocol";
import { BudgetTable } from "@/components/dashboard/BudgetTable";
import { GanttChart } from "@/components/dashboard/GanttChart";
import { PrintableReport } from "@/components/dashboard/PrintableReport";
import { FailureModes } from "@/components/dashboard/FailureModes";
import { fetchResearchBundle } from "@/lib/api/research";
import { useCurrency } from "@/hooks/use-currency";
import { SCORE_ASSUMPTION, estimated } from "@/lib/provenance";
import { hasReportContent, type ResearchReport } from "@/lib/report";
import type {
  BudgetItem,
  EvidencePaper,
  FailureMode,
  GovernanceNotice,
  NoveltyLabel,
  ProtocolStep,
  TimelineTask,
} from "@/types/research";

const REFERENCE = "RX-2207";

const Index = () => {
  const [isSearching, setIsSearching] = useState(false);
  const [activeHypothesis, setActiveHypothesis] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState(() => new Date());
  const money = useCurrency();

  const [noveltyData, setNoveltyData] = useState<{
    score: number;
    noveltyLabel: NoveltyLabel;
    noveltyRule?: string;
    overlap: number;
    papers: EvidencePaper[];
    methodBackground: EvidencePaper[];
    rationale: string;
  }>({
    score: 0,
    noveltyLabel: "No overlapping work retrieved",
    overlap: 0,
    papers: [],
    methodBackground: [],
    rationale: "",
  });

  const [protocolSteps, setProtocolSteps] = useState<ProtocolStep[]>([]);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>([]);
  const [timelineTasks, setTimelineTasks] = useState<TimelineTask[]>([]);
  const [failures, setFailures] = useState<FailureMode[]>([]);
  const [governance, setGovernance] = useState<GovernanceNotice | null>(null);
  const [roadmapMeta, setRoadmapMeta] = useState({
    slack: "",
    handsOn: "",
    calendar: "",
  });

  const report: ResearchReport = useMemo(
    () => ({
      hypothesis: activeHypothesis,
      reference: REFERENCE,
      generatedAt,
      score: noveltyData.score,
      noveltyLabel: noveltyData.noveltyLabel,
      noveltyRule: noveltyData.noveltyRule,
      overlap: noveltyData.overlap,
      rationale: noveltyData.rationale,
      papers: noveltyData.papers,
      methodBackground: noveltyData.methodBackground,
      protocol: protocolSteps,
      governance,
      failures,
      budget: budgetItems,
      timeline: timelineTasks,
      roadmapSlack: roadmapMeta.slack || undefined,
      roadmapHandsOn: roadmapMeta.handsOn || undefined,
      roadmapCalendar: roadmapMeta.calendar || undefined,
      scoreProvenance: estimated(SCORE_ASSUMPTION),
      currency: money.currency,
      rateTable: money.table,
    }),
    [
      activeHypothesis,
      generatedAt,
      noveltyData,
      protocolSteps,
      budgetItems,
      timelineTasks,
      failures,
      governance,
      roadmapMeta,
      money.currency,
      money.table,
    ],
  );

  const handlePrint = () => {
    if (!hasReportContent(report)) {
      toast.error("Nothing to export yet", {
        description: "Run an inquiry first. The PDF is a standalone research brief built from the results.",
      });
      return;
    }
    window.print();
  };

  const handleSearch = async (hypothesis: string) => {
    setIsSearching(true);
    setError(null);
    setProtocolSteps([]);
    setBudgetItems([]);
    setTimelineTasks([]);
    setFailures([]);
    setGovernance(null);
    setRoadmapMeta({ slack: "", handsOn: "", calendar: "" });

    try {
      const bundle = await fetchResearchBundle({ hypothesis });

      setActiveHypothesis(hypothesis);
      setGeneratedAt(new Date());
      setNoveltyData({
        score: bundle.score,
        noveltyLabel: bundle.noveltyLabel,
        noveltyRule: bundle.noveltyRule,
        overlap: bundle.overlap,
        papers: bundle.papers,
        methodBackground: bundle.methodBackground ?? [],
        rationale: bundle.rationale,
      });
      setProtocolSteps(bundle.protocol);
      setBudgetItems(bundle.budget);
      setTimelineTasks(bundle.timeline);
      setFailures(bundle.failures ?? []);
      setGovernance(bundle.governance ?? null);
      setRoadmapMeta({
        slack: bundle.roadmapSlack,
        handsOn: bundle.roadmapHandsOn,
        calendar: bundle.roadmapCalendar,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error running the inquiry.");
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <>
      <div className="min-h-screen flex bg-background print:hidden">
        <ProjectSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <TopBar report={report} onPrint={handlePrint} />
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-[1400px] mx-auto px-6 lg:px-10 py-8 space-y-8">
              <header className="flex items-end justify-between gap-6 pb-2 border-b border-ink/20">
                <div>
                  <div className="lab-label mb-2">Investigation · {REFERENCE} / iteration 14</div>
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

              {error && (
                <div className="rounded-sm border border-signal-red/40 bg-signal-red/10 px-4 py-3">
                  <div className="lab-label text-signal-red mb-1">Inquiry failed</div>
                  <p className="text-sm text-ink-soft break-words">{error}</p>
                </div>
              )}

              <NoveltySignal
                label={noveltyData.noveltyLabel}
                noveltyRule={noveltyData.noveltyRule}
                overlap={noveltyData.overlap}
                papers={noveltyData.papers}
                methodBackground={noveltyData.methodBackground}
                hypothesis={activeHypothesis}
                rationale={noveltyData.rationale}
                scoreProvenance={report.scoreProvenance}
              />

              <div className="grid grid-cols-1 xl:grid-cols-5 gap-8">
                <div className="xl:col-span-3">
                  <ExperimentalProtocol
                    key={`protocol-${protocolSteps.length}-${isSearching}`}
                    steps={protocolSteps}
                    governance={governance}
                    isLoading={isSearching}
                    onExport={handlePrint}
                  />
                </div>
                <div className="xl:col-span-2">
                  <BudgetTable
                    key={`budget-${budgetItems.length}-${isSearching}`}
                    items={budgetItems}
                    isLoading={isSearching}
                    money={money}
                  />
                </div>
              </div>

              <FailureModes failures={failures} isLoading={isSearching} />

              <GanttChart
                key={`gantt-${timelineTasks.length}-${isSearching}`}
                data={timelineTasks}
                isLoading={isSearching}
                slackAssumption={roadmapMeta.slack || undefined}
                handsOn={roadmapMeta.handsOn || undefined}
                calendar={roadmapMeta.calendar || undefined}
              />

              <footer className="pt-6 pb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-muted-foreground border-t border-border">
                <span>The AI Scientist · workbench v0.4</span>
                <span>autonomy level {isSearching ? "PROCESSING..." : "3"}</span>
              </footer>
            </div>
          </main>
        </div>
      </div>

      {hasReportContent(report) && <PrintableReport report={report} />}
    </>
  );
};

export default Index;
