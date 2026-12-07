/**
 * Strips stray citation tokens (e.g. "cite:4", "[cite: 4]", "(cite:1, 2)")
 * that can appear in NOS Performance Criteria / Learning Objective strings
 * returned by the backend catalogue.
 */
export function cleanPerformanceCriteriaText(
  text?: string | null,
): string {
  if (!text) return "";
  return text
    .replace(/\s*[\[(]?\s*cite\s*:\s*[\d,\s-]+[\])]?\s*/gi, " ")
    .replace(/\s+([.,;:!?])/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}
