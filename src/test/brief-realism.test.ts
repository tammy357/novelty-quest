import { describe, expect, it } from "vitest";
import { estimated, sourced } from "@/lib/provenance";
import { budgetRange } from "@/lib/budget-range";
import {
  extractCatalogueNumber,
  fillImpliedBudgetItems,
  matchCatalogueHit,
  pickCatalogueTarget,
  supplierFromCatalogueUrl,
} from "@/lib/catalogue";
import { detectGovernance } from "@/lib/governance";
import { literatureOverlap, noveltyLabel } from "@/lib/novelty-score";
import { deriveRoadmap, ROADMAP_GAP_DAYS, ROADMAP_LEAD_DAYS } from "@/lib/roadmap";
import { classifySourceTier, sortPapersByTier } from "@/lib/source-tier";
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

describe("novelty label", () => {
  it("labels a well-studied claim as an exact match and glitter-mice as not found", () => {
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

    expect(noveltyLabel(studied, 3)).toBe("exact match");
    expect(noveltyLabel(absurd, 0)).toBe("not found");
    expect(studied).toBeGreaterThan(absurd + 0.15);
  });

  it("promotes a mid overlap with one direct prior to similar work", () => {
    expect(noveltyLabel(0.1, 1)).toBe("similar work exists");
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
      { item: "Technician", supplier: "Internal", cat: "Labor", cost: 4000, provenance: estimated() },
      { item: "Cas9", supplier: "supplier not resolved", cat: "Reagents", cost: 800, provenance: estimated() },
      { item: "Tips", supplier: "supplier not resolved", cat: "Consumables", cost: 40, provenance: estimated() },
    ];
    expect(pickCatalogueTarget(budget)?.item).toBe("Cas9");
  });

  it("skips greenhouse access when choosing a catalogue target", () => {
    const budget: BudgetItem[] = [
      {
        item: "Greenhouse space and irrigation system",
        supplier: "supplier not resolved",
        cat: "Infrastructure",
        cost: 500,
        provenance: estimated(),
      },
      {
        item: "Hygromycin B",
        supplier: "supplier not resolved",
        cat: "Reagents",
        cost: 30,
        provenance: estimated(),
      },
    ];
    expect(pickCatalogueTarget(budget)?.item).toBe("Hygromycin B");
  });

  it("adds protocol quantities the budget omitted", () => {
    const filled = fillImpliedBudgetItems(
      ["Cas9 nuclease"],
      [{ item: "Tips", supplier: "supplier not resolved", cat: "Consumables", cost: 40, provenance: estimated() }],
    );
    expect(filled.some((item) => item.item === "Cas9 nuclease")).toBe(true);
    expect(filled.every((item) => item.provenance.kind === "estimated" || item.provenance.kind === "sourced")).toBe(
      true,
    );
  });
});

describe("budget range", () => {
  it("widens the total when any line is estimated", () => {
    const range = budgetRange([
      { item: "A", supplier: "supplier not resolved", cat: "Reagents", cost: 100, provenance: estimated() },
      { item: "B", supplier: "Sigma-Aldrich", cat: "Reagents", cost: 200, provenance: sourced("https://example.org") },
    ]);
    expect(range.hasEstimates).toBe(true);
    expect(range.low).toBe(270);
    expect(range.high).toBe(345);
    expect(range.point).toBe(300);
  });

  it("keeps a point total when every line is sourced", () => {
    const range = budgetRange([
      { item: "A", supplier: "Sigma-Aldrich", cat: "Reagents", cost: 100, provenance: sourced("https://a.example") },
    ]);
    expect(range.hasEstimates).toBe(false);
    expect(range.low).toBe(100);
    expect(range.high).toBe(100);
  });
});
