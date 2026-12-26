import { describe, expect, it } from "vitest";
import { convertFromBase, convertToBase, formatMoney, FALLBACK_RATE_TABLE } from "@/lib/currency";
import { resolveSupplierLink } from "@/lib/suppliers";
import { estimated } from "@/lib/provenance";
import { budgetTotal, hasReportContent, toBudgetCsv, toMarkdown, type ResearchReport } from "@/lib/report";

const report = (over: Partial<ResearchReport> = {}): ResearchReport => ({
  hypothesis: "Defect-engineered Cu-Zn lowers the CO2-to-methanol barrier",
  reference: "RX-2207",
  generatedAt: new Date("2026-08-31T12:00:00Z"),
  score: 20,
  noveltyLabel: "Adjacent work exists",
  overlap: 0.31,
  scoreProvenance: estimated("Blend of retrieval overlap and model judgment."),
  papers: [{ title: "A prior paper", url: "https://example.org/paper", tier: "unindexed" }],
  protocol: [
    {
      title: "Synthesize catalyst",
      detail: "Co-precipitate Cu-Zn on alumina.",
      duration: "2 weeks",
      durationProvenance: estimated("Typical co-precipitation campaign."),
      technique: "wet chemistry",
      confidence: "high",
      confidenceReason: "routine published technique",
      quantities: [
        {
          label: "Cu nitrate",
          value: "0.1 M",
          provenance: estimated("Common starting concentration for this precipitation."),
        },
      ],
    },
  ],
  failures: [
    {
      mode: "Cu-Zn phase segregation during calcination",
      step: "Synthesize catalyst",
      mitigation: "Hold a lower calcination temperature and check XRD before catalysis.",
    },
  ],
  budget: [
    {
      item: "Cu nitrate",
      supplier: "supplier not resolved",
      cat: "Chemicals",
      cost: 250,
      provenance: estimated("Lab-scale list-price order of magnitude, not a quote."),
      fields: {
        supplier: estimated("Supplier was not resolved against a catalogue page."),
        catalogueNumber: estimated("Catalogue number was not taken from a product page."),
        price: estimated("Lab-scale list-price order of magnitude, not a quote."),
        leadTime: estimated("Lead time was not extracted from a product page."),
      },
    },
    {
      item: "Lab technician",
      supplier: "Internal",
      cat: "Labor",
      cost: 2000,
      provenance: estimated("Internal cost centre; figure is a model estimate, not a quote."),
      fields: {
        supplier: estimated("Internal cost centre; figure is a model estimate, not a quote."),
        catalogueNumber: estimated("Catalogue number was not taken from a product page."),
        price: estimated("Internal cost centre; figure is a model estimate, not a quote."),
        leadTime: estimated("Lead time was not extracted from a product page."),
      },
    },
  ],
  timeline: [{ week: 1, task: "Order reagents" }],
  roadmapSlack:
    "Calendar time = 1 week reagent/instrument lead + sequential step durations + 2 working days of dependency slack between each pair of steps.",
  roadmapHandsOn: "2 weeks",
  roadmapCalendar: "3.4 weeks",
  governance: null,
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

  it("converts a listed USD price back to GBP", () => {
    expect(convertToBase(218, "USD", FALLBACK_RATE_TABLE)).toBeCloseTo(218 / 1.36);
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

  it("does not treat DNA in a vendor name as the token n/a", () => {
    const link = resolveSupplierLink("gRNA oligos", "Integrated DNA Technologies");
    expect(link).not.toBeNull();
  });

  it("falls back to a web search for unknown vendors", () => {
    const link = resolveSupplierLink("Specialty alloy", "Acme Metals Ltd");
    expect(link?.isDirect).toBe(false);
    expect(link?.url).toContain("google.com/search");
  });
});

describe("research report", () => {
  it("treats an empty inquiry as not ready to share", () => {
    expect(
      hasReportContent(
        report({ hypothesis: "", papers: [], protocol: [], budget: [], timeline: [], failures: [] }),
      ),
    ).toBe(false);
  });

  it("marks estimates and includes failure modes a scientist can act on", () => {
    const r = report();
    expect(budgetTotal(r.budget)).toBe(2250);
    const md = toMarkdown(r);
    expect(md).toContain("† sourced from retrieved literature");
    expect(md).toContain("How this could fail");
    expect(md).toContain("Cu-Zn phase segregation");
    expect(md).toContain("supplier not resolved");
    expect(md).toContain("estimated");
    expect(md).toContain("Total (range)");
    expect(md).not.toContain("Novelty score");
    expect(md).toContain("Literature overlap");
    expect(md).not.toContain("sigmaaldrich.com");
    expect(md).toContain("**Confidence:** high");
  });

  it("exports a CSV with provenance instead of invented catalogue links", () => {
    const csv = toBudgetCsv(report());
    expect(csv.split("\n")[0]).toContain("Price provenance");
    expect(csv).toContain("estimated");
    expect(csv).toContain("Total");
    expect(csv).not.toContain("sigmaaldrich.com");
  });
});
