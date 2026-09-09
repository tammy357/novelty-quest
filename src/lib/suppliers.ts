export interface SupplierLink {
  url: string;
  /** Hostname shown to the user so it is obvious where the link goes. */
  host: string;
  /** True when the link lands on the named supplier's own catalogue. */
  isDirect: boolean;
}

type SearchUrlBuilder = (query: string) => string;

interface SupplierEntry {
  /** Substrings matched against the normalised supplier name. */
  aliases: string[];
  host: string;
  search: SearchUrlBuilder;
}

const CATALOGUES: SupplierEntry[] = [
  {
    aliases: ["sigma aldrich", "sigmaaldrich", "sigma", "merck", "millipore"],
    host: "sigmaaldrich.com",
    search: (q) => `https://www.sigmaaldrich.com/GB/en/search/${encodeURIComponent(q)}?focus=products&type=product`,
  },
  {
    aliases: ["thermo fisher", "thermofisher", "thermo scientific", "thermo", "alfa aesar", "invitrogen", "applied biosystems"],
    host: "thermofisher.com",
    search: (q) => `https://www.thermofisher.com/search/results?query=${encodeURIComponent(q)}&focusarea=Search%20All`,
  },
  {
    aliases: ["fisher scientific", "fishersci", "fisher"],
    host: "fishersci.co.uk",
    search: (q) => `https://www.fishersci.co.uk/uk/en/catalog/search/products?keyword=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["vwr", "avantor"],
    host: "uk.vwr.com",
    search: (q) => `https://uk.vwr.com/store/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["cole parmer", "coleparmer"],
    host: "coleparmer.co.uk",
    search: (q) => `https://www.coleparmer.co.uk/search?keyword=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["agilent"],
    host: "agilent.com",
    search: (q) => `https://www.agilent.com/search/?Ntt=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["bio rad", "biorad"],
    host: "bio-rad.com",
    search: (q) => `https://www.bio-rad.com/en-uk/search?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["new england biolabs", "neb"],
    host: "neb.com",
    search: (q) => `https://www.neb.com/en-gb/search#q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["qiagen"],
    host: "qiagen.com",
    search: (q) => `https://www.qiagen.com/us/search?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["promega"],
    host: "promega.com",
    search: (q) => `https://www.promega.co.uk/search/?searchTerm=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["eppendorf"],
    host: "eppendorf.com",
    search: (q) => `https://www.eppendorf.com/gb-en/search/?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["corning"],
    host: "corning.com",
    search: (q) => `https://ecatalog.corning.com/life-sciences/b2c/UK/en/search/?text=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["abcam"],
    host: "abcam.com",
    search: (q) => `https://www.abcam.com/en-gb/search?keywords=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["shimadzu"],
    host: "shimadzu.com",
    search: (q) => `https://www.shimadzu.com/search.html?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["bruker"],
    host: "bruker.com",
    search: (q) => `https://www.bruker.com/en/search-results.html?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["perkinelmer", "perkin elmer", "revvity"],
    host: "perkinelmer.com",
    search: (q) => `https://www.perkinelmer.com/uk/searchresult?searchName=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["waters"],
    host: "waters.com",
    search: (q) => `https://www.waters.com/nextgen/gb/en/search.html?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["restek"],
    host: "restek.com",
    search: (q) => `https://www.restek.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["oxford instruments"],
    host: "oxinst.com",
    search: (q) => `https://www.oxinst.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["rs components", "rs pro"],
    host: "uk.rs-online.com",
    search: (q) => `https://uk.rs-online.com/web/c/?searchTerm=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["fluorochem"],
    host: "fluorochem.co.uk",
    search: (q) => `https://www.fluorochem.co.uk/Search?searchTerm=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["tci", "tokyo chemical"],
    host: "tcichemicals.com",
    search: (q) => `https://www.tcichemicals.com/GB/en/search/?text=${encodeURIComponent(q)}`,
  },
  {
    aliases: ["strem"],
    host: "strem.com",
    search: (q) => `https://www.strem.com/catalog/search/${encodeURIComponent(q)}`,
  },
];

/**
 * Supplier names that describe an internal cost centre rather than a vendor.
 * Linking these to a shop would be misleading, so they get no link.
 */
const NON_COMMERCIAL = [
  "internal",
  "in house",
  "inhouse",
  "university",
  "institution",
  "institutional",
  "core facility",
  "core lab",
  "department",
  "faculty",
  "own lab",
  "host lab",
  "collaborator",
  "n/a",
  "na",
  "none",
  "tbd",
  "various",
  "misc",
];

function normalise(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9/ ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isInternalCostCentreName(value: string): boolean {
  const normalisedSupplier = normalise(value ?? "");
  if (!normalisedSupplier) return false;
  return NON_COMMERCIAL.some((token) => {
    if (token.length <= 3 || token.includes("/")) {
      return normalisedSupplier === token || normalisedSupplier.split(" ").includes(token);
    }
    return normalisedSupplier === token || normalisedSupplier.includes(token);
  });
}

export function isInternalCostCentre(supplier: string): boolean {
  return isInternalCostCentreName(supplier);
}

/**
 * Resolves a budget line to somewhere the reader can actually buy the item.
 * Known vendors resolve to their own catalogue search; anything else falls back
 * to a web search scoped to the supplier name. Product URLs are never invented,
 * because a hallucinated catalogue number is worse than no link at all.
 */
export function resolveSupplierLink(item: string, supplier: string): SupplierLink | null {
  const normalisedSupplier = normalise(supplier ?? "");
  if (!normalisedSupplier) return null;

  if (isInternalCostCentreName(supplier)) {
    return null;
  }

  const query = item?.trim() || supplier;

  const match = CATALOGUES.find((entry) =>
    entry.aliases.some((alias) => normalisedSupplier.includes(alias)),
  );

  if (match) {
    return { url: match.search(query), host: match.host, isDirect: true };
  }

  return {
    url: `https://www.google.com/search?q=${encodeURIComponent(`${query} ${supplier} buy`)}`,
    host: "google.com",
    isDirect: false,
  };
}
