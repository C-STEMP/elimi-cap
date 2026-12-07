/**
 * Formats an event/induction location or address into a clean human-readable
 * string. Safely parses JSON-serialized address payloads (including nested or
 * double-encoded JSON) returned by the backend for physical events.
 */
export function formatEventLocation(location: unknown): string {
  if (location == null) return "";

  let value: unknown = location;

  // Unwrap JSON-encoded strings (guarding up to 2 levels for double-encoded payloads)
  for (let depth = 0; depth < 2 && typeof value === "string"; depth++) {
    const trimmed = value.trim();
    if (!trimmed) return "";
    const looksLikeJson =
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]")) ||
      (trimmed.startsWith('"') && trimmed.endsWith('"'));
    if (!looksLikeJson) {
      return trimmed;
    }
    try {
      value = JSON.parse(trimmed);
    } catch {
      return trimmed;
    }
  }

  if (typeof value === "string") {
    return value.trim();
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => formatEventLocation(item))
      .filter(Boolean)
      .join(", ");
  }

  if (typeof value === "object" && value !== null) {
    const obj = value as Record<string, unknown>;

    if (typeof obj.formattedAddress === "string" && obj.formattedAddress.trim()) {
      return obj.formattedAddress.trim();
    }

    // Handle nested { address: { ... } } wrapper
    if (obj.address && typeof obj.address === "object") {
      const nested = formatEventLocation(obj.address);
      if (nested) return nested;
    }

    const orderedFields = [
      obj.venue,
      obj.building,
      obj.room,
      obj.streetAddress,
      obj.street,
      obj.address,
      obj.line1,
      obj.line2,
      obj.location,
      obj.lga,
      obj.city,
      obj.state,
      obj.postalCode,
      obj.country,
    ];

    const parts: string[] = [];
    const seen = new Set<string>();

    for (const field of orderedFields) {
      const text =
        typeof field === "string"
          ? field.trim()
          : typeof field === "object" && field !== null
            ? formatEventLocation(field)
            : "";
      if (!text) continue;
      const lower = text.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        parts.push(text);
      }
    }

    if (parts.length > 0) {
      return parts.join(", ");
    }

    // Fallback: collect any remaining primitive string values
    const fallbackParts = Object.values(obj)
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .map((v) => v.trim());

    return fallbackParts.join(", ");
  }

  return String(value).trim();
}
