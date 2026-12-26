import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { NoveltySignal } from "@/components/dashboard/NoveltySignal";
import { getNoveltyVerdict } from "@/lib/novelty";
import {
  buildNoveltyRationale,
  containsFindingClaim,
  deriveNoveltyVerdict,
  noveltyDecision,
  rationaleHasFindingClaim,
  rationaleTemplateText,
} from "@/lib/novelty-verdict";
import { dedupePapers } from "@/lib/dedupe-papers";
import { dedupeIndexed, partitionEvidence, scoreIndexed, summariseNovelty } from "@/lib/evidence";
import { literatureOverlap } from "@/lib/novelty-score";
import { attachVerdicts, type PaperPriorVerdict } from "@/lib/prior-verdicts";
import {
  crossrefUserAgent,
  crossrefWorkUrl,
  extractDoi,
  parseCrossrefWork,
  retryDelayMs,
  shouldRetryStatus,
  type RegistryRecord,
} from "@/lib/registry";
import type { EvidencePaper, NoveltyLabel } from "@/types/research";

const ALL_VERDICTS: NoveltyLabel[] = [
  "Prior art exists",
  "Close prior art exists",
  "Adjacent work exists",
  "No overlapping work retrieved",
];

const row = (over: Partial<EvidencePaper> = {}): EvidencePaper => ({
  title: "A designed protein",
  url: "https://doi.org/10.1000/a",
  tier: "peer-reviewed",
  priorVerdict: "no",
  ...over,
});

describe("derived novelty verdict", () => {
  it("maps the best row's tag count to exactly one of four strings", () => {
    expect(deriveNoveltyVerdict([row({ sameIntervention: true, sameSystem: true, sameEndpoint: true })])).toBe(
      "Prior art exists",
    );
    expect(deriveNoveltyVerdict([row(), row({ sameSystem: true, sameEndpoint: true })])).toBe(
      "Close prior art exists",
    );
    expect(deriveNoveltyVerdict([row({ sameEndpoint: true })])).toBe("Adjacent work exists");
    expect(deriveNoveltyVerdict([row(), row()])).toBe("No overlapping work retrieved");
    expect(deriveNoveltyVerdict([])).toBe("No overlapping work retrieved");
  });

  it("fills the rationale template from tags and registry metadata only", () => {
    const papers = [
      row({ title: "Metal-free scaffold", sameSystem: true }),
      row({
        title: "Cobalt binding by a designed helical bundle.",
        firstAuthor: "Okafor",
        year: 2024,
        sameIntervention: true,
        sameEndpoint: true,
      }),
    ];
    expect(buildNoveltyRationale(papers)).toBe(
      "Close prior art exists. 2 indexed sources share at least one of intervention, system or endpoint with this hypothesis. " +
        "The closest is Cobalt binding by a designed helical bundle (Okafor 2024), which shares intervention and endpoint but not system. " +
        "No retrieved source was verified as testing all three.",
    );
  });

  it("omits the 'not verified' clause only when a row is 3 of 3", () => {
    const exact = buildNoveltyRationale([
      row({ firstAuthor: "Kim", year: 2023, sameIntervention: true, sameSystem: true, sameEndpoint: true }),
    ]);
    expect(exact).toContain("which shares intervention, system and endpoint.");
    expect(exact).not.toContain("No retrieved source was verified");
    expect(buildNoveltyRationale([])).toBe(
      "No overlapping work retrieved. 0 indexed sources share at least one of intervention, system or endpoint with this hypothesis. No retrieved source was verified as testing all three.",
    );
  });

  it("keeps every §02 string free of finding claims", () => {
    const samples: EvidencePaper[][] = [
      [],
      [row({ sameEndpoint: true })],
      [row({ sameSystem: true, sameEndpoint: true })],
      [row({ sameIntervention: true, sameSystem: true, sameEndpoint: true })],
    ];
    for (const papers of samples) {
      expect(rationaleHasFindingClaim(papers)).toBe(false);
      expect(containsFindingClaim(noveltyDecision(papers).rule)).toBe(false);
    }
    for (const label of ALL_VERDICTS) {
      const verdict = getNoveltyVerdict(label);
      expect(containsFindingClaim(verdict.recommendation)).toBe(false);
      expect(containsFindingClaim(verdict.searchNote ?? "")).toBe(false);
      expect(verdict.label).toBe(label);
    }
    expect(containsFindingClaim("Lampinen 2026 reports a Co2+ effect")).toBe(true);
    expect(containsFindingClaim("it does not test nanoDSF")).toBe(true);
  });

  it("judges only template text, so a registry title containing a banned word cannot trip the guard", () => {
    const papers = [
      row({
        title: "Cobalt shows a stabilising effect that was not observed with zinc",
        firstAuthor: "Reports",
        year: 2021,
        sameSystem: true,
      }),
    ];
    expect(buildNoveltyRationale(papers)).toContain("Cobalt shows a stabilising effect");
    expect(rationaleTemplateText(papers)).not.toContain("Cobalt");
    expect(rationaleTemplateText(papers)).toContain("{title} ({first_author} {year})");
    expect(rationaleHasFindingClaim(papers)).toBe(false);
  });
});

describe("badge tone", () => {
  it("signals search confidence, not desirability: only an empty result is flagged", () => {
    for (const label of ALL_VERDICTS.filter((l) => l !== "No overlapping work retrieved")) {
      expect(getNoveltyVerdict(label).status).toBe("neutral");
      expect(getNoveltyVerdict(label).searchNote).toBeUndefined();
    }
    const empty = getNoveltyVerdict("No overlapping work retrieved");
    expect(empty.status).toBe("low-confidence");
    expect(empty.searchNote).toMatch(/widen the query/i);
    expect(empty.recommendation).not.toMatch(/proceed/i);
  });
});

describe("registry metadata", () => {
  it("pulls the DOI out of bioRxiv and publisher URLs", () => {
    expect(extractDoi("https://www.biorxiv.org/content/10.1101/2025.06.01.657000v2.full")).toBe(
      "10.1101/2025.06.01.657000",
    );
    expect(extractDoi("https://doi.org/10.1021/jacs.6c01234")).toBe("10.1021/jacs.6c01234");
    expect(extractDoi("https://www.nanotempertech.com/nanodsf/")).toBeUndefined();
  });

  it("strips the version suffix under bioRxiv's newer DOI prefix", () => {
    // Live search hit that defeated deduplication: the suffix stayed on the
    // DOI, Crossref returned nothing, and the row kept no title or author to
    // match its journal version against.
    expect(
      extractDoi("https://www.biorxiv.org/content/10.64898/2026.04.07.716910v3.full-text"),
    ).toBe("10.64898/2026.04.07.716910");
    expect(extractDoi("https://www.medrxiv.org/content/10.64898/2026.01.02.300001v1")).toBe(
      "10.64898/2026.01.02.300001",
    );
  });

  it("keeps a version that is part of the DOI itself", () => {
    expect(extractDoi("https://doi.org/10.26434/chemrxiv.15011459/v1")).toBe(
      "10.26434/chemrxiv.15011459/v1",
    );
  });

  it("retries the statuses Crossref throttles with, and nothing else", () => {
    // A five-row batch came back 429 on almost every first attempt, which is
    // what left rows unresolved and undeduplicated.
    expect(shouldRetryStatus(429)).toBe(true);
    expect(shouldRetryStatus(503)).toBe(true);
    expect(shouldRetryStatus(404)).toBe(false);
    expect(shouldRetryStatus(200)).toBe(false);
  });

  it("honours Retry-After, and backs off without it", () => {
    expect(retryDelayMs("1", 0)).toBe(1000);
    expect(retryDelayMs("90", 0)).toBe(2000); // capped
    expect(retryDelayMs(null, 0)).toBe(500);
    expect(retryDelayMs(null, 1)).toBe(1000);
  });

  it("identifies the client, with a contact when one is configured", () => {
    expect(crossrefUserAgent()).toContain("novelty-quest/0.4");
    expect(crossrefUserAgent()).not.toContain("mailto:");
    expect(crossrefUserAgent("someone@example.org")).toContain("mailto:someone@example.org");
  });

  it("leaves the DOI separator literal in the Crossref request", () => {
    // Crossref 404s on a percent-encoded slash, which left every DOI lookup
    // falling through to the title search and preprint pairs undeduplicated.
    expect(crossrefWorkUrl("10.64898/2026.04.07.716910")).toBe(
      "https://api.crossref.org/works/10.64898/2026.04.07.716910",
    );
    expect(crossrefWorkUrl("10.26434/chemrxiv.15011459/v1")).toBe(
      "https://api.crossref.org/works/10.26434/chemrxiv.15011459/v1",
    );
    expect(crossrefWorkUrl("10.1002/pro 70800")).toContain("pro%2070800");
  });

  it("reads first-author surname, year, and preprint links from a Crossref work", () => {
    const record = parseCrossrefWork({
      DOI: "10.1038/S41467-026-01234-5",
      title: ["Cobalt-responsive stability in de novo acidic proteins"],
      author: [
        { given: "Aino", family: "Lampinen", sequence: "first" },
        { given: "B", family: "Second", sequence: "additional" },
      ],
      published: { "date-parts": [[2026, 3]] },
      type: "journal-article",
      relation: { "has-preprint": [{ "id-type": "doi", id: "10.1101/2025.06.01.657000" }] },
    });
    expect(record).toEqual({
      doi: "10.1038/s41467-026-01234-5",
      title: "Cobalt-responsive stability in de novo acidic proteins",
      firstAuthor: "Lampinen",
      year: 2026,
      isPreprint: false,
      relatedDois: ["10.1101/2025.06.01.657000"],
    });
  });
});

describe("dedupe before scoring", () => {
  it("collapses on normalised title plus first-author surname when DOIs differ", () => {
    const deduped = dedupePapers([
      row({ title: "Metal Binding: In Designed Proteins", firstAuthor: "Lampinen", doi: "10.1/j", score: 0.5 }),
      row({
        title: "Metal binding in designed proteins",
        firstAuthor: "lampinen",
        doi: "10.1101/p",
        tier: "preprint",
        url: "https://www.biorxiv.org/content/10.1101/p",
        score: 0.9,
      }),
    ]);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].tier).toBe("peer-reviewed");
    expect(deduped[0].alsoOn).toBe("bioRxiv");
  });

  it("does not merge different works that share a title but not an author", () => {
    expect(
      dedupePapers([row({ firstAuthor: "Lampinen" }), row({ firstAuthor: "Okafor", doi: "10.1/b" })]),
    ).toHaveLength(2);
  });
});

describe("acceptance: Co2+ nanoDSF hypothesis", () => {
  const hypothesis =
    "Co2+ raises the melting temperature of de novo designed acidic proteins by at least 1 °C as measured by nanoDSF, concentration-dependently across 0 to 500 µM, while isosteric Asp-to-Asn and Glu-to-Gln variants of the designed coordinating face show no shift.";

  const lampinenJournal = "https://www.nature.com/articles/s41467-026-01234-5";
  const lampinenPreprint = "https://www.biorxiv.org/content/10.1101/2025.06.01.657000v2.full";
  const okafor = "https://pubs.acs.org/doi/10.1021/jacs.4c05555";
  const chen = "https://www.biorxiv.org/content/10.1101/2025.11.20.689001v1";

  const hits = [
    { title: "nanoDSF | Label-free thermal unfolding - NanoTemper", url: "https://nanotempertech.com/nanodsf/", score: 0.81, content: "nanoDSF measures intrinsic tryptophan fluorescence to determine melting temperature Tm." },
    { title: "Cobalt-responsive stability in de novo acidic proteins | bioRxiv", url: lampinenPreprint, score: 0.78, content: "De novo designed acidic proteins and divalent cobalt; thermal stability by nanoDSF." },
    { title: "Cobalt-responsive stability in de novo acidic proteins | Nature Communications", url: lampinenJournal, score: 0.76, content: "De novo designed acidic proteins and divalent cobalt; thermal stability by nanoDSF." },
    { title: "Prometheus Panta nanoDSF - Unchained Labs", url: "https://www.unchainedlabs.com/prometheus/", score: 0.7, content: "Melting temperature and aggregation by nanoDSF." },
    { title: "Differential scanning fluorimetry standard practice", url: "https://www.astm.org/e2867.html", score: 0.62, content: "Standard practice for thermal analysis." },
    { title: "Engineered metal sites in helical bundles", url: okafor, score: 0.6, content: "Co2+ coordination by designed carboxylate faces." },
    { title: "Tycho NT.6 thermal shift - NanoTemper", url: "https://nanotempertech.com/tycho/", score: 0.58, content: "Inflection temperature with nanoDSF optics." },
    { title: "Charge-patterned de novo proteins", url: chen, score: 0.5, content: "Acidic de novo designed proteins and stability." },
  ];

  const records: Record<string, RegistryRecord> = {
    [lampinenJournal]: {
      doi: "10.1038/s41467-026-01234-5",
      title: "Cobalt-responsive stability in de novo acidic proteins",
      firstAuthor: "Lampinen",
      year: 2026,
      isPreprint: false,
      relatedDois: ["10.1101/2025.06.01.657000"],
    },
    [lampinenPreprint]: {
      doi: "10.1101/2025.06.01.657000",
      title: "Cobalt-responsive stability in de novo acidic proteins",
      firstAuthor: "Lampinen",
      year: 2025,
      isPreprint: true,
      relatedDois: [],
    },
    [okafor]: {
      doi: "10.1021/jacs.4c05555",
      title: "Engineered metal sites in helical bundles",
      firstAuthor: "Okafor",
      year: 2024,
      isPreprint: false,
      relatedDois: [],
    },
  };

  const judged: Record<string, Pick<PaperPriorVerdict, "sameIntervention" | "sameSystem" | "sameEndpoint">> = {
    [lampinenJournal]: { sameIntervention: false, sameSystem: true, sameEndpoint: false },
    [okafor]: { sameIntervention: true, sameSystem: false, sameEndpoint: false },
    [chen]: { sameIntervention: false, sameSystem: true, sameEndpoint: false },
  };

  const { indexed, methodBackground } = partitionEvidence(hits);
  const deduped = dedupeIndexed(
    indexed,
    indexed.map((hit) => records[hit.url]),
  );
  const papers = attachVerdicts(
    deduped,
    deduped.map((paper) => ({ url: paper.url, title: paper.title, ...judged[paper.url] })),
  );
  const contentByUrl = new Map(hits.map((hit) => [hit.url, hit.content]));
  const { overlap } = scoreIndexed(hypothesis, papers, contentByUrl);
  const novelty = summariseNovelty(papers);

  it("a. badge string and rationale verdict are character-identical", () => {
    const badge = getNoveltyVerdict(novelty.label).label;
    expect(badge).toBe("Adjacent work exists");
    expect(novelty.rationale.startsWith(`${badge}.`)).toBe(true);
    for (const other of ALL_VERDICTS.filter((label) => label !== badge)) {
      expect(novelty.rationale).not.toContain(other);
    }
  });

  it("b. rationale matches none of the banned verbs", () => {
    expect(rationaleHasFindingClaim(papers)).toBe(false);
    expect(containsFindingClaim(novelty.rationale)).toBe(false);
    expect(novelty.rationale).toBe(
      "Adjacent work exists. 3 indexed sources share at least one of intervention, system or endpoint with this hypothesis. " +
        "The closest is Cobalt-responsive stability in de novo acidic proteins (Lampinen 2026), which shares system but not intervention and endpoint. " +
        "No retrieved source was verified as testing all three.",
    );
  });

  it("c. Lampinen 2026 appears exactly once, as the peer-reviewed record also on bioRxiv", () => {
    const lampinen = papers.filter((paper) => paper.firstAuthor === "Lampinen");
    expect(lampinen).toHaveLength(1);
    expect(lampinen[0]).toMatchObject({ url: lampinenJournal, year: 2026, alsoOn: "bioRxiv" });
  });

  it("d. prior works indexed reads 3, not 8", () => {
    expect(hits).toHaveLength(8);
    expect(papers).toHaveLength(3);
  });

  it("e. the four nanoDSF vendor and standards pages are method background, outside the score", () => {
    expect(methodBackground.map((paper) => paper.url).sort()).toEqual(
      [
        "https://nanotempertech.com/nanodsf/",
        "https://nanotempertech.com/tycho/",
        "https://www.astm.org/e2867.html",
        "https://www.unchainedlabs.com/prometheus/",
      ].sort(),
    );
    expect(papers.some((paper) => methodBackground.some((bg) => bg.url === paper.url))).toBe(false);
    const scored = papers.map((paper) => ({ ...paper, content: contentByUrl.get(paper.url) }));
    expect(overlap).toBe(literatureOverlap(hypothesis, scored));
    const withDuplicate = [...scored, { ...scored[0], url: lampinenPreprint }];
    expect(overlap).toBeLessThan(literatureOverlap(hypothesis, withDuplicate));
  });

  it("renders one verdict, the count of 3, and a separate Method background block", () => {
    render(
      <NoveltySignal
        label={novelty.label}
        noveltyRule={novelty.rule}
        overlap={overlap}
        papers={papers}
        methodBackground={methodBackground}
        hypothesis={hypothesis}
        rationale={novelty.rationale}
      />,
    );
    const badges = screen.getAllByText("Adjacent work exists");
    expect(badges.length).toBeGreaterThan(0);
    expect(screen.getByText(novelty.rationale)).toBeInTheDocument();
    expect(screen.getByText("Prior works indexed").parentElement?.parentElement).toHaveTextContent("3");
    expect(screen.getAllByRole("link", { name: /Cobalt-responsive stability/ })).toHaveLength(1);
    const background = screen.getByText("Method background").parentElement as HTMLElement;
    expect(within(background).getAllByRole("link")).toHaveLength(4);
    const section = document.querySelector("section") as HTMLElement;
    for (const label of ALL_VERDICTS.filter((l) => l !== "Adjacent work exists")) {
      expect(section).not.toHaveTextContent(label);
    }
  });
});

describe("deduplication without registry metadata", () => {
  const WILEY =
    "Global analysis of thermal and chemical denaturation using <scp>CheMelt</scp> : Thermodynamic dissection of highly thermostable de novo designed proteins";
  const BIORXIV =
    "Global analysis of thermal and chemical denaturation using CheMelt: Thermodynamic dissection of highly thermostable de novo designed proteins";

  it("collapses a preprint beside its journal version when Crossref refused the lookup", () => {
    // The live failure: the bioRxiv row came back throttled, so it had no DOI
    // relation and no author, and sat in the list as a second Lampinen entry.
    const out = dedupePapers([
      { title: WILEY, url: "https://onlinelibrary.wiley.com/doi/10.1002/pro.70800", tier: "peer-reviewed", doi: "10.1002/pro.70800", firstAuthor: "Lampinen", year: 2026 },
      { title: BIORXIV, url: "https://www.biorxiv.org/content/10.64898/2026.04.07.716910v3.full-text", tier: "preprint" },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].tier).toBe("peer-reviewed");
    expect(out[0].alsoOn).toBe("bioRxiv");
  });

  it("does not merge short titles that happen to match", () => {
    const out = dedupePapers([
      { title: "Supplementary material", url: "https://example.org/a", tier: "peer-reviewed" },
      { title: "Supplementary material", url: "https://example.org/b", tier: "peer-reviewed" },
    ]);
    expect(out).toHaveLength(2);
  });
});
