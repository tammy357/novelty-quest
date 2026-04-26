import { DollarSign, ExternalLink } from "lucide-react";

interface BudgetItem {
  item: string;
  supplier: string;
  cat: string;
  cost: number;
}

interface BudgetTableProps {
  items?: BudgetItem[];
  isLoading?: boolean; // This clears the TS error
}

export const BudgetTable = ({ items = [], isLoading }: BudgetTableProps) => {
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

  return (
    <section className="paper-card h-full">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 04</span>
            <h3 className="font-display text-xl text-ink">Budget Synthesis</h3>
          </div>
          <div className="text-right">
            <div className="font-display text-lg text-ink">
              £{items.reduce((sum, i) => sum + i.cost, 0).toLocaleString()}
            </div>
            <div className="font-mono text-[9px] text-muted-foreground uppercase">Estimated Total</div>
          </div>
        </header>

        <div className="space-y-3">
          {items.length > 0 ? (
            items.map((item, idx) => (
              <div key={idx} className="group flex items-center justify-between p-3 rounded-sm border border-border bg-card/50 hover:border-primary/30 transition-colors">
                <div>
                  <div className="font-display text-sm text-ink">{item.item}</div>
                  <div className="font-mono text-[9px] text-muted-foreground uppercase tracking-tight">
                    {item.supplier} · {item.cat}
                  </div>
                </div>
                <div className="font-mono text-sm text-ink">£{item.cost}</div>
              </div>
            ))
          ) : (
            <div className="py-12 text-center border border-dashed border-border rounded-sm">
              <p className="font-mono text-[10px] text-muted-foreground uppercase tracking-wider">No Items Allocated</p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};