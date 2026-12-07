export interface ApiPhoneNumber {
  countryCode?: string | null;
  number?: string | null;
}

/**
 * Common international dial codes (longest first) used when separating or
 * deduplicating E.164 phone numbers without an explicit country selector state.
 */
const KNOWN_DIAL_CODES = [
  "234", // Nigeria
  "233", // Ghana
  "254", // Kenya
  "256", // Uganda
  "255", // Tanzania
  "237", // Cameroon
  "225", // Côte d'Ivoire
  "221", // Senegal
  "229", // Benin
  "228", // Togo
  "231", // Liberia
  "232", // Sierra Leone
  "220", // Gambia
  "250", // Rwanda
  "251", // Ethiopia
  "260", // Zambia
  "263", // Zimbabwe
  "971", // UAE
  "966", // Saudi Arabia
  "353", // Ireland
  "27", // South Africa
  "20", // Egypt
  "44", // UK
  "49", // Germany
  "33", // France
  "39", // Italy
  "34", // Spain
  "31", // Netherlands
  "61", // Australia
  "91", // India
  "86", // China
  "81", // Japan
  "1", // US / Canada
];

/**
 * Ensures a country code is a valid "+<digits>" dial code.
 * Guards against legacy bugs where an ISO code like "+NG" was saved.
 */
export function normalizeCountryCode(
  countryCode?: string | null,
  fallback = "+234",
): string {
  const digits = (countryCode || "").replace(/[^\d]/g, "");
  if (digits.length >= 1 && digits.length <= 4) {
    return `+${digits}`;
  }
  const fallbackDigits = fallback.replace(/[^\d]/g, "") || "234";
  return `+${fallbackDigits}`;
}

/**
 * Collapses repeated leading dial code digits when the remaining number still
 * has enough digits for a real subscriber number (e.g. "2342348012345678" -> "2348012345678").
 */
export function dedupeLeadingDialCode(
  digits: string,
  preferredDialCode?: string | null,
): string {
  let clean = digits.replace(/[^\d]/g, "");
  if (!clean) return "";

  const preferred = (preferredDialCode || "").replace(/[^\d]/g, "");
  const candidates = preferred
    ? [preferred, ...KNOWN_DIAL_CODES.filter((c) => c !== preferred)]
    : KNOWN_DIAL_CODES;

  for (const code of candidates) {
    // Repeated dial code at the start, e.g. 2342348012345678 -> 2348012345678
    while (
      clean.startsWith(`${code}${code}`) &&
      clean.length - code.length >= code.length + 7
    ) {
      clean = clean.slice(code.length);
    }
    if (clean.startsWith(code)) {
      break;
    }
  }

  return clean;
}

/**
 * Detects a leading dial code from an E.164 digit string (longest match first).
 */
function detectLeadingDialCode(
  digits: string,
  preferredDialCode?: string,
): string | null {
  if (preferredDialCode && digits.startsWith(preferredDialCode) && digits.length >= preferredDialCode.length + 7) {
    return preferredDialCode;
  }
  for (const code of KNOWN_DIAL_CODES) {
    if (digits.startsWith(code) && digits.length >= code.length + 7) {
      return code;
    }
  }
  return null;
}

/**
 * Formats a phone number (either `{ countryCode, number }` or raw string) for
 * human display without duplicating the country code, even if the stored
 * `number` already contains the country code or repeated dial codes.
 */
export function formatPhoneNumber(
  phone?: ApiPhoneNumber | string | null,
  fallbackCountryCode = "+234",
): string {
  if (!phone) return "";

  if (typeof phone === "string") {
    const trimmed = phone.trim();
    if (!trimmed) return "";

    // Handle spaced duplicate like "+234 +2348012345678" or "+234 +234 8012345678"
    const digitsOnly = dedupeLeadingDialCode(
      trimmed,
      fallbackCountryCode.replace(/[^\d]/g, ""),
    );
    if (!digitsOnly) return trimmed;

    const detected = detectLeadingDialCode(
      digitsOnly,
      fallbackCountryCode.replace(/[^\d]/g, ""),
    );
    if (detected && (trimmed.startsWith("+") || digitsOnly.length >= detected.length + 9)) {
      const local = digitsOnly.slice(detected.length);
      return `+${detected} ${local}`;
    }
    return trimmed.startsWith("+") ? `+${digitsOnly}` : digitsOnly;
  }

  const rawNum = (phone.number || "").trim();
  if (!rawNum) return "";

  const normalizedCc = normalizeCountryCode(phone.countryCode, fallbackCountryCode);
  const ccDigits = normalizedCc.replace(/[^\d]/g, "");

  // If rawNum explicitly starts with a different "+<otherCc>", respect rawNum's dial code
  const explicitPlusMatch = rawNum.match(/^\+\s*(\d{1,4})/);
  const numberDigits = dedupeLeadingDialCode(rawNum, ccDigits);
  if (!numberDigits) return "";

  if (explicitPlusMatch) {
    const detected = detectLeadingDialCode(numberDigits, ccDigits);
    if (detected) {
      return `+${detected} ${numberDigits.slice(detected.length)}`;
    }
    return `+${numberDigits}`;
  }

  // Strip leading ccDigits from numberDigits if already included (once or multiple times)
  let localDigits = numberDigits;
  while (
    localDigits.startsWith(ccDigits) &&
    localDigits.length - ccDigits.length >= 7
  ) {
    localDigits = localDigits.slice(ccDigits.length);
  }

  return `${normalizedCc} ${localDigits}`.trim();
}

/**
 * Produces a single clean E.164 value (e.g. "+2348012345678") suitable for the
 * `<PhoneInput value={...} />` component, combining `countryCode` + `number`
 * when needed and stripping any duplicate dial codes.
 */
export function toPhoneInputValue(
  phone?: ApiPhoneNumber | string | null,
  fallbackCountryCode = "+234",
): string {
  const formatted = formatPhoneNumber(phone, fallbackCountryCode);
  if (!formatted) return "";
  const digits = dedupeLeadingDialCode(
    formatted,
    fallbackCountryCode.replace(/[^\d]/g, ""),
  );
  return digits ? `+${digits}` : "";
}

/**
 * Converts a `<PhoneInput>` value (e.g. "+2348012345678") into the backend's
 * `{ countryCode, number }` shape WITHOUT duplicating the country code inside `number`.
 */
export function toApiPhoneNumber(
  rawValue?: string | null,
  fallbackCountryCode = "+234",
): { countryCode: string; number: string } {
  const normalizedFallback = normalizeCountryCode(fallbackCountryCode, "+234");
  const fallbackDigits = normalizedFallback.replace(/[^\d]/g, "");

  const trimmed = (rawValue || "").trim();
  if (!trimmed) {
    return { countryCode: normalizedFallback, number: "" };
  }

  const digits = dedupeLeadingDialCode(trimmed, fallbackDigits);
  if (!digits) {
    return { countryCode: normalizedFallback, number: "" };
  }

  const detected = detectLeadingDialCode(digits, fallbackDigits);
  if (detected) {
    return {
      countryCode: `+${detected}`,
      number: digits.slice(detected.length),
    };
  }

  return {
    countryCode: normalizedFallback,
    number: digits,
  };
}
