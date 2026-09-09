import { ExternalLink } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCIES } from "@/lib/currency";
import { budgetRange } from "@/lib/budget-range";
import { ProvenanceMark } from "@/components/dashboard/ProvenanceMark";
import type { UseCurrencyResult } from "@/hooks/use-currency";
import type { BudgetItem } from "@/types/research";

interface BudgetTableProps {
  items?: BudgetItem[];
  isLoading?: boolean;
  money: UseCurrencyResult;
}

export const BudgetTable = ({ items = [], isLoading, money }: BudgetTableProps) => {
  if (isLoading) {
    return (
      <section className="paper-card h-full flex items-center justify-center py-20 border border-dashed border-border">
        <div className="text-center">
          <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-[0.2em] animate-pulse">
            Allocating Resources...
          </p>
        </div>
      </section>
    );
  }

  const range = budgetRange(items);
  const totalLabel = range.hasEstimates
    ? `${money.format(range.low)}–${money.format(range.high)}`
    : money.format(range.point);
  const rateNote =
    money.currency === "GBP"
      ? "Model estimates in GBP"
      : money.table.isLive
        ? `1 GBP = ${money.rate.toFixed(4)} ${money.currency}${money.table.date ? ` · ECB ${money.table.date}` : ""}`
        : `1 GBP ≈ ${money.rate.toFixed(2)} ${money.currency} · offline rate`;

  return (
    <section className="paper-card h-full">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-start justify-between gap-3 mb-6">
          <div className="flex items-center gap-2 min-w-0">
            <span className="lab-label">§ 04</span>
            <h3 className="font-display text-xl text-ink">Budget Synthesis</h3>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display text-lg text-ink tabular-nums">{totalLabel}</div>
            <div className="font-mono text-[9px] text-muted-foreground uppercase">
              {range.hasEstimates ? "Estimated range" : "Sourced total"}
            </div>
          </div>
        </header>

        <div className="mb-4 flex items-center justify-between gap-3">
          <Select value={money.currency} onValueChange={money.setCurrency}>
            <SelectTrigger
              aria-label="Display currency"
              className="h-8 w-[168px] rounded-sm border-border bg-card px-2 font-mono text-[11px] uppercase tracking-wider"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="max-h-72">
              {CURRENCIES.map((c) => (
                <SelectItem key={c.code} value={c.code} className="font-mono text-[11px]">
                  {c.code} · {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <span className="text-right font-mono text-[9px] leading-tight text-muted-foreground">
            {money.isLoading ? "Fetching live rates…" : rateNote}
          </span>
        </div>

        <div className="space-y-3">
          {items.length > 0 ? (
            items.map((item, idx) => (
                <div
                  key={`${item.item}-${idx}`}
                  className="group flex items-start justify-between gap-3 p-3 rounded-sm border border-border bg-card/50 hover:border-primary/30 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="font-display text-sm text-ink">{item.item}</div>
                    <div className="font-mono text-[9px] text-muted-foreground uppercase tracking-tight">
                      <ProvenanceMark provenance={item.provenance} showAssumption={false}>
                        {item.supplier}
                      </ProvenanceMark>
                      {" · "}
                      {item.cat}
                      {item.catalogueNumber ? ` · cat. ${item.catalogueNumber}` : ""}
                      {" · "}
                      {item.provenance.kind === "sourced" ? "SOURCED" : "ESTIMATED"}
                    </div>
                    {item.provenance?.kind === "sourced" && item.provenance.url ? (
                      <a
                        href={item.provenance.url}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-primary hover:underline"
                      >
                        Sourced document
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : (
                      <div className="mt-1.5 text-[11px] italic text-ink-soft">
                        {item.provenance?.assumption ?? "Model estimate; not a quotation."}
                      </div>
                    )}
                  </div>
                  <div className="shrink-0 font-mono text-sm text-ink tabular-nums">
                    <ProvenanceMark provenance={item.provenance} showAssumption={false}>
                      {money.format(item.cost)}
                    </ProvenanceMark>
                  </div>
                </div>
            ))
          ) : (
            <div className="py-12 text-center border border-dashed border-border rounded-sm">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">
                No Items Allocated
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
