import { budgetRange, budgetTotal } from "@/lib/budget-range";
import { convertFromBase, currencyLabel, formatListedMoney, formatMoney, type RateTable } from "@/lib/currency";
import { durationToHours, formatWorkingDuration } from "@/lib/duration";
import { getNoveltyVerdict } from "@/lib/novelty";
import { buildNoveltyRationale, registryByline, tagSummary } from "@/lib/novelty-verdict";
import { budgetFields, estimated } from "@/lib/provenance";
import { sourceTierLabel } from "@/lib/source-tier";
import type {
  BudgetItem,
  EvidencePaper,
  FailureMode,
  GovernanceNotice,
  NoveltyLabel,
  ProtocolStep,
  Provenance,
  TimelineTask,
} from "@/types/research";

export { budgetTotal } from "@/lib/budget-range";

export interface ResearchReport {
  hypothesis: string;
  reference: string;
  generatedAt: Date;
  score: number;
  noveltyLabel: NoveltyLabel;
  noveltyRule?: string;
  overlap: number;
  rationale?: string;
  scoreProvenance: Provenance;
  papers: EvidencePaper[];
  methodBackground?: EvidencePaper[];
  protocol: ProtocolStep[];
  governance: GovernanceNotice | null;
  failures: FailureMode[];
  budget: BudgetItem[];
  timeline: TimelineTask[];
  roadmapSlack?: string;
  roadmapHandsOn?: string;
  roadmapCalendar?: string;
  currency: string;
  rateTable: RateTable;
}

export function hasReportContent(report: ResearchReport): boolean {
  return Boolean(
    report.hypothesis &&
      (report.papers.length > 0 ||
        report.protocol.length > 0 ||
        report.budget.length > 0 ||
        report.timeline.length > 0),
  );
}

export interface CategoryTotal {
  cat: string;
  total: number;
  share: number;
}

export function budgetByCategory(items: BudgetItem[]): CategoryTotal[] {
  const total = budgetTotal(items);
  const grouped = new Map<string, number>();

  for (const item of items) {
    const key = item.cat?.trim() || "Uncategorised";
    grouped.set(key, (grouped.get(key) ?? 0) + (Number.isFinite(item.cost) ? item.cost : 0));
  }

  return [...grouped.entries()]
    .map(([cat, catTotal]) => ({
      cat,
      total: catTotal,
      share: total > 0 ? catTotal / total : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export function protocolDuration(steps: ProtocolStep[]): string {
  const hours = steps.reduce((sum, step) => sum + durationToHours(step.duration), 0);
  return formatWorkingDuration(hours);
}

function factMark(provenance: Provenance | undefined): string {
  return provenance?.kind === "sourced" ? "†" : "*";
}

function factLine(label: string, value: string, provenance?: Provenance): string {
  const assumption =
    provenance?.kind === "estimated" && provenance.assumption ? ` — ${provenance.assumption}` : "";
  const source = provenance?.kind === "sourced" && provenance.url ? ` (${provenance.url})` : "";
  return `- **${label}:** ${value}${factMark(provenance)}${source}${assumption}`;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function reportMoney(report: ResearchReport, baseAmount: number): string {
  return formatMoney(convertFromBase(baseAmount, report.currency, report.rateTable), report.currency);
}

export function reportMoneyRange(report: ResearchReport): string {
  const range = budgetRange(report.budget);
  if (!range.hasEstimates) return reportMoney(report, range.point);
  return `${reportMoney(report, range.low)}–${reportMoney(report, range.high)}`;
}

export function rateProvenance(report: ResearchReport): string {
  if (report.currency === report.rateTable.base) {
    return "Figures are model estimates in GBP.";
  }
  const rate = report.rateTable.rates[report.currency] ?? 1;
  const basis = report.rateTable.isLive
    ? `ECB reference rate of ${report.rateTable.date}`
    : "cached offline rate (live lookup unavailable)";
  return `Converted from GBP at 1 GBP = ${rate.toFixed(4)} ${report.currency}, ${basis}.`;
}

export function reportFilename(report: ResearchReport, extension: string): string {
  const slug =
    report.hypothesis
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "research-report";
  const stamp = report.generatedAt.toISOString().slice(0, 10);
  return `${slug}-${stamp}.${extension}`;
}

function evidenceLine(paper: EvidencePaper): string {
  const meta = [
    registryByline(paper),
    paper.tier ? sourceTierLabel(paper.tier) : "unindexed web",
    tagSummary(paper),
  ].filter(Boolean);
  return `[${paper.title}](${paper.url}) — ${meta.join(" — ")}`;
}

export function toMarkdown(report: ResearchReport): string {
  const verdict = getNoveltyVerdict(report.noveltyLabel);
  const range = budgetRange(report.budget);
  const lines: string[] = [];

  lines.push(`# Research Brief — ${report.reference}`);
  lines.push("");
  lines.push(`**Hypothesis:** ${report.hypothesis}`);
  lines.push("");
  lines.push(`Generated ${formatDate(report.generatedAt)} · The AI Scientist workbench`);
  lines.push("");

  lines.push("## 1. Novelty assessment");
  lines.push("");
  lines.push("† sourced from retrieved literature · * estimate (assumption follows the value)");
  lines.push("");
  lines.push(`- **Prior art:** ${verdict.label}`);
  if (verdict.searchNote) {
    lines.push(`- **Search confidence:** low. ${verdict.searchNote}`);
  }
  if (report.noveltyRule) {
    lines.push(`- **Rule fired:** ${report.noveltyRule}`);
  }
  lines.push(
    factLine(
      "Literature overlap",
      report.overlap.toFixed(2),
      report.scoreProvenance ?? estimated(),
    ),
  );
  lines.push(factLine("Prior works indexed", String(report.papers.length), { kind: "sourced" }));
  lines.push("");
  lines.push(report.rationale || buildNoveltyRationale(report.papers));
  if (report.scoreProvenance?.assumption) {
    lines.push("");
    lines.push(`*${report.scoreProvenance.assumption}*`);
  }
  lines.push("");
  lines.push(`**Recommended next step.** ${verdict.recommendation}`);
  lines.push("");

  if (report.papers.length > 0) {
    lines.push("## 2. Evidence base");
    lines.push("");
    report.papers.forEach((paper, i) => lines.push(`${i + 1}. ${evidenceLine(paper)}`));
    lines.push("");
  }

  const background = report.methodBackground ?? [];
  if (background.length > 0) {
    lines.push("### Method background");
    lines.push("");
    lines.push("Not indexed literature; excluded from the prior-works count and the overlap score.");
    lines.push("");
    background.forEach((paper) => lines.push(`- ${evidenceLine(paper)}`));
    lines.push("");
  }

  if (report.protocol.length > 0) {
    lines.push("## 3. Experimental protocol");
    lines.push("");
    if (report.governance) {
      lines.push(`### Step 0 — ${report.governance.title}`);
      lines.push("");
      lines.push(report.governance.detail);
      lines.push("");
      lines.push(`Required: ${report.governance.approvals.join("; ")}.`);
      lines.push("");
    }
    lines.push(`Estimated hands-on duration: ${protocolDuration(report.protocol)}.`);
    lines.push("");
    lines.push("All durations in this section are model estimates unless marked.");
    lines.push("");
    report.protocol.forEach((step, i) => {
      lines.push(`### Step ${String(i + 1).padStart(2, "0")} — ${step.title}`);
      lines.push("");
      lines.push(step.detail);
      lines.push("");
      lines.push(factLine("Duration", step.duration, step.durationProvenance));
      lines.push(`- **Technique:** ${step.technique}`);
      lines.push(`- **Confidence:** ${step.confidence} — ${step.confidenceReason}`);
      for (const quantity of step.quantities) {
        lines.push(factLine(quantity.label, quantity.value, quantity.provenance));
      }
      lines.push("");
    });
  }

  if (report.failures.length > 0) {
    lines.push("## How this could fail");
    lines.push("");
    report.failures.forEach((failure, i) => {
      lines.push(`${i + 1}. **${failure.mode}**`);
      lines.push(`   - Threatens: ${failure.step}`);
      lines.push(`   - Mitigation: ${failure.mitigation}`);
    });
    lines.push("");
  }

  if (report.budget.length > 0) {
    lines.push("## 4. Budget");
    lines.push("");
    lines.push(
      "Supplier, catalogue number, price, and lead time are estimates unless marked SOURCED.",
    );
    lines.push("");
    if (range.hasEstimates) {
      lines.push(
        `Total (range): **${reportMoney(report, range.low)}–${reportMoney(report, range.high)}** (${currencyLabel(report.currency)}) because at least one line is estimated.`,
      );
    } else {
      lines.push(`Total: **${reportMoney(report, range.point)}** (${currencyLabel(report.currency)})`);
    }
    lines.push("");
    lines.push(`| Item | Supplier | Catalogue | Pack | Lead | Price |`);
    lines.push(`| --- | --- | --- | --- | --- | ---: |`);
    for (const item of report.budget) {
      const fields = budgetFields(item);
      const flag = (p: typeof fields.supplier) => (p.kind === "sourced" ? "SOURCED" : "ESTIMATED");
      const listed =
        fields.price.kind === "sourced" && typeof item.listedPrice === "number" && item.listedCurrency
          ? `${formatListedMoney(item.listedPrice, item.listedCurrency)}${item.packSize ? ` / ${item.packSize}` : ""}`
          : reportMoney(report, item.cost);
      const lead =
        item.leadLabel ?? (item.leadWeeks ? `${item.leadWeeks} weeks` : "—");
      lines.push(
        `| ${item.item}${item.criticalPath ? " (critical path)" : ""} | ${item.supplier} ${flag(fields.supplier)} | ${item.catalogueNumber ?? "—"} ${flag(fields.catalogueNumber)} | ${item.packSize ?? "—"} | ${lead} ${flag(fields.leadTime)} | ${listed} ${flag(fields.price)} |`,
      );
    }
    lines.push("");
    lines.push(rateProvenance(report));
    lines.push("");

    const categories = budgetByCategory(report.budget);
    if (categories.length > 1) {
      lines.push("**By category**");
      lines.push("");
      for (const category of categories) {
        lines.push(
          `- ${category.cat}: ${reportMoney(report, category.total)} (${Math.round(category.share * 100)}%)`,
        );
      }
      lines.push("");
    }
  }

  if (report.timeline.length > 0) {
    lines.push("## 5. Execution roadmap");
    lines.push("");
    if (report.roadmapSlack) {
      lines.push(`Slack assumption: ${report.roadmapSlack}`);
      lines.push("");
      lines.push(
        `Hands-on ${report.roadmapHandsOn ?? protocolDuration(report.protocol)} · calendar ${report.roadmapCalendar ?? ""}.`,
      );
      lines.push("");
    }
    lines.push(`| Week | Task |`);
    lines.push(`| ---: | --- |`);
    for (const task of report.timeline) {
      lines.push(`| ${task.week} | ${task.task} |`);
    }
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  lines.push(
    "Generated by The AI Scientist. Novelty scoring reflects indexed literature coverage only and is not a substitute for a systematic review. Costs are indicative estimates, not quotations.",
  );

  return lines.join("\n");
}

export function toPlainText(report: ResearchReport): string {
  return toMarkdown(report)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/\*\*/g, "");
}

export function toBudgetCsv(report: ResearchReport): string {
  const escape = (value: string | number) => {
    const text = String(value ?? "");
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };

  const rows = [
    ["Item", "Supplier", "Catalogue", "Pack", "Lead", `Price (${report.currency})`, "Supplier provenance", "Price provenance"].join(","),
    ...report.budget.map((item) => {
      const fields = budgetFields(item);
      return [
        escape(item.item),
        escape(item.supplier),
        escape(item.catalogueNumber ?? ""),
        escape(item.packSize ?? ""),
        escape(item.leadLabel ?? (item.leadWeeks != null ? `${item.leadWeeks} weeks` : "")),
        Math.round(convertFromBase(item.cost, report.currency, report.rateTable)),
        fields.supplier.kind,
        fields.price.kind,
      ].join(",");
    }),
    ["Total", "", "", Math.round(convertFromBase(budgetTotal(report.budget), report.currency, report.rateTable)), ""].join(","),
  ];

  return rows.join("\n");
}

export function toJson(report: ResearchReport): string {
  const verdict = getNoveltyVerdict(report.noveltyLabel);
  const range = budgetRange(report.budget);
  return JSON.stringify(
    {
      reference: report.reference,
      hypothesis: report.hypothesis,
      generatedAt: report.generatedAt.toISOString(),
      novelty: {
        label: report.noveltyLabel,
        rule: report.noveltyRule,
        rationale: report.rationale || buildNoveltyRationale(report.papers),
        overlap: report.overlap,
        status: verdict.status,
        recommendation: verdict.recommendation,
        searchNote: verdict.searchNote,
        priorsIndexed: report.papers.length,
        provenance: report.scoreProvenance,
      },
      evidence: report.papers,
      methodBackground: report.methodBackground ?? [],
      governance: report.governance,
      protocol: report.protocol,
      failures: report.failures,
      budget: {
        currency: report.currency,
        baseCurrency: report.rateTable.base,
        rate: report.rateTable.rates[report.currency] ?? 1,
        rateDate: report.rateTable.date,
        rateIsLive: report.rateTable.isLive,
        total: convertFromBase(range.point, report.currency, report.rateTable),
        totalLow: convertFromBase(range.low, report.currency, report.rateTable),
        totalHigh: convertFromBase(range.high, report.currency, report.rateTable),
        hasEstimates: range.hasEstimates,
        items: report.budget.map((item) => ({
          ...item,
          convertedCost: convertFromBase(item.cost, report.currency, report.rateTable),
        })),
      },
      timeline: report.timeline,
      roadmap: {
        slackAssumption: report.roadmapSlack,
        handsOn: report.roadmapHandsOn,
        calendar: report.roadmapCalendar,
      },
    },
    null,
    2,
  );
}

export function downloadFile(filename: string, contents: string, mimeType: string): void {
  const blob = new Blob([contents], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
