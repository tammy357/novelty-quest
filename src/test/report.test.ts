import { describe, expect, it } from "vitest";
import { convertFromBase, formatMoney, FALLBACK_RATE_TABLE } from "@/lib/currency";
import { resolveSupplierLink } from "@/lib/suppliers";
import { budgetTotal, hasReportContent, toBudgetCsv, toMarkdown, type ResearchReport } from "@/lib/report";

const report = (over: Partial<ResearchReport> = {}): ResearchReport => ({
  hypothesis: "Defect-engineered Cu-Zn lowers the CO2-to-methanol barrier",
  reference: "RX-2207",
  generatedAt: new Date("2026-08-31T12:00:00Z"),
  score: 20,
  papers: [{ title: "A prior paper", url: "https://example.org/paper" }],
  protocol: [
    {
      title: "Synthesize catalyst",
      detail: "Co-precipitate Cu-Zn on alumina.",
      duration: "2 weeks",
      technique: "wet chemistry",
    },
  ],
  budget: [
    { item: "Cu nitrate", supplier: "Sigma-Aldrich", cat: "Chemicals", cost: 250 },
    { item: "Lab technician", supplier: "Internal", cat: "Labor", cost: 2000 },
  ],
  timeline: [{ week: 1, task: "Order reagents" }],
  currency: "USD",
  rateTable: FALLBACK_RATE_TABLE,
  ...over,
});

describe("currency conversion", () => {
  it("leaves GBP unchanged", () => {
    expect(convertFromBase(100, "GBP", FALLBACK_RATE_TABLE)).toBe(100);
  });

  it("converts using the rate table", () => {
    expect(convertFromBase(100, "USD", FALLBACK_RATE_TABLE)).toBeCloseTo(136);
  });

  it("formats without implying penny-level precision", () => {
    expect(formatMoney(1375, "USD")).toMatch(/\$1,375/);
  });
});

describe("supplier links", () => {
  it("sends named vendors to their own catalogue", () => {
    const link = resolveSupplierLink("Cu nitrate", "Sigma-Aldrich");
    expect(link?.isDirect).toBe(true);
    expect(link?.host).toBe("sigmaaldrich.com");
    expect(link?.url).toContain("Cu%20nitrate");
  });

  it("does not invent a shop for internal cost centres", () => {
    expect(resolveSupplierLink("Technician", "Internal")).toBeNull();
    expect(resolveSupplierLink("NMR", "Core facility")).toBeNull();
  });

  it("falls back to a web search for unknown vendors", () => {
    const link = resolveSupplierLink("Specialty alloy", "Acme Metals Ltd");
    expect(link?.isDirect).toBe(false);
    expect(link?.url).toContain("google.com/search");
  });
});

describe("research report", () => {
  it("treats an empty inquiry as not ready to share", () => {
    expect(hasReportContent(report({ hypothesis: "", papers: [], protocol: [], budget: [], timeline: [] }))).toBe(
      false,
    );
  });

  it("sums budget lines and serializes markdown a scientist can act on", () => {
    const r = report();
    expect(budgetTotal(r.budget)).toBe(2250);
    const md = toMarkdown(r);
    expect(md).toContain("Recommended next step");
    expect(md).toContain("sigmaaldrich.com");
    expect(md).toContain("Cu nitrate");
  });

  it("exports a CSV with converted costs and source URLs", () => {
    const csv = toBudgetCsv(report());
    expect(csv.split("\n")[0]).toContain("Cost (USD)");
    expect(csv).toContain("sigmaaldrich.com");
    expect(csv).toContain("Total");
  });
});
