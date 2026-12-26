import type { ReactNode } from "react";
import { ProvenanceKey, ProvenanceMark } from "@/components/dashboard/ProvenanceMark";
import { getNoveltyVerdict, type NoveltyStatus } from "@/lib/novelty";
import { buildNoveltyRationale, registryByline, tagSummary } from "@/lib/novelty-verdict";
import {
  budgetByCategory,
  protocolDuration,
  rateProvenance,
  reportMoney,
  reportMoneyRange,
  type ResearchReport,
} from "@/lib/report";
import { budgetRange } from "@/lib/budget-range";
import { currencyLabel, formatListedMoney } from "@/lib/currency";
import { estimated, budgetFields, BUDGET_FIELD_DEFAULT, PROTOCOL_DURATION_DEFAULT } from "@/lib/provenance";
import { sourceTierLabel } from "@/lib/source-tier";

const STATUS_INK: Record<NoveltyStatus, string> = {
  neutral: "#1a1f2b",
  "low-confidence": "#f59e0b",
};

const Section = ({
  index,
  title,
  children,
}: {
  index: string;
  title: string;
  children: ReactNode;
}) => (
  <section className="mt-[7mm]">
    <h2 className="flex items-baseline gap-[3mm] border-b border-black/25 pb-[1.5mm] font-display text-[15pt] text-black">
      <span className="font-mono text-[9pt] tracking-[0.18em] text-black/45">{index}</span>
      {title}
    </h2>
    {children}
  </section>
);

export const PrintableReport = ({ report }: { report: ResearchReport }) => {
  const verdict = getNoveltyVerdict(report.noveltyLabel);
  const range = budgetRange(report.budget);
  const categories = budgetByCategory(report.budget);
  const accent = STATUS_INK[verdict.status];
  const generated = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(report.generatedAt);

  let sectionNumber = 0;
  const nextIndex = () => String(++sectionNumber).padStart(2, "0");

  return (
    <article id="research-report" className="research-report hidden text-black print:block">
      <header className="border-b-2 border-black pb-[4mm]">
        <div className="flex items-baseline justify-between font-mono text-[8.5pt] uppercase tracking-[0.18em] text-black/55">
          <span>The AI Scientist · Research Brief</span>
          <span>{report.reference}</span>
        </div>

        <h1 className="mt-[3mm] font-display text-[26pt] leading-[1.1] text-black">
          {report.hypothesis}
        </h1>

        <div className="mt-[3mm] font-mono text-[8.5pt] uppercase tracking-[0.14em] text-black/55">
          Generated {generated}
        </div>
        <ProvenanceKey className="mt-[2mm] normal-case tracking-[0.08em]" />
      </header>

      <Section index={nextIndex()} title="Novelty assessment">
        <div className="mt-[3mm] flex items-stretch gap-[5mm] break-inside-avoid">
          <div
            className="flex w-[32mm] shrink-0 flex-col items-center justify-center border border-black/20 py-[3mm]"
            style={{ borderLeft: `2.5mm solid ${accent}` }}
          >
            <div className="font-display text-[22pt] leading-[1.05] text-center px-[2mm]" style={{ color: accent }}>
              {verdict.label}
            </div>
            <div className="mt-[1.5mm] font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
              prior art
            </div>
          </div>

          <div className="flex-1">
            <div
              className="font-mono text-[10pt] uppercase tracking-[0.16em]"
              style={{ color: accent }}
            >
              {verdict.label}
            </div>
            {verdict.searchNote && (
              <p className="mt-[1mm] text-[9.5pt] leading-[1.4]" style={{ color: accent }}>
                {verdict.searchNote}
              </p>
            )}
            <p className="mt-[1.5mm] text-[10.5pt] leading-[1.5]">
              {report.rationale || buildNoveltyRationale(report.papers)}
            </p>

            <dl className="mt-[3mm] flex gap-[8mm] border-t border-dashed border-black/25 pt-[2.5mm]">
              <div>
                <dt className="font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
                  Prior works indexed
                </dt>
                <dd className="font-display text-[14pt]">
                  <ProvenanceMark
                    provenance={{ kind: "sourced" }}
                    showAssumption={false}
                  >
                    {report.papers.length}
                  </ProvenanceMark>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
                  Literature overlap
                </dt>
                <dd className="font-display text-[14pt]">
                  <ProvenanceMark provenance={report.scoreProvenance} showAssumption={false}>
                    {report.overlap.toFixed(2)}
                  </ProvenanceMark>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
                  Protocol length
                </dt>
                <dd className="font-display text-[14pt]">
                  <ProvenanceMark
                    provenance={estimated("Sum of step durations, themselves estimates unless cited.")}
                    showAssumption={false}
                  >
                    {protocolDuration(report.protocol)}
                  </ProvenanceMark>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div
          className="mt-[4mm] break-inside-avoid border border-black/20 bg-black/[0.03] px-[4mm] py-[3mm]"
          style={{ borderLeft: `1.5mm solid ${accent}` }}
        >
          <div className="font-mono text-[8pt] uppercase tracking-[0.16em] text-black/55">
            Recommended next step
          </div>
            <p className="mt-[1.5mm] text-[10.5pt] leading-[1.5]">{verdict.recommendation}</p>
          {report.noveltyRule && (
            <p className="mt-[1.5mm] font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
              Rule fired · {report.noveltyRule}
            </p>
          )}
          {report.scoreProvenance?.assumption && (
              <p className="prov-assump mt-[1.5mm]">{report.scoreProvenance.assumption}</p>
            )}
        </div>
      </Section>

      {report.papers.length > 0 && (
        <Section index={nextIndex()} title="Evidence base">
          <ol className="mt-[3mm] space-y-[2.5mm]">
            {report.papers.map((paper, i) => (
              <li key={`${paper.url}-${i}`} className="flex gap-[3mm] break-inside-avoid">
                <span className="w-[7mm] shrink-0 font-mono text-[8.5pt] text-black/45">
                  [{i + 1}]
                </span>
                <span className="flex-1">
                  <a href={paper.url} className="text-[10.5pt] leading-[1.4] text-black no-underline">
                    {paper.title}
                  </a>
                  <span className="mt-[0.5mm] block font-mono text-[7.5pt] uppercase tracking-[0.12em] text-black/55">
                    {[registryByline(paper), sourceTierLabel(paper.tier), tagSummary(paper)]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <span className="mt-[0.3mm] block break-all font-mono text-[7.5pt] text-black/50">
                    {paper.url}
                  </span>
                </span>
              </li>
            ))}
          </ol>
          {(report.methodBackground ?? []).length > 0 && (
            <div className="mt-[4mm] break-inside-avoid">
              <div className="font-mono text-[8pt] uppercase tracking-[0.16em] text-black/55">
                Method background · not indexed, excluded from the count and the overlap score
              </div>
              <ul className="mt-[1.5mm] space-y-[1mm]">
                {(report.methodBackground ?? []).map((paper, i) => (
                  <li key={`${paper.url}-${i}`} className="text-[9.5pt] leading-[1.4] text-black/70">
                    {paper.title}
                    <span className="ml-[2mm] break-all font-mono text-[7.5pt] text-black/50">{paper.url}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>
      )}

      {report.protocol.length > 0 && (
        <Section index={nextIndex()} title="Experimental protocol">
          {report.governance && (
            <div className="mt-[3mm] break-inside-avoid border border-black/30 px-[4mm] py-[3mm]">
              <div className="font-mono text-[8.5pt] uppercase tracking-[0.14em] text-black/55">
                Step 0 · unnumbered
              </div>
              <h3 className="mt-[1mm] font-display text-[13pt] leading-tight">{report.governance.title}</h3>
              <p className="mt-[1.5mm] text-[10.5pt] leading-[1.5]">{report.governance.detail}</p>
              <p className="mt-[1mm] font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
                {report.governance.approvals.join(" · ")}
              </p>
            </div>
          )}
          <p className="mt-[3mm] font-mono text-[8pt] text-black/55">{PROTOCOL_DURATION_DEFAULT}</p>
          <ol className="mt-[3mm]">
            {report.protocol.map((step, i) => (
              <li
                key={`${step.title}-${i}`}
                className="break-inside-avoid border-b border-dashed border-black/20 py-[3mm] last:border-b-0"
              >
                <div className="flex items-baseline justify-between gap-[4mm]">
                  <h3 className="font-display text-[13pt] leading-tight">
                    <span className="mr-[2mm] font-mono text-[9pt] text-black/45">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    {step.title}
                  </h3>
                  <span className="shrink-0 font-mono text-[8.5pt] uppercase tracking-[0.12em] text-black/55">
                    <ProvenanceMark provenance={step.durationProvenance}>
                      {step.duration}
                    </ProvenanceMark>
                  </span>
                </div>

                <p className="mt-[1.5mm] text-[10.5pt] leading-[1.5]">{step.detail}</p>

                {step.quantities.length > 0 && (
                  <ul className="mt-[1.5mm] space-y-[0.5mm] text-[9.5pt] text-black/70">
                    {step.quantities.map((quantity) => (
                      <li key={`${quantity.label}-${quantity.value}`}>
                        <ProvenanceMark provenance={quantity.provenance}>
                          {quantity.label} {quantity.value}
                        </ProvenanceMark>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-[2mm] font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
                  Technique · {step.technique} · confidence {step.confidence}
                  {step.confidence === "low" && step.confidenceReason ? ` — ${step.confidenceReason}` : ""}
                </div>

                <div className="mt-[2.5mm] flex items-center gap-[2mm] font-mono text-[8pt] uppercase tracking-[0.12em] text-black/40">
                  <span className="inline-block h-[3.5mm] w-[3.5mm] border border-black/40" />
                  Completed
                  <span className="ml-[4mm] inline-block w-[45mm] border-b border-dotted border-black/40" />
                  Date / initials
                </div>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {report.failures.length > 0 && (
        <Section index={nextIndex()} title="How this could fail">
          <ol className="mt-[3mm]">
            {report.failures.map((failure, i) => (
              <li
                key={`${failure.mode}-${i}`}
                className="break-inside-avoid border-b border-dashed border-black/20 py-[2.5mm] last:border-b-0"
              >
                <div className="font-display text-[12pt] leading-tight">{failure.mode}</div>
                <div className="mt-[1mm] font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
                  Threatens · {failure.step}
                </div>
                <p className="mt-[1mm] text-[10.5pt] leading-[1.5]">
                  {failure.mitigation === "no mitigation identified"
                    ? "no mitigation identified"
                    : failure.mitigation}
                </p>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {report.budget.length > 0 && (
        <Section index={nextIndex()} title="Budget">
          <p className="mt-[3mm] font-mono text-[8pt] text-black/55">{BUDGET_FIELD_DEFAULT}</p>
          <table className="mt-[3mm] w-full border-collapse text-[10pt]">
            <thead>
              <tr className="border-b border-black/40 text-left font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
                <th className="py-[1.5mm] font-normal">Item</th>
                <th className="py-[1.5mm] font-normal">Supplier</th>
                <th className="py-[1.5mm] font-normal">Catalogue</th>
                <th className="py-[1.5mm] font-normal">Lead</th>
                <th className="py-[1.5mm] text-right font-normal">Price</th>
              </tr>
            </thead>
            <tbody>
              {report.budget.map((item, i) => {
                const fields = budgetFields(item);
                const listed =
                  fields.price.kind === "sourced" &&
                  typeof item.listedPrice === "number" &&
                  item.listedCurrency
                    ? `${formatListedMoney(item.listedPrice, item.listedCurrency)}${
                        item.packSize ? ` / ${item.packSize}` : ""
                      }`
                    : reportMoney(report, item.cost);
                const lead =
                  item.leadLabel ??
                  (item.leadWeeks ? `${item.leadWeeks} wk` : "—");
                return (
                  <tr key={`${item.item}-${i}`} className="break-inside-avoid border-b border-black/12">
                    <td className="py-[1.8mm] pr-[3mm] align-top">
                      {item.item}
                      {item.criticalPath && (
                        <span className="mt-[0.4mm] block font-mono text-[7.5pt] uppercase tracking-[0.12em] text-black/55">
                          critical path
                        </span>
                      )}
                      {item.packSize && fields.price.kind !== "sourced" && (
                        <span className="mt-[0.4mm] block font-mono text-[7.5pt] text-black/55">
                          pack {item.packSize}
                        </span>
                      )}
                    </td>
                    <td className="py-[1.8mm] pr-[3mm] align-top text-black/70">
                      <ProvenanceMark provenance={fields.supplier}>
                        {item.supplier}
                      </ProvenanceMark>
                      <span className="mt-[0.4mm] block font-mono text-[7pt] uppercase tracking-[0.12em] text-black/45">
                        {fields.supplier.kind === "sourced" ? "SOURCED" : "ESTIMATED"}
                      </span>
                    </td>
                    <td className="py-[1.8mm] pr-[3mm] align-top">
                      <ProvenanceMark provenance={fields.catalogueNumber}>
                        {item.catalogueNumber ?? "—"}
                      </ProvenanceMark>
                      <span className="mt-[0.4mm] block font-mono text-[7pt] uppercase tracking-[0.12em] text-black/45">
                        {fields.catalogueNumber.kind === "sourced" ? "SOURCED" : "ESTIMATED"}
                      </span>
                    </td>
                    <td className="py-[1.8mm] pr-[3mm] align-top">
                      <ProvenanceMark provenance={fields.leadTime}>{lead}</ProvenanceMark>
                      <span className="mt-[0.4mm] block font-mono text-[7pt] uppercase tracking-[0.12em] text-black/45">
                        {fields.leadTime.kind === "sourced" ? "SOURCED" : "ESTIMATED"}
                      </span>
                    </td>
                    <td className="py-[1.8mm] text-right align-top font-mono tabular-nums">
                      <ProvenanceMark provenance={fields.price}>{listed}</ProvenanceMark>
                      <span className="mt-[0.4mm] block font-mono text-[7pt] uppercase tracking-[0.12em] text-black/45">
                        {fields.price.kind === "sourced" ? "SOURCED" : "ESTIMATED"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-black">
                <td colSpan={4} className="py-[2mm] font-mono text-[8.5pt] uppercase tracking-[0.14em]">
                  {range.hasEstimates
                    ? `Total range · ${currencyLabel(report.currency)}`
                    : `Total · ${currencyLabel(report.currency)}`}
                </td>
                <td className="py-[2mm] text-right font-display text-[14pt] tabular-nums">
                  {reportMoneyRange(report)}
                </td>
              </tr>
            </tfoot>
          </table>

          {categories.length > 1 && (
            <div className="mt-[4mm] break-inside-avoid">
              <div className="font-mono text-[8pt] uppercase tracking-[0.16em] text-black/55">
                Allocation by category
              </div>
              <div className="mt-[2mm] space-y-[1.5mm]">
                {categories.map((category) => (
                  <div key={category.cat} className="flex items-center gap-[3mm] text-[9.5pt]">
                    <span className="w-[32mm] shrink-0 truncate">{category.cat}</span>
                    <span className="h-[2.5mm] flex-1 border border-black/20">
                      <span
                        className="block h-full bg-black/45"
                        style={{ width: `${Math.max(2, category.share * 100)}%` }}
                      />
                    </span>
                    <span className="w-[26mm] shrink-0 text-right font-mono tabular-nums">
                      {reportMoney(report, category.total)}
                    </span>
                    <span className="w-[11mm] shrink-0 text-right font-mono text-black/55 tabular-nums">
                      {Math.round(category.share * 100)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <p className="mt-[3mm] font-mono text-[7.5pt] leading-[1.5] text-black/55">
            {rateProvenance(report)}
            {range.hasEstimates
              ? " Total is a range because at least one price is estimated (0.7–1.45× the point guess on those lines)."
              : " All prices sourced from fetched product pages."}{" "}
            Confirm against a live quotation before raising a purchase order.
          </p>
        </Section>
      )}

      {report.timeline.length > 0 && (
        <Section index={nextIndex()} title="Execution roadmap">
          {report.roadmapSlack && (
            <p className="mt-[3mm] text-[9.5pt] leading-[1.5] text-black/70">
              Slack assumption: {report.roadmapSlack} Hands-on {report.roadmapHandsOn}
              {report.roadmapCalendar ? ` · calendar ${report.roadmapCalendar}` : ""}.
            </p>
          )}
          <table className="mt-[3mm] w-full border-collapse text-[10.5pt]">
            <tbody>
              {report.timeline.map((task, i) => (
                <tr key={`${task.week}-${i}`} className="break-inside-avoid border-b border-black/12">
                  <td className="w-[22mm] py-[1.8mm] align-top font-mono text-[8.5pt] uppercase tracking-[0.12em] text-black/55">
                    Week {task.week}
                  </td>
                  <td className="py-[1.8mm] align-top">{task.task}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}

      <footer className="mt-[8mm] border-t border-black/25 pt-[2.5mm] font-mono text-[7.5pt] leading-[1.6] text-black/50">
        Generated by The AI Scientist workbench. Prior-art status is derived from per-source
        intervention, system and endpoint tags on indexed literature, not a 0–100 score. Protocol steps and costs are
        machine-generated starting points requiring supervisor review and local risk assessment
        before any laboratory work begins.
      </footer>
    </article>
  );
};
