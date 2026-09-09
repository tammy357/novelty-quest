export const BASE_CURRENCY = "GBP";

export interface CurrencyMeta {
  code: string;
  label: string;
  /** Locale used for symbol placement and digit grouping. */
  locale: string;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: "GBP", label: "British Pound", locale: "en-GB" },
  { code: "USD", label: "US Dollar", locale: "en-US" },
  { code: "EUR", label: "Euro", locale: "de-DE" },
  { code: "CHF", label: "Swiss Franc", locale: "de-CH" },
  { code: "SEK", label: "Swedish Krona", locale: "sv-SE" },
  { code: "NOK", label: "Norwegian Krone", locale: "nb-NO" },
  { code: "DKK", label: "Danish Krone", locale: "da-DK" },
  { code: "PLN", label: "Polish Zloty", locale: "pl-PL" },
  { code: "CZK", label: "Czech Koruna", locale: "cs-CZ" },
  { code: "CAD", label: "Canadian Dollar", locale: "en-CA" },
  { code: "AUD", label: "Australian Dollar", locale: "en-AU" },
  { code: "NZD", label: "New Zealand Dollar", locale: "en-NZ" },
  { code: "JPY", label: "Japanese Yen", locale: "ja-JP" },
  { code: "CNY", label: "Chinese Yuan", locale: "zh-CN" },
  { code: "HKD", label: "Hong Kong Dollar", locale: "zh-HK" },
  { code: "SGD", label: "Singapore Dollar", locale: "en-SG" },
  { code: "KRW", label: "South Korean Won", locale: "ko-KR" },
  { code: "INR", label: "Indian Rupee", locale: "en-IN" },
  { code: "ILS", label: "Israeli Shekel", locale: "he-IL" },
  { code: "ZAR", label: "South African Rand", locale: "en-ZA" },
  { code: "BRL", label: "Brazilian Real", locale: "pt-BR" },
  { code: "MXN", label: "Mexican Peso", locale: "es-MX" },
  { code: "TRY", label: "Turkish Lira", locale: "tr-TR" },
];

const CURRENCY_BY_CODE = new Map(CURRENCIES.map((c) => [c.code, c]));

/**
 * Approximate GBP-based rates used only when the live rates endpoint is
 * unreachable, so budgets still convert offline. Flagged as stale in the UI.
 */
export const FALLBACK_RATES: Record<string, number> = {
  GBP: 1,
  USD: 1.36,
  EUR: 1.17,
  CHF: 1.09,
  SEK: 12.9,
  NOK: 13.6,
  DKK: 8.72,
  PLN: 4.96,
  CZK: 28.4,
  CAD: 1.86,
  AUD: 2.05,
  NZD: 2.24,
  JPY: 201,
  CNY: 9.7,
  HKD: 10.6,
  SGD: 1.75,
  KRW: 1830,
  INR: 118,
  ILS: 4.5,
  ZAR: 24.5,
  BRL: 7.3,
  MXN: 24.6,
  TRY: 55.5,
};

export interface RateTable {
  base: string;
  rates: Record<string, number>;
  /** ECB reference date reported by the provider, or null when offline. */
  date: string | null;
  isLive: boolean;
}

const RATES_ENDPOINT = "https://api.frankfurter.dev/v1/latest";

export const FALLBACK_RATE_TABLE: RateTable = {
  base: BASE_CURRENCY,
  rates: FALLBACK_RATES,
  date: null,
  isLive: false,
};

export async function fetchRateTable(signal?: AbortSignal): Promise<RateTable> {
  const symbols = CURRENCIES.map((c) => c.code)
    .filter((code) => code !== BASE_CURRENCY)
    .join(",");

  const response = await fetch(
    `${RATES_ENDPOINT}?base=${BASE_CURRENCY}&symbols=${symbols}`,
    { signal },
  );

  if (!response.ok) {
    throw new Error(`Exchange rate lookup failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    base?: string;
    date?: string;
    rates?: Record<string, number>;
  };

  if (!data.rates) {
    throw new Error("Exchange rate response contained no rates.");
  }

  return {
    base: data.base ?? BASE_CURRENCY,
    // The provider omits the base currency from its own rate table.
    rates: { ...data.rates, [BASE_CURRENCY]: 1 },
    date: data.date ?? null,
    isLive: true,
  };
}

export function convertFromBase(amount: number, currency: string, table: RateTable): number {
  const rate = table.rates[currency];
  if (!rate || !Number.isFinite(amount)) return amount;
  return amount * rate;
}

/** Inverse of convertFromBase: listed foreign-currency amount → GBP. */
export function convertToBase(amount: number, currency: string, table: RateTable): number {
  const rate = table.rates[currency];
  if (!rate || !Number.isFinite(amount) || rate === 0) return amount;
  return amount / rate;
}

/**
 * Budget figures are order-of-magnitude estimates, so they are rendered without
 * minor units to avoid implying more precision than the model can offer.
 */
export function formatMoney(amount: number, currency: string): string {
  const meta = CURRENCY_BY_CODE.get(currency);
  try {
    return new Intl.NumberFormat(meta?.locale ?? "en-GB", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString()}`;
  }
}

/** Catalogue-listed figure with minor units and the listed currency. */
export function formatListedMoney(amount: number, currency: string): string {
  const meta = CURRENCY_BY_CODE.get(currency);
  try {
    return new Intl.NumberFormat(meta?.locale ?? "en-GB", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export function currencyLabel(code: string): string {
  return CURRENCY_BY_CODE.get(code)?.label ?? code;
}
