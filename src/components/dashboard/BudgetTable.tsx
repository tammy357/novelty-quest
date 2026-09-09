import { ExternalLink } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CURRENCIES, formatListedMoney } from "@/lib/currency";
import { budgetRange } from "@/lib/budget-range";
import { BUDGET_FIELD_DEFAULT, budgetFields } from "@/lib/provenance";
import { FieldFlag, ProvenanceMark } from "@/components/dashboard/ProvenanceMark";
import type { UseCurrencyResult } from "@/hooks/use-currency";
import type { BudgetItem, Provenance } from "@/types/research";

interface BudgetTableProps {
  items?: BudgetItem[];
  isLoading?: boolean;
  money: UseCurrencyResult;
}

function priceLabel(item: BudgetItem, money: UseCurrencyResult): string {
  if (
    item.fields?.price.kind === "sourced" &&
    typeof item.listedPrice === "number" &&
    item.listedCurrency
  ) {
    const listed = formatListedMoney(item.listedPrice, item.listedCurrency);
    return item.packSize ? `${listed} / ${item.packSize}` : listed;
  }
  return money.format(item.cost);
}

function FieldLine({
  label,
  value,
  provenance,
}: {
  label: string;
  value: string;
  provenance: Provenance;
}) {
  return (
    <div className="flex items-baseline gap-1.5 font-mono text-[9px] uppercase tracking-tight text-muted-foreground">
      <span>{label}</span>
      <ProvenanceMark provenance={provenance}>{value}</ProvenanceMark>
      <FieldFlag provenance={provenance} />
    </div>
  );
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

        {items.length > 0 && (
          <p className="mb-3 font-mono text-[10px] text-muted-foreground">{BUDGET_FIELD_DEFAULT}</p>
        )}

        <div className="space-y-3">
          {items.length > 0 ? (
            items.map((item, idx) => {
              const fields = budgetFields(item);
              const href =
                (fields.supplier.kind === "sourced" && fields.supplier.url) ||
                (fields.catalogueNumber.kind === "sourced" && fields.catalogueNumber.url) ||
                null;
              return (
                <div
                  key={`${item.item}-${idx}`}
                  className="group flex items-start justify-between gap-3 p-3 rounded-sm border border-border bg-card/50 hover:border-primary/30 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="font-display text-sm text-ink">
                      {item.item}
                      {item.criticalPath ? (
                        <span className="ml-2 font-mono text-[9px] uppercase tracking-wider text-primary">
                          critical path
                        </span>
                      ) : null}
                    </div>
                    <FieldLine label="Supplier" value={item.supplier} provenance={fields.supplier} />
                    <FieldLine
                      label="Catalogue"
                      value={item.catalogueNumber ?? "—"}
                      provenance={fields.catalogueNumber}
                    />
                    <FieldLine
                      label="Lead"
                      value={
                        item.leadLabel ??
                        (item.leadWeeks
                          ? `${item.leadWeeks} week${item.leadWeeks === 1 ? "" : "s"}`
                          : "—")
                      }
                      provenance={fields.leadTime}
                    />
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1.5 inline-flex items-center gap-1 font-mono text-[9px] uppercase tracking-wider text-primary hover:underline"
                      >
                        Product page
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-sm text-ink tabular-nums">
                      <ProvenanceMark provenance={fields.price}>{priceLabel(item, money)}</ProvenanceMark>
                    </div>
                    <FieldFlag provenance={fields.price} />
                  </div>
                </div>
              );
            })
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
