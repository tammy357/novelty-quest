import type { ReactNode } from "react";
import { getNoveltyVerdict } from "@/lib/novelty";
import {
  budgetByCategory,
  budgetTotal,
  protocolDuration,
  rateProvenance,
  reportMoney,
  type ResearchReport,
} from "@/lib/report";
import { currencyLabel } from "@/lib/currency";
import { resolveSupplierLink } from "@/lib/suppliers";

const STATUS_INK: Record<string, string> = {
  red: "#c2192b",
  amber: "#f59e0b",
  green: "#2b8a5a",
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
  const verdict = getNoveltyVerdict(report.score);
  const total = budgetTotal(report.budget);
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
      </header>

      <Section index={nextIndex()} title="Novelty assessment">
        <div className="mt-[3mm] flex items-stretch gap-[5mm] break-inside-avoid">
          <div
            className="flex w-[32mm] shrink-0 flex-col items-center justify-center border border-black/20 py-[3mm]"
            style={{ borderLeft: `2.5mm solid ${accent}` }}
          >
            <div className="font-display text-[30pt] leading-none" style={{ color: accent }}>
              {Math.round(report.score)}
            </div>
            <div className="mt-[1mm] font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
              / 100 novelty
            </div>
          </div>

          <div className="flex-1">
            <div
              className="font-mono text-[10pt] uppercase tracking-[0.16em]"
              style={{ color: accent }}
            >
              {verdict.label}
            </div>
            <p className="mt-[1.5mm] text-[10.5pt] leading-[1.5]">{verdict.description}</p>

            <dl className="mt-[3mm] flex gap-[8mm] border-t border-dashed border-black/25 pt-[2.5mm]">
              <div>
                <dt className="font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
                  Priors indexed
                </dt>
                <dd className="font-display text-[14pt]">{report.papers.length}</dd>
              </div>
              <div>
                <dt className="font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
                  Literature overlap
                </dt>
                <dd className="font-display text-[14pt]">{(1 - report.score / 100).toFixed(2)}</dd>
              </div>
              <div>
                <dt className="font-mono text-[8pt] uppercase tracking-[0.14em] text-black/50">
                  Protocol length
                </dt>
                <dd className="font-display text-[14pt]">{protocolDuration(report.protocol)}</dd>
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
                  <span className="mt-[0.5mm] block break-all font-mono text-[7.5pt] text-black/50">
                    {paper.url}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {report.protocol.length > 0 && (
        <Section index={nextIndex()} title="Experimental protocol">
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
                    {step.duration}
                  </span>
                </div>

                <p className="mt-[1.5mm] text-[10.5pt] leading-[1.5]">{step.detail}</p>

                <div className="mt-[2mm] font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
                  Technique · {step.technique}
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

      {report.budget.length > 0 && (
        <Section index={nextIndex()} title="Budget">
          <table className="mt-[3mm] w-full border-collapse text-[10pt]">
            <thead>
              <tr className="border-b border-black/40 text-left font-mono text-[8pt] uppercase tracking-[0.12em] text-black/55">
                <th className="py-[1.5mm] font-normal">Item</th>
                <th className="py-[1.5mm] font-normal">Supplier</th>
                <th className="py-[1.5mm] font-normal">Category</th>
                <th className="py-[1.5mm] text-right font-normal">Cost</th>
              </tr>
            </thead>
            <tbody>
              {report.budget.map((item, i) => {
                const link = resolveSupplierLink(item.item, item.supplier);
                return (
                  <tr key={`${item.item}-${i}`} className="break-inside-avoid border-b border-black/12">
                    <td className="py-[1.8mm] pr-[3mm] align-top">
                      {item.item}
                      {link && (
                        <a
                          href={link.url}
                          className="mt-[0.5mm] block font-mono text-[7.5pt] text-black/50 no-underline"
                        >
                          {link.isDirect ? "catalogue" : "search"} · {link.host}
                        </a>
                      )}
                    </td>
                    <td className="py-[1.8mm] pr-[3mm] align-top text-black/70">{item.supplier}</td>
                    <td className="py-[1.8mm] pr-[3mm] align-top font-mono text-[8.5pt] uppercase tracking-[0.1em] text-black/55">
                      {item.cat}
                    </td>
                    <td className="py-[1.8mm] text-right align-top font-mono tabular-nums">
                      {reportMoney(report, item.cost)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-black">
                <td colSpan={3} className="py-[2mm] font-mono text-[8.5pt] uppercase tracking-[0.14em]">
                  Estimated total · {currencyLabel(report.currency)}
                </td>
                <td className="py-[2mm] text-right font-display text-[14pt] tabular-nums">
                  {reportMoney(report, total)}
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
            {rateProvenance(report)} Indicative estimates only — confirm against a live quotation
            before raising a purchase order.
          </p>
        </Section>
      )}

      {report.timeline.length > 0 && (
        <Section index={nextIndex()} title="Execution roadmap">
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
        Generated by The AI Scientist workbench. The novelty score reflects coverage across indexed
        literature retrieved for this query and is not a substitute for a systematic review. Protocol
        steps and costs are machine-generated starting points requiring supervisor review and local
        risk assessment before any laboratory work begins.
      </footer>
    </article>
  );
};
