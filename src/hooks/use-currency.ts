import { useCallback, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BASE_CURRENCY,
  FALLBACK_RATE_TABLE,
  convertFromBase,
  fetchRateTable,
  formatMoney,
  type RateTable,
} from "@/lib/currency";

export interface UseCurrencyResult {
  currency: string;
  setCurrency: (code: string) => void;
  table: RateTable;
  rate: number;
  isLoading: boolean;
  /** Converts a base-currency (GBP) amount into the selected currency. */
  convert: (baseAmount: number) => number;
  /** Converts and formats a base-currency amount for display. */
  format: (baseAmount: number) => string;
}

const ONE_HOUR = 60 * 60 * 1000;

export function useCurrency(initial: string = BASE_CURRENCY): UseCurrencyResult {
  const [currency, setCurrency] = useState(initial);

  const { data, isLoading } = useQuery({
    queryKey: ["exchange-rates", BASE_CURRENCY],
    queryFn: ({ signal }) => fetchRateTable(signal),
    staleTime: ONE_HOUR,
    retry: 1,
  });

  const table = data ?? FALLBACK_RATE_TABLE;

  const convert = useCallback(
    (baseAmount: number) => convertFromBase(baseAmount, currency, table),
    [currency, table],
  );

  const format = useCallback(
    (baseAmount: number) => formatMoney(convertFromBase(baseAmount, currency, table), currency),
    [currency, table],
  );

  return {
    currency,
    setCurrency,
    table,
    rate: table.rates[currency] ?? 1,
    isLoading,
    convert,
    format,
  };
}
