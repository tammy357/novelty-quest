import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

type Row = {
  code: string;
  category: string;
  item: string;
  qty: string;
  unit: number;
  total: number;
  status: "approved" | "pending" | "over";
};

const rows: Row[] = [
  { code: "MAT-01", category: "Materials", item: "Cu(111) single-crystal wafers", qty: "4 ea", unit: 820, total: 3280, status: "approved" },
  { code: "MAT-02", category: "Materials", item: "Zn evaporation source (5N)", qty: "1 ea", unit: 1140, total: 1140, status: "approved" },
  { code: "INS-01", category: "Instrument", item: "DRIFTS cell time (UHV-A)", qty: "32 h", unit: 145, total: 4640, status: "pending" },
  { code: "INS-02", category: "Instrument", item: "GC-MS analytical block", qty: "18 h", unit: 210, total: 3780, status: "approved" },
  { code: "REA-01", category: "Reagents", item: "CO₂/H₂ research-grade mix", qty: "2 cyl", unit: 480, total: 960, status: "approved" },
  { code: "PER-01", category: "Personnel", item: "Postdoc time (allocated)", qty: "0.4 FTE", unit: 7200, total: 2880, status: "over" },
  { code: "COM-01", category: "Compute", item: "DFT calc — 240 k core-hours", qty: "1 lot", unit: 1620, total: 1620, status: "approved" },
];

const statusStyle = {
  approved: "text-signal-green border-signal-green/30 bg-signal-green/5",
  pending: "text-signal-amber border-signal-amber/30 bg-signal-amber/5",
  over: "text-signal-red border-signal-red/30 bg-signal-red/5",
};

const total = rows.reduce((s, r) => s + r.total, 0);
const cap = 22000;
const pct = (total / cap) * 100;

export const BudgetTable = () => {
  return (
    <section className="paper-card">
      <div className="px-6 pt-5 pb-6">
        <header className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2">
            <span className="lab-label">§ 04</span>
            <h3 className="font-display text-xl text-ink">Budget</h3>
          </div>
          <div className="text-right">
            <div className="font-display text-2xl text-ink leading-none">
              ${total.toLocaleString()}
              <span className="font-mono text-xs text-muted-foreground"> / ${cap.toLocaleString()}</span>
            </div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mt-1">
              Q3 grant · NIH-RX2207
            </div>
          </div>
        </header>

        {/* Bar */}
        <div className="mb-4">
          <div className="h-1.5 bg-secondary rounded-sm overflow-hidden flex">
            <div className="bg-signal-green h-full" style={{ width: `${(15820 / cap) * 100}%` }} />
            <div className="bg-signal-amber h-full" style={{ width: `${(4640 / cap) * 100}%` }} />
            <div className="bg-signal-red h-full" style={{ width: `${(2880 / cap) * 100}%` }} />
          </div>
          <div className="flex justify-between font-mono text-[10px] text-muted-foreground mt-1.5">
            <span>{pct.toFixed(0)}% allocated</span>
            <span>${(cap - total).toLocaleString()} remaining</span>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-sm border-separate border-spacing-0">
            <thead>
              <tr className="text-left">
                {["Code", "Item", "Qty", "Unit $", "Total", "Status"].map((h, i) => (
                  <th
                    key={h}
                    className={cn(
                      "lab-label py-2 px-2 border-b border-border font-medium",
                      (i === 3 || i === 4) && "text-right",
                    )}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.code} className="group">
                  <td className="py-2.5 px-2 border-b border-border/60 font-mono text-[11px] text-muted-foreground align-top">
                    {r.code}
                  </td>
                  <td className="py-2.5 px-2 border-b border-border/60 align-top">
                    <div className="text-ink leading-snug">{r.item}</div>
                    <div className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
                      {r.category}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 border-b border-border/60 font-mono text-xs text-ink-soft align-top">{r.qty}</td>
                  <td className="py-2.5 px-2 border-b border-border/60 text-right font-mono text-xs text-ink-soft align-top tabular-nums">
                    {r.unit.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-2 border-b border-border/60 text-right font-mono text-sm text-ink align-top tabular-nums">
                    ${r.total.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-2 border-b border-border/60 align-top">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 px-1.5 py-0.5 rounded-sm border font-mono text-[10px] uppercase tracking-wider",
                        statusStyle[r.status],
                      )}
                    >
                      {r.status === "over" ? <ArrowUpRight className="h-2.5 w-2.5" /> : <ArrowDownRight className="h-2.5 w-2.5" />}
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
