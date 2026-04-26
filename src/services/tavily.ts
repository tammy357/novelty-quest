import { fetchResearchBundle } from "@/lib/api/research";

export async function searchLiterature(hypothesis: string) {
  const bundle = await fetchResearchBundle({ hypothesis });
  return bundle.papers;
}