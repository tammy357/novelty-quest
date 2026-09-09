import { FALLBACK_RATE_TABLE, convertToBase } from "./currency";

export interface ProductExtract {
  listedPrice?: number;
  listedCurrency?: string;
  packSize?: string;
  shipDate?: string;
  leadWeeks?: number;
  leadLabel?: string;
  inStock?: boolean;
}

const PACK_RE =
  /(\d+(?:\.\d+)?(?:\s*[×x]\s*\d+(?:\.\d+)?)?\s*(?:µg|ug|μg|mg|g|kg|mL|ml|µL|μL|uL|L|reactions?|rxns?))\b/i;

const SKIP_PRICE_CONTEXT =
  /\b(from|starting at|as low as|over|under|more than|less than|orders? totaling|free shipping|save|up to|list price from)\b/i;

/**
 * Parse a fetched product page for listed price, pack size, and availability.
 * Price is only treated as listed when both a currency amount and a pack size
 * appear on the page — a bare unit price is not enough.
 */
export function parseProductPage(text: string, now = new Date()): ProductExtract {
  const packSize = matchPackSize(text);
  const price = matchListedPrice(text, packSize);
  const availability = matchAvailability(text, now);

  const extract: ProductExtract = {};
  if (packSize) extract.packSize = packSize;
  if (price) {
    extract.listedPrice = price.amount;
    extract.listedCurrency = price.currency;
  }
  if (availability) {
    extract.shipDate = availability.shipDate;
    extract.leadWeeks = availability.leadWeeks;
    extract.leadLabel = availability.leadLabel;
    extract.inStock = availability.inStock;
  }
  return extract;
}

export function listedPriceIsSourced(extract: ProductExtract | undefined): boolean {
  if (!extract) return false;
  return (
    typeof extract.listedPrice === "number" &&
    Number.isFinite(extract.listedPrice) &&
    Boolean(extract.listedCurrency) &&
    Boolean(extract.packSize)
  );
}

/** Convert a listed catalogue price into the GBP cost used for budget totals. */
export function listedPriceToGbp(amount: number, currency: string): number {
  const gbp = convertToBase(amount, currency, FALLBACK_RATE_TABLE);
  return Number.isFinite(gbp) ? Math.round(gbp) : Math.round(amount);
}

function matchPackSize(text: string): string | undefined {
  const vial =
    /(?:packaging[:\s]+)?vial of\s+(\d+(?:\.\d+)?\s*(?:µg|ug|μg|mg|µL|μL|uL|mL|ml))/i.exec(text);
  if (vial) return normalisePack(vial[1]);
  const labelled =
    /(?:pack(?:\s*size)?|size|quantity)\s*[:.]?\s*(\d+(?:\.\d+)?\s*(?:µg|ug|μg|mg|g|kg|mL|ml|µL|μL|uL|L|reactions?|rxns?))/i.exec(
      text,
    );
  if (labelled) return normalisePack(labelled[1]);
  const bare = PACK_RE.exec(text);
  return bare ? normalisePack(bare[1]) : undefined;
}

function normalisePack(value: string): string {
  return value.replace(/\s+/g, " ").replace(/\bug\b/i, "µg").replace(/μg/g, "µg").trim();
}

function matchListedPrice(text: string, packSize?: string): { amount: number; currency: string } | null {
  if (packSize) {
    for (const line of text.split(/\n+/)) {
      if (!line.toLowerCase().includes(packSize.toLowerCase()) && !sharesPackUnit(line, packSize)) {
        continue;
      }
      const onLine = pricesIn(line).filter((candidate) => !SKIP_PRICE_CONTEXT.test(prefix(line, candidate.index)));
      if (onLine.length > 0) {
        const gbp = onLine.find((c) => c.currency === "GBP");
        return gbp ?? onLine[0];
      }
    }
  }

  const candidates = pricesIn(text).filter((candidate) => !SKIP_PRICE_CONTEXT.test(prefix(text, candidate.index)));
  if (candidates.length === 0) return null;
  const gbp = candidates.find((c) => c.currency === "GBP");
  return gbp ?? candidates[0];
}

function sharesPackUnit(line: string, packSize: string): boolean {
  const unit = packSize.replace(/^[\d.\s×x]+/i, "").trim().toLowerCase();
  return unit.length > 2 && line.toLowerCase().includes(unit);
}

function prefix(text: string, index: number): string {
  return text.slice(Math.max(0, index - 40), index);
}

function pricesIn(text: string): Array<{ amount: number; currency: string; index: number }> {
  const candidates: Array<{ amount: number; currency: string; index: number }> = [];
  const patterns: Array<[RegExp, string]> = [
    [/(?:£|GBP\s*)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/gi, "GBP"],
    [/(?:\$|USD\s*)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/gi, "USD"],
    [/(?:€|EUR\s*)(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)/gi, "EUR"],
    [/(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)\s*(GBP|USD|EUR)\b/gi, ""],
  ];

  for (const [pattern, currency] of patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text)) !== null) {
      const amount = Number(match[1].replace(/,/g, ""));
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const resolved = currency || match[2]?.toUpperCase();
      if (!resolved) continue;
      candidates.push({ amount, currency: resolved, index: match.index });
    }
  }
  return candidates;
}

function matchAvailability(
  text: string,
  now: Date,
): { shipDate?: string; leadWeeks: number; leadLabel: string; inStock?: boolean } | null {
  if (/\bin stock\b/i.test(text) && !/out of stock/i.test(text)) {
    return {
      leadWeeks: 1,
      leadLabel: "In stock",
      inStock: true,
      shipDate: formatDisplayDate(now),
    };
  }

  const range =
    /(?:typically\s+)?ships?\s+within\s+(\d+)\s*[-–to]+\s*(\d+)\s*(week|day)/i.exec(text) ||
    /available\s+in\s+(\d+)\s*[-–to]+\s*(\d+)\s*(week|day)/i.exec(text);
  if (range) {
    const high = Number(range[2]);
    const unit = range[3].toLowerCase();
    const weeks = unit.startsWith("week") ? high : Math.max(1, Math.ceil(high / 7));
    return {
      leadWeeks: weeks,
      leadLabel: `Typically ships within ${range[1]}–${range[2]} ${range[3]}s`,
    };
  }

  const single =
    /(?:typically\s+)?ships?\s+within\s+(\d+)\s*(week|day)/i.exec(text) ||
    /lead\s*time[:\s]+(\d+)\s*(week|day)/i.exec(text);
  if (single) {
    const n = Number(single[1]);
    const unit = single[2].toLowerCase();
    const weeks = unit.startsWith("week") ? n : Math.max(1, Math.ceil(n / 7));
    return { leadWeeks: weeks, leadLabel: `Ships within ${n} ${single[2]}${n === 1 ? "" : "s"}` };
  }

  const dated =
    /(?:estimated to ship(?: on)?|ships? (?:on|by)|available (?:on|by)|dispatch(?:es)? (?:on|by))\s*:?\s*([A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?)/i.exec(
      text,
    );
  if (!dated) return null;

  const parsed = parseLooseDate(dated[1], now);
  if (!parsed) return null;
  const days = Math.ceil((parsed.getTime() - now.getTime()) / 86_400_000);
  const weeks = days <= 0 ? 1 : Math.max(1, Math.ceil(days / 7));
  const shipDate = formatDisplayDate(parsed);
  return {
    shipDate,
    leadWeeks: weeks,
    leadLabel: `Estimated to ship ${shipDate}`,
  };
}

export function parseLooseDate(raw: string, now = new Date()): Date | null {
  const cleaned = raw.replace(/(\d+)(st|nd|rd|th)/i, "$1").replace(/\s+/g, " ").trim();
  let parsed = Date.parse(cleaned);
  if (!Number.isFinite(parsed) && !/\d{4}/.test(cleaned)) {
    parsed = Date.parse(`${cleaned} ${now.getFullYear()}`);
  }
  if (!Number.isFinite(parsed)) return null;
  const date = new Date(parsed);
  if (!/\d{4}/.test(cleaned) && date.getTime() < now.getTime() - 86_400_000) {
    date.setFullYear(date.getFullYear() + 1);
  }
  return date;
}

export function formatDisplayDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export async function fetchProductPageText(url: string, apiKey: string): Promise<string | null> {
  const response = await fetch("https://api.tavily.com/extract", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      urls: [url],
      extract_depth: "advanced",
      format: "text",
    }),
  });

  if (!response.ok) return null;

  const data = (await response.json()) as {
    results?: Array<{ raw_content?: string; url?: string }>;
  };
  const text = data.results?.find((result) => result.raw_content)?.raw_content?.trim();
  return text || null;
}
