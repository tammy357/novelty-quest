import { convertFromBase, currencyLabel, formatMoney, type RateTable } from "@/lib/currency";
import { getNoveltyVerdict } from "@/lib/novelty";
import { estimated } from "@/lib/provenance";
import type {
  BudgetItem,
  EvidencePaper,
  FailureMode,
  ProtocolStep,
  Provenance,
  TimelineTask,
} from "@/types/research";

export interface ResearchReport {
  hypothesis: string;
  reference: string;
  generatedAt: Date;
  score: number;
  rationale?: string;
  scoreProvenance: Provenance;
  papers: EvidencePaper[];
  protocol: ProtocolStep[];
  failures: FailureMode[];
  budget: BudgetItem[];
  timeline: TimelineTask[];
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

export function budgetTotal(items: BudgetItem[]): number {
  return items.reduce((sum, item) => sum + (Number.isFinite(item.cost) ? item.cost : 0), 0);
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
  if (hours <= 0) return "duration not estimated";
  if (hours < 16) return `${Math.round(hours)} h`;
  const days = hours / 8;
  if (days < 6) return `${Math.round(days)} days`;
  const weeks = days / 5;
  return `${Math.round(weeks * 10) / 10} weeks`;
}

function durationToHours(duration: string | undefined): number {
  const match = /(\d+(?:\.\d+)?)\s*(week|wk|day|hour|hr|h|month)/i.exec(duration ?? "");
  if (!match) return 0;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (unit.startsWith("month")) return value * 4 * 5 * 8;
  if (unit.startsWith("week") || unit === "wk") return value * 5 * 8;
  if (unit.startsWith("day")) return value * 8;
  return value;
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

export function toMarkdown(report: ResearchReport): string {
  const verdict = getNoveltyVerdict(report.score);
  const total = budgetTotal(report.budget);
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
  lines.push(
    factLine(
      "Novelty score",
      `${Math.round(report.score)} / 100 — ${verdict.label}`,
      report.scoreProvenance ?? estimated(),
    ),
  );
  lines.push(factLine("Prior works indexed", String(report.papers.length), { kind: "sourced" }));
  lines.push(
    factLine("Literature overlap", (1 - report.score / 100).toFixed(2), report.scoreProvenance ?? estimated()),
  );
  lines.push("");
  lines.push(verdict.description);
  if (report.rationale) {
    lines.push("");
    lines.push(report.rationale);
  }
  lines.push("");
  lines.push(`**Recommended next step.** ${verdict.recommendation}`);
  lines.push("");

  if (report.papers.length > 0) {
    lines.push("## 2. Evidence base");
    lines.push("");
    report.papers.forEach((paper, i) => {
      lines.push(`${i + 1}. [${paper.title}](${paper.url})`);
    });
    lines.push("");
  }

  if (report.protocol.length > 0) {
    lines.push("## 3. Experimental protocol");
    lines.push("");
    lines.push(`Estimated hands-on duration: ${protocolDuration(report.protocol)}.`);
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
    lines.push(`Total: **${reportMoney(report, total)}** (${currencyLabel(report.currency)})`);
    lines.push("");
    lines.push(`| Item | Supplier | Category | Cost | Provenance |`);
    lines.push(`| --- | --- | --- | ---: | --- |`);
    for (const item of report.budget) {
      const provenance =
        item.provenance.kind === "sourced" && item.provenance.url
          ? `sourced ${item.provenance.url}`
          : `estimated — ${item.provenance.assumption ?? "model estimate"}`;
      lines.push(
        `| ${item.item} | ${item.supplier} | ${item.cat} | ${reportMoney(report, item.cost)}${factMark(item.provenance)} | ${provenance} |`,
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
    ["Item", "Supplier", "Category", `Cost (${report.currency})`, "Provenance", "Assumption or source"].join(","),
    ...report.budget.map((item) => {
      return [
        escape(item.item),
        escape(item.supplier),
        escape(item.cat),
        Math.round(convertFromBase(item.cost, report.currency, report.rateTable)),
        item.provenance.kind,
        escape(item.provenance.url ?? item.provenance.assumption ?? ""),
      ].join(",");
    }),
    ["Total", "", "", Math.round(convertFromBase(budgetTotal(report.budget), report.currency, report.rateTable)), ""].join(","),
  ];

  return rows.join("\n");
}

export function toJson(report: ResearchReport): string {
  const verdict = getNoveltyVerdict(report.score);
  return JSON.stringify(
    {
      reference: report.reference,
      hypothesis: report.hypothesis,
      generatedAt: report.generatedAt.toISOString(),
      novelty: {
        score: report.score,
        status: verdict.status,
        label: verdict.label,
        recommendation: verdict.recommendation,
        priorsIndexed: report.papers.length,
        provenance: report.scoreProvenance,
      },
      evidence: report.papers,
      protocol: report.protocol,
      failures: report.failures,
      budget: {
        currency: report.currency,
        baseCurrency: report.rateTable.base,
        rate: report.rateTable.rates[report.currency] ?? 1,
        rateDate: report.rateTable.date,
        rateIsLive: report.rateTable.isLive,
        total: convertFromBase(budgetTotal(report.budget), report.currency, report.rateTable),
        items: report.budget.map((item) => ({
          ...item,
          convertedCost: convertFromBase(item.cost, report.currency, report.rateTable),
        })),
      },
      timeline: report.timeline,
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
