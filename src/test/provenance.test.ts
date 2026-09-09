import { describe, expect, it } from "vitest";
import {
  UNRESOLVED_SUPPLIER,
  coerceProvenance,
  sanitizeBudgetItem,
  stripCatalogueNumbers,
} from "@/lib/provenance";

const allowed = new Set(["https://pmc.ncbi.nlm.nih.gov/articles/PMC1"]);

describe("coerceProvenance", () => {
  it("rejects sourced claims that do not cite a retrieved URL", () => {
    const provenance = coerceProvenance(
      { kind: "sourced", url: "https://invented.example/paper" },
      allowed,
    );
    expect(provenance.kind).toBe("estimated");
    expect(provenance.assumption).toBeTruthy();
  });

  it("keeps sourced claims that cite a retrieved document", () => {
    const provenance = coerceProvenance(
      { kind: "sourced", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1" },
      allowed,
    );
    expect(provenance).toEqual({
      kind: "sourced",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1",
    });
  });
});

describe("sanitizeBudgetItem", () => {
  it("does not keep an invented vendor name on an estimate", () => {
    const item = sanitizeBudgetItem(
      "Trehalose cat. no. T9531",
      "Sigma-Aldrich",
      "Chemicals",
      250,
      { kind: "estimated" },
      allowed,
    );
    expect(item.supplier).toBe(UNRESOLVED_SUPPLIER);
    expect(item.item).toBe("Trehalose");
    expect(item.provenance.kind).toBe("estimated");
    expect(item.provenance.assumption).toMatch(/not a catalogue quotation/i);
    expect(item.fields.price.kind).toBe("estimated");
    expect(item.fields.supplier.kind).toBe("estimated");
  });

  it("keeps an internal cost centre on an estimate", () => {
    const item = sanitizeBudgetItem(
      "Technician time",
      "Internal",
      "Labor",
      2000,
      { kind: "estimated" },
      allowed,
    );
    expect(item.supplier).toBe("Internal");
    expect(item.provenance.kind).toBe("estimated");
  });

  it("strips placeholder vendor names", () => {
    const item = sanitizeBudgetItem(
      "PCR mix",
      "BioSup",
      "Reagents",
      80,
      { kind: "estimated" },
      allowed,
    );
    expect(item.supplier).toBe("supplier not resolved");
  });

  it("does not keep Integrated DNA Technologies on an estimate", () => {
    const item = sanitizeBudgetItem(
      "gRNA oligos",
      "Integrated DNA Technologies",
      "Reagents",
      120,
      { kind: "estimated" },
      allowed,
    );
    expect(item.supplier).toBe("supplier not resolved");
  });

  it("allows a sourced vendor only with a retrieved URL", () => {
    const item = sanitizeBudgetItem(
      "CRP antibody",
      "Vendor named in paper",
      "Reagents",
      400,
      { kind: "sourced", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1" },
      allowed,
    );
    expect(item.supplier).toBe("Vendor named in paper");
    expect(item.provenance.kind).toBe("sourced");
    expect(item.fields.supplier.kind).toBe("sourced");
    expect(item.fields.price.kind).toBe("estimated");
  });
});

describe("stripCatalogueNumbers", () => {
  it("removes SKU-like catalogue numbers", () => {
    expect(stripCatalogueNumbers("IgG SKU AB123")).toBe("IgG");
  });
});
