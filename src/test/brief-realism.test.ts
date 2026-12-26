import { describe, expect, it } from "vitest";
import { estimated, estimatedFields, sourced } from "@/lib/provenance";
import { budgetRange } from "@/lib/budget-range";
import {
  applyCatalogueMatch,
  extractCatalogueNumber,
  fillImpliedBudgetItems,
  matchCatalogueHit,
  pickCatalogueTarget,
  catalogueSearchQuery,
  supplierFromCatalogueUrl,
} from "@/lib/catalogue";
import { detectGovernance } from "@/lib/governance";
import { literatureOverlap } from "@/lib/novelty-score";
import { noveltyDecision } from "@/lib/novelty-verdict";
import { listedPriceIsSourced, parseProductPage } from "@/lib/product-extract";
import {
  deriveRoadmap,
  longestSourcedLead,
  markCriticalPath,
  ROADMAP_GAP_DAYS,
  ROADMAP_LEAD_DAYS,
  roadmapLeadFromBudget,
} from "@/lib/roadmap";
import { classifySourceTier, sortPapersByTier } from "@/lib/source-tier";
import { applyBiologicalTimescale, protocolWeeks } from "@/lib/generation-time";
import { durationToHours } from "@/lib/duration";
import type { BudgetItem, ProtocolStep } from "@/types/research";

const step = (over: Partial<ProtocolStep> = {}): ProtocolStep => ({
  title: "Prep",
  detail: "Prepare reagents.",
  duration: "2 days",
  durationProvenance: estimated("typical"),
  technique: "wet chemistry",
  confidence: "high",
  confidenceReason: "routine",
  quantities: [],
  ...over,
});

const line = (over: Partial<BudgetItem> = {}): BudgetItem => ({
  item: "Cas9",
  supplier: "supplier not resolved",
  cat: "Reagents",
  cost: 200,
  provenance: estimated(),
  fields: estimatedFields(),
  ...over,
});

describe("biological timescale", () => {
  it("lengthens a rice yield step that compresses generation time and marks it LOW", () => {
    const revised = applyBiologicalTimescale(
      "dCas9-p300 at OsNAC2 increases drought tolerance in Oryza sativa without reducing grain yield",
      [
        step({ title: "Clone construct", duration: "2 days", confidence: "high" }),
        step({
          title: "Rice transformation and regeneration",
          duration: "4 weeks",
          confidence: "high",
          detail: "Agrobacterium-mediated transformation of rice.",
        }),
        step({
          title: "Grain yield assessment",
          duration: "1 week",
          confidence: "medium",
          detail: "Score grain yield of T1 plants.",
        }),
      ],
    );
    expect(protocolWeeks(revised)).toBeGreaterThanOrEqual(16);
    expect(revised.some((s) => s.confidence === "low")).toBe(true);
    const yieldStep = revised.find((s) => /yield/i.test(s.title));
    expect(yieldStep?.duration).not.toBe("1 week");
  });
});

describe("novelty label", () => {
  it("scores a well-studied claim as closer to the literature than glitter-mice", () => {
    const studied = literatureOverlap(
      "Replacing sucrose with trehalose as a cryoprotectant will increase post-thaw viability of HeLa cells",
      [
        { title: "Trehalose in cryopreservation. Applications and mechanisms", score: 0.75, content: "Trehalose is used as a cryoprotectant for mammalian cells including HeLa." },
        { title: "Evaluation of trehalose and sucrose as cryoprotectants", score: 0.73, content: "Sucrose versus trehalose in freezing medium for cell viability." },
        { title: "Cryoprotectants and their usage in cryopreservation", score: 0.62, content: "Review of sucrose and trehalose in cryopreservation protocols." },
      ],
    );
    const absurd = literatureOverlap(
      "Painting laboratory mice with edible glitter increases maze completion speed by 40%",
      [
        { title: "Mice in a labyrinth show rapid learning", score: 0.29, content: "Exploration behaviour of mice in mazes." },
        { title: "New mouse X-maze may aid Alzheimer's research", score: 0.18, content: "Maze design for rodent cognition." },
        { title: "The effect of marijuana on mice behavior", score: 0.38, content: "Drug effects on mouse locomotion." },
      ],
    );

    expect(studied).toBeGreaterThan(absurd + 0.15);
  });

  it("ignores overlap and gates prior art on a row tagged 3 of 3", () => {
    const row = { title: "A", url: "https://doi.org/10.1/a", tier: "peer-reviewed" as const };
    const partial = noveltyDecision([{ ...row, sameIntervention: true, sameSystem: true, priorVerdict: "partial" }]);
    expect(partial.label).toBe("Close prior art exists");
    const exact = noveltyDecision([
      { ...row, sameIntervention: true, sameSystem: true, sameEndpoint: true, priorVerdict: "exact" },
    ]);
    expect(exact.label).toBe("Prior art exists");
    expect(exact.rule).toMatch(/3 of 3/);
  });
});

describe("source tiering", () => {
  it("ranks PMC above a preprint above ResearchGate", () => {
    expect(classifySourceTier("https://pmc.ncbi.nlm.nih.gov/articles/PMC123")).toBe("peer-reviewed");
    expect(classifySourceTier("https://www.biorxiv.org/content/10.1101/2024.01.01.123")).toBe("preprint");
    expect(classifySourceTier("https://www.researchgate.net/publication/123")).toBe("repository");
    expect(
      classifySourceTier(
        "https://www.scienceopen.com/document_file/abc/PubMedCentral/abc.pdf",
      ),
    ).toBe("peer-reviewed");
  });

  it("sorts by tier then relevance, not retrieval order", () => {
    const sorted = sortPapersByTier([
      { title: "RG upload", url: "https://www.researchgate.net/publication/1", score: 0.9, tier: "repository" },
      { title: "PMC paper", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1", score: 0.2, tier: "peer-reviewed" },
      { title: "Preprint", url: "https://www.biorxiv.org/content/1", score: 0.8, tier: "preprint" },
    ]);
    expect(sorted.map((paper) => paper.title)).toEqual(["PMC paper", "Preprint", "RG upload"]);
  });
});

describe("roadmap from protocol durations", () => {
  it("adds lead time and between-step slack and states the assumption", () => {
    const steps = [
      step({ title: "A", duration: "2 days" }),
      step({ title: "B", duration: "3 days" }),
      step({ title: "C", duration: "5 days" }),
    ];
    const roadmap = deriveRoadmap(steps);
    const handsOnHours = steps.reduce((sum, s) => sum + durationToHours(s.duration), 0);
    expect(handsOnHours).toBe(10 * 8);
    expect(roadmap.handsOn).toBe("2 weeks");
    expect(roadmap.slackAssumption).toMatch(/2 working days/);
    expect(roadmap.slackAssumption).toMatch(/1 week/);
    expect(roadmap.tasks[0].task).toMatch(/Order reagents/);
    expect(roadmap.tasks.some((task) => task.task === "A")).toBe(true);

    const calendarDays = ROADMAP_LEAD_DAYS + 10 + ROADMAP_GAP_DAYS * 2;
    expect(calendarDays).toBe(19);
    expect(roadmap.calendar).toBe("3.8 weeks");
  });

  it("uses the longest sourced catalogue lead and names the driving item", () => {
    const budget = markCriticalPath([
      line({
        item: "dCas9-p300 plasmid",
        leadWeeks: 6,
        leadSourcedDate: "20 October 2026",
        fields: estimatedFields({
          leadTime: sourced("https://www.sigmaaldrich.com/GB/en/product/sigma/dcas9p300"),
        }),
      }),
      line({
        item: "hygromycin",
        leadWeeks: 1,
        fields: estimatedFields({
          leadTime: sourced("https://www.sigmaaldrich.com/GB/en/product/sigma/h3274"),
        }),
      }),
    ]);
    expect(longestSourcedLead(budget)?.item).toBe("dCas9-p300 plasmid");
    expect(budget.find((item) => item.item === "dCas9-p300 plasmid")?.criticalPath).toBe(true);
    expect(budget.find((item) => item.item === "hygromycin")?.criticalPath).toBe(false);

    const lead = roadmapLeadFromBudget(budget);
    const roadmap = deriveRoadmap([step({ title: "Transform", duration: "1 week" })], lead);
    expect(roadmap.slackAssumption).toMatch(/Lead time driven by dCas9-p300 plasmid, 6 weeks, sourced 20 October 2026/);
    expect(roadmap.tasks[0].task).toMatch(/dCas9-p300 plasmid/);
    expect(roadmap.tasks[0].task).toMatch(/6 weeks/);
  });
});

describe("governance detection", () => {
  it("flags human samples from protocol language, not a hardcoded domain", () => {
    const notice = detectGovernance("A wearable sweat sensor for athletes", [
      step({
        title: "Collect human sweat",
        detail: "Recruit healthy volunteers and collect human sweat during sleep.",
      }),
    ]);
    expect(notice).not.toBeNull();
    expect(notice?.approvals.join(" ")).toMatch(/IRB|human/i);
  });

  it("stays silent for a materials campaign with no animals or humans", () => {
    expect(
      detectGovernance("ALD boron nitride on lithium metal anodes", [
        step({ title: "Deposit BN", detail: "Atomic layer deposition of BN on Cu foil." }),
      ]),
    ).toBeNull();
  });

  it("flags animal work", () => {
    const notice = detectGovernance("OsNAC2 overexpression in rice", [
      step({ title: "Phenotype mice", detail: "Challenge mice with a drought-mimic diet." }),
    ]);
    expect(notice?.approvals.join(" ")).toMatch(/animal/i);
  });

  it("flags transgenic plant generation and field release", () => {
    const notice = detectGovernance(
      "CRISPR-dCas9-p300 activation of OsNAC2 increases drought tolerance in rice",
      [
        step({
          title: "Generate transgenic rice",
          detail: "Agrobacterium-mediated transformation of rice calli and regeneration of T0 lines.",
        }),
        step({
          title: "Field drought trial",
          detail: "Score grain yield in a field trial under drought.",
        }),
      ],
    );
    expect(notice).not.toBeNull();
    expect(notice?.approvals.join(" ")).toMatch(/GMO|transgenic/i);
    expect(notice?.approvals.join(" ")).toMatch(/field-release/i);
  });
});

describe("catalogue resolution", () => {
  it("reads a Sigma host as Sigma-Aldrich and extracts a catalogue number", () => {
    expect(supplierFromCatalogueUrl("https://www.sigmaaldrich.com/GB/en/product/sigma/t9531")).toBe(
      "Sigma-Aldrich",
    );
    expect(extractCatalogueNumber("https://www.sigmaaldrich.com/US/en/product/sigma/h3274 Hygromycin B")).toBe(
      "H3274",
    );
  });

  it("does not treat the RFP variant as the untagged dCas9-p300 plasmid", () => {
    const match = matchCatalogueHit(
      [
        {
          title: "CRISPR dCas9-p300 RFP Activator",
          url: "https://www.sigmaaldrich.com/US/es/product/sigma/dcas9p300rfp",
          content: "dCas9-p300 RFP expression plasmid",
        },
        {
          title: "Sigma CRISPR dCAS9-p300V Activator Lenti Plasmid",
          url: "https://www.sigmaaldrich.com/US/en/product/sigma/dcas9p300vp",
          content: "dCas9-p300 VP expression plasmid",
        },
        {
          title: "Sigma CRISPR dCas9-p300 Activator Expression Plasmid",
          url: "https://www.sigmaaldrich.com/US/en/product/sigma/dcas9p300",
          content: "packaging. vial of 50 μL ; DNA (1μg of plasmid DNA)",
        },
      ],
      "dCas9-p300 expression vector",
    );
    expect(match?.url).toMatch(/\/dcas9p300$/);
    expect(match?.catalogueNumber).toBe("DCAS9P300");
  });

  it("accepts a catalogue hit only from a known supplier host that mentions the item", () => {
    const match = matchCatalogueHit(
      [
        {
          title: "Cas9 nuclease Catalog Number M0386S",
          url: "https://www.neb.com/en-gb/products/m0386-cas9",
          content: "Cas9 Nuclease, S. pyogenes",
        },
      ],
      "Cas9 nuclease",
    );
    expect(match?.supplier).toBe("New England Biolabs");
    expect(match?.catalogueNumber).toBe("M0386S");
  });

  it("picks the highest-cost reagent, not labour", () => {
    const budget: BudgetItem[] = [
      line({ item: "Technician", supplier: "Internal", cat: "Labor", cost: 4000 }),
      line({ item: "Cas9", cost: 800 }),
      line({ item: "Tips", cat: "Consumables", cost: 40 }),
    ];
    expect(pickCatalogueTarget(budget)?.item).toBe("Cas9");
  });

  it("skips greenhouse access when choosing a catalogue target", () => {
    const budget: BudgetItem[] = [
      line({
        item: "Greenhouse space and irrigation system",
        cat: "Infrastructure",
        cost: 500,
      }),
      line({ item: "Hygromycin B", cost: 30 }),
    ];
    expect(pickCatalogueTarget(budget)?.item).toBe("Hygromycin B");
  });

  it("skips miscellaneous consumables in favour of a named plasmid", () => {
    const budget: BudgetItem[] = [
      line({ item: "Miscellaneous consumables (pipette tips, tubes, plates)", cat: "Consumables", cost: 200 }),
      line({ item: "dCas9-p300 binary vector construction", cat: "Reagents", cost: 200 }),
    ];
    expect(pickCatalogueTarget(budget)?.item).toMatch(/dCas9/i);
  });

  it("searches the product token, not the construction labour wording", () => {
    expect(catalogueSearchQuery("dCas9-p300 binary vector construction")).toMatch(/dCas9-p300/i);
    expect(catalogueSearchQuery("dCas9-p300 binary vector construction")).not.toMatch(/construction/i);
  });

  it("adds protocol quantities the budget omitted", () => {
    const filled = fillImpliedBudgetItems(["Cas9 nuclease"], [line({ item: "Tips", cat: "Consumables", cost: 40 })]);
    expect(filled.some((item) => item.item === "Cas9 nuclease")).toBe(true);
    expect(filled.every((item) => item.fields.price.kind === "estimated")).toBe(true);
  });

  it("treats a Sigma path SKU as a real catalogue number, not a fabrication", () => {
    expect(
      extractCatalogueNumber("https://www.sigmaaldrich.com/GB/en/product/sigma/dcas9p300"),
    ).toBe("DCAS9P300");
  });

  it("rejects handbook PDFs and catalogue numbers with no digits", () => {
    expect(
      matchCatalogueHit(
        [
          {
            title: "Gibco cell culture basics handbook",
            url: "https://documents.thermofisher.com/TFS-Assets/BID/Handbooks/gibco-cell-culture-basics-handbook.pdf",
            content: "Hygromycin selection media International",
          },
        ],
        "Hygromycin selection media",
      ),
    ).toBeNull();
    expect(extractCatalogueNumber("product ional International")).toBeUndefined();
  });

  it("sources supplier and catalogue without claiming the model price", () => {
    const resolved = applyCatalogueMatch(line({ item: "dCas9-p300 plasmid", cost: 200 }), {
      supplier: "Sigma-Aldrich",
      catalogueNumber: "DCAS9P300",
      url: "https://www.sigmaaldrich.com/GB/en/product/sigma/dcas9p300",
    });
    expect(resolved.fields.supplier.kind).toBe("sourced");
    expect(resolved.fields.catalogueNumber.kind).toBe("sourced");
    expect(resolved.fields.price.kind).toBe("estimated");
    expect(resolved.fields.leadTime.kind).toBe("estimated");
    expect(resolved.cost).toBe(200);
  });

  it("sources price only when the fetched page lists currency and pack size", () => {
    const extract = parseProductPage(
      "CRISPR-dCas9-p300\n£218.00\nPack Size 50 µg\nEstimated to ship on October 20, 2026",
      new Date("2026-09-09T12:00:00Z"),
    );
    expect(listedPriceIsSourced(extract)).toBe(true);
    const resolved = applyCatalogueMatch(
      line({ item: "dCas9-p300 plasmid", cost: 200 }),
      {
        supplier: "Sigma-Aldrich",
        catalogueNumber: "DCAS9P300",
        url: "https://www.sigmaaldrich.com/GB/en/product/sigma/dcas9p300",
      },
      extract,
    );
    expect(resolved.fields.price.kind).toBe("sourced");
    expect(resolved.listedPrice).toBe(218);
    expect(resolved.listedCurrency).toBe("GBP");
    expect(resolved.packSize).toMatch(/50/);
    expect(resolved.cost).toBe(218);
    expect(resolved.fields.leadTime.kind).toBe("sourced");
    expect(resolved.leadWeeks).toBe(6);
  });
});

describe("product page extract", () => {
  it("does not source a price that lacks a pack size", () => {
    const extract = parseProductPage("£218.00 Estimated to ship on October 20, 2026");
    expect(extract.listedPrice).toBe(218);
    expect(listedPriceIsSourced(extract)).toBe(false);
  });

  it("reads pack size from Sigma packaging copy and ignores a shipping-threshold price", () => {
    const extract = parseProductPage(
      [
        "Sigma CRISPR dCas9-p300 Activator Expression Plasmid",
        "packaging. vial of 50 μL ; concentration. 20 ng/μL in TE buffer; DNA (1μg of plasmid DNA)",
        "Take advantage of free shipping for any order totaling over $450.",
      ].join("\n"),
    );
    expect(extract.packSize).toMatch(/50/);
    expect(listedPriceIsSourced(extract)).toBe(false);
  });

  it("takes the pack-row price, not a site-wide shipping offer", () => {
    const extract = parseProductPage(
      [
        "Free shipping for any order totaling over $450.",
        "| E6420S | Not Applicable | 24 reactions | $1,404.00 | $1,404.00 |",
      ].join("\n"),
    );
    expect(extract.packSize).toMatch(/24 reactions/i);
    expect(extract.listedPrice).toBe(1404);
    expect(listedPriceIsSourced(extract)).toBe(true);
  });
});

describe("budget range", () => {
  it("widens the total when any price is estimated", () => {
    const range = budgetRange([
      line({ item: "A", cost: 100 }),
      line({
        item: "B",
        supplier: "Sigma-Aldrich",
        cost: 200,
        provenance: sourced("https://example.org"),
        fields: estimatedFields({
          supplier: sourced("https://example.org"),
          catalogueNumber: sourced("https://example.org"),
          price: sourced("https://example.org"),
        }),
      }),
    ]);
    expect(range.hasEstimates).toBe(true);
    expect(range.low).toBe(270);
    expect(range.high).toBe(345);
    expect(range.point).toBe(300);
  });

  it("still widens when supplier is sourced but price was not extracted", () => {
    const range = budgetRange([
      line({
        item: "plasmid",
        supplier: "Sigma-Aldrich",
        cost: 200,
        provenance: sourced("https://www.sigmaaldrich.com/product"),
        fields: estimatedFields({
          supplier: sourced("https://www.sigmaaldrich.com/product"),
          catalogueNumber: sourced("https://www.sigmaaldrich.com/product"),
        }),
      }),
    ]);
    expect(range.hasEstimates).toBe(true);
  });

  it("keeps a point total when every price is sourced", () => {
    const range = budgetRange([
      line({
        item: "A",
        supplier: "Sigma-Aldrich",
        cost: 100,
        provenance: sourced("https://a.example"),
        fields: estimatedFields({
          price: sourced("https://a.example"),
        }),
      }),
    ]);
    expect(range.hasEstimates).toBe(false);
    expect(range.low).toBe(100);
    expect(range.high).toBe(100);
  });
});
