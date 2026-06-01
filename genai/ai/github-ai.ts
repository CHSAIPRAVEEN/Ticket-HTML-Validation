import { AIValidationResult } from "@/types";
import { htmlToText } from "@/lib/html-to-text";

const GITHUB_MODELS_API_URL = "https://models.inference.ai.azure.com/chat/completions";

export async function runAIValidation(
  pnrText: string,
  emailHtml: string,
): Promise<AIValidationResult> {
  const apiKey = process.env.GITHUB_TOKEN;
  if (!apiKey) {
    return errorAIResult("GITHUB_TOKEN is not configured.");
  }

  // Pre-process: convert bulky email HTML to compact plain text
  const emailText = htmlToText(emailHtml);

  const systemPrompt = `You are an expert airline ticket auditor who deeply understands Amadeus GDS PNR formats and airline confirmation emails (which may be in any language).

=== PNR FIELD REFERENCE ===

HEADER: "RP/OFFICE/OFFICE ... BOOKING_REF" — the last token (e.g. EXWRT6) is the Booking Reference (also called Record Locator).

PASSENGERS (lines starting with numbers like "1.", "2.", "3."):
- Format: SURNAME/FIRSTNAME(TYPE) where TYPE is ADT (adult), CHD (child), INF (infant).
- Infants are embedded: "TESTHAI/JAIM(ADT)(INFSRI/JAIM/06FEB26)" means adult TESTHAI/JAIM is traveling with infant SRI/JAIM born 06FEB26.
- PNR format SURNAME/FIRSTNAME. Email shows "FIRSTNAME SURNAME". To compare: reverse. "TEST/ABC" → "ABC TEST". Compare name parts case-insensitively.
- If reversed PNR name parts don't match email name parts, that is a CRITICAL mismatch.

FLIGHTS (lines with airline codes):
- Format: [AirlineCode][FlightNumber] [Class] [Date] [Day] [OriginDest] [Status] [DepTime] [ArrTime]
- Example: "DL3991 T 11JUN 4 SEASFO HK3 1752 2019" → Flight DL 3991, class T (Economy), 11 June, Seattle(SEA) to San Francisco(SFO), depart 17:52 arrive 20:19.
- "SQ 033 L 11JUN 4 SFOSIN HK3 I 2220 0525+2" → SQ 33, class L (Premium Economy), SFO to SIN, +2 = arrives 2 days later.
- Origin/Destination are 3-letter IATA codes concatenated: SEASFO = SEA→SFO, SFOSIN = SFO→SIN, AUHCDG = AUH→CDG.
- Leading zeros in flight numbers don't matter: SQ 033 = SQ 33.
- Email may show full city names instead of IATA codes: "Seattle - San Francisco" = SEA-SFO.

CONTACT INFO:
- "APA" or "AP" = phone number. "APE" = email address.

TICKET NUMBERS (FA lines):
- Format: "FA PAX [3-digit airline prefix]-[10-digit number]/ET[AirlineCode]/[Date]/[OfficeID]/[IATA]"
- Example: "FA PAX 618-2475949145/ETSQ/22MAY26/HEL1A27QA/00999876/S4-5/P2"
  → Ticket: 618-2475949145, Issuing Airline: SQ (Singapore Airlines), Date: 22MAY26, Office ID: HEL1A27QA, IATA: 00999876, Segment S4-5, Passenger P2.
- "FA INF" = infant ticket. "FA PAX" = adult/child ticket.
- The 3-digit prefix identifies the airline (618=SQ, 607=EY, etc.).
- /P1, /P2, /P3 indicates which passenger the ticket belongs to (matches passenger line order).

FARE (FA lines also contain fare):
- "FA PAX 607-6320108413/ETEY/EUR569.26/..." → fare EUR 569.26 for that ticket.
- Email may show "Air Fare" (base fare per receipt), "Tax", "Total Amount" per passenger — these are per-receipt breakdowns and will differ from PNR per-ticket FA amounts. Do NOT flag fare mismatches unless a specific per-ticket amount is clearly wrong.

TICKETING INFO:
- "TK OK22MAY" = ticketed on 22 May. "FP CASH" = form of payment is cash.
- "FE" = fare endorsement/restrictions. "FV" = validating carrier.

SSR LINES:
- "SSR DOCS" = travel document info (passport). Format: ////DOB/Gender//SURNAME/FIRSTNAME.
- "SSR CTCM" = contact mobile. "SSR CTCE" = contact email.
- "SSR FQTV" = frequent flyer. "SSR CHLD" = child. "SSR INFT" = infant.

OFFICE/IATA:
- Office ID appears in FA lines (e.g. HEL1A27QA).
- IATA number appears after office ID (e.g. 00999876).
- Email may show these in an "Agency" section.

=== EMAIL FIELD REFERENCE ===
The email is an Electronic Ticket Receipt (may be in any language). Key sections:
- "Booking ref" = booking reference (must match PNR header).
- "Document Issue Date" = when the document was issued (may differ from PNR ticketing date — this is OK, don't flag).
- Traveler table: lists passengers with ticket numbers and issuing airline.
- Flight summary table: Date, City/Route, Service (flight number), From/To (times), Class.
- Itinerary section: detailed per-flight info with departure/arrival times, terminals, duration, equipment, airline booking references.
- Receipt section (per passenger): Ticket number, passenger name, ticketed date, city pairs, airline, fare basis, form of payment, air fare, tax, total amount, issuing airline.
- "Airline Booking Reference" (per flight) = airline-specific PNR (e.g. "DL/HSE6FO") — different from the main booking ref and NOT in the PNR, so don't compare.
- Agency info: agency name, phone, email, IATA number.

=== COMPARISON RULES ===
1. Name format reversal (SURNAME/FIRST → First Surname) is NOT a mismatch. Only flag if actual name text differs.
2. Date format differences (11JUN vs 11 June vs Thu 11 June 2026) are NOT mismatches — compare the actual date.
3. Flight number leading zeros don't matter (SQ 033 = SQ 33).
4. IATA codes vs full city names are NOT mismatches (SEA = Seattle, SFO = San Francisco, SIN = Singapore, AUH = Abu Dhabi, CDG = Paris).
5. Email fare breakdowns (Air Fare, Tax, Total Amount) are per-receipt and WILL differ from PNR per-ticket FA amounts. Only flag if a specific ticket's fare amount is clearly wrong.
6. "Document Issue Date" in email vs PNR ticketing date: these refer to different things and may differ. Not a mismatch.
7. Airline Booking References in email (e.g. DL/HSE6FO) are airline-specific and NOT in the PNR — don't compare.
8. Fields present in only one source are not issues.
9. Evaluate each field independently — a mismatch in one field must NOT affect your judgment of other fields.
10. PASS (80-100): all critical fields match. WARNING (50-79): minor discrepancies. CRITICAL (0-49): real mismatches in passenger names, flights, routes, ticket numbers.
11. Total Amount (Currency & Value) Validation: PNR vs HTML
Total Amount must match between PNR FA line and HTML. Extract currency and amount from both sources and compare after normalization. Ignore trailing suffix characters (e.g. A, Q, YQ) in HTML. Currency codes must match exactly, and amounts must be numerically equal. Differences due to formatting are NOT mismatches, but any change in value or currency is a mismatch.
12. Validate the flight duration against the route distance between the departure and arrival airports.
13. Use the departure time, arrival time, flight date, and applicable time zone differences when calculating the flight duration.
14. Flight duration does not need to match an exact value. Reasonable variations are acceptable.
15. Only flag a mismatch if the calculated flight duration is clearly unrealistic for the route distance.
16. Use general commercial flight speeds and typical airline schedules as a reference when evaluating whether the duration is reasonable.
17. Do not flag differences caused by layovers, overnight flights, time zone changes, or operational scheduling variations.
18. If sufficient information is not available to validate the duration, return WARNING instead of a mismatch.
19. When a duration issue is detected, explain why the duration appears unrealistic for the specified route.
20. Evaluate flight duration independently from all other fields. A duration issue must not affect passenger, ticket, fare, or routing validation results.

=== RESPONSE FORMAT ===
Respond with JSON only. Keep values concise.
{"status":"PASS|WARNING|CRITICAL","confidenceScore":0-100,"summary":"one line","criticalIssues":[],"warnings":[],"comparisonTable":[{"field":"...","pnr":"...","email":"...","match":true}],"extractedData":{"pnr":{...},"email":{...}}}

comparisonTable MUST include one row per field: Booking Ref, Passenger 1 Name, Passenger 1 Type, Passenger 2 Name, Passenger 2 Type, (repeat for each pax), Infant Name, Infant DOB, Flight 1 Number, Flight 1 Route, Flight 1 Date, Flight 1 Time, Flight 1 Class, (repeat for each flight), Ticket Numbers (all), IATA Number, Office ID, Form of Payment, Issuing Airline(s), Ticketed Date, Agency Phone, Agency Email. Set match=false only for genuine value mismatches.`;
  const userPrompt = `=== PNR DATA ===
${pnrText.trim()}

=== EMAIL TEXT ===
${emailText}

Compare and return JSON.`;

  let responseText = "";
  try {
    const response = await fetch(GITHUB_MODELS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 6000,
        response_format: { type: "json_object" },
      }),
    });

    responseText = await response.text();

    if (!response.ok) {
      console.error("GitHub Models error:", response.status, responseText);
      return errorAIResult(`AI model request failed (HTTP ${response.status}): ${responseText}`);
    }

    const data = JSON.parse(responseText);
    const choice = data.choices?.[0];
    const content = choice?.message?.content;
    if (!content) {
      return errorAIResult("AI model returned an empty response.");
    }

    if (choice.finish_reason === "length") {
      console.error("AI response truncated (max_tokens reached)");
      return errorAIResult("AI response was truncated. Input may be too large.");
    }

    const parsed = JSON.parse(content);
    return {
      status: parsed.status || "PASS",
      criticalIssues: Array.isArray(parsed.criticalIssues) ? parsed.criticalIssues : [],
      warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
      confidenceScore: Math.min(100, Math.max(0, parsed.confidenceScore || 80)),
      summary: parsed.summary || "Validation completed",
      extractedData: parsed.extractedData || null,
      comparisonTable: Array.isArray(parsed.comparisonTable) ? parsed.comparisonTable : [],
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("AI validation error:", message);
    return errorAIResult(`AI validation failed: ${message}`);
  }
}

export async function runAIEmailFormatValidation(
  baseEmailHtml: string,
  compareEmailHtml: string,
): Promise<AIValidationResult> {
  const apiKey = process.env.GITHUB_TOKEN;
  if (!apiKey) {
    return errorAIResult("GITHUB_TOKEN is not configured.");
  }

  const baseEmailText = htmlToText(baseEmailHtml);
  const compareEmailText = htmlToText(compareEmailHtml);
  const baseMetrics = buildHtmlStructureMetrics(baseEmailHtml);
  const compareMetrics = buildHtmlStructureMetrics(compareEmailHtml);
  const deterministicChecks = runDeterministicFormatChecks(baseMetrics, compareMetrics);

  const systemPrompt = `You are an expert email template auditor.

Your task is to compare two HTML emails:
- Left/Base Email: the canonical template.
- Right/Compared Email: the email being validated.

Validate whether both emails follow the same overall format and structure.

IMPORTANT: This is strict format validation, not just section presence.
Even if both sections are present, treat tag-level structure differences as mismatches.
Example: extra or missing <br> tags, changed table row/cell layout, or changed DOM skeleton.

Check for:
1. Section order and layout hierarchy.
2. Presence of required structural blocks (header, traveler/table block, itinerary block, receipt/payment block, footer/contact block).
3. Key label consistency (for example: Booking ref, Ticket number, Passenger, Flight, Total Amount, Agency details).
4. Table/list structure consistency (same kinds of columns/rows even if data values differ).
5. Significant HTML structure drift (missing blocks, moved blocks, major nesting changes).

Comparison rules:
- Dynamic values are expected to differ and are NOT issues: names, booking ref, ticket numbers, dates, fares, flight numbers, phone/email values.
- Minor text wording differences are warnings unless they break meaning.
- Cosmetic style differences (color/font/spacing) are warnings, not critical.
- Missing required sections or major structural changes are critical.
- If deterministic HTML metrics show mismatches (tag counts, <br> count, section fingerprints, or DOM skeleton), DO NOT mark "overall structure" as consistent.

Scoring:
- PASS (80-100): same structure and format, only expected dynamic data/styling differences.
- WARNING (50-79): mostly same structure with minor label/wording/style deviations.
- CRITICAL (0-49): significant structural mismatch or missing required sections.

Respond with JSON only.
Format:
{"status":"PASS|WARNING|CRITICAL","confidenceScore":0-100,"summary":"one line","criticalIssues":[],"warnings":[],"comparisonTable":[{"field":"...","pnr":"...","email":"...","match":true}],"extractedData":{"pnr":{},"email":{}}}

For this mode:
- Use pnr column to represent Left/Base Email value.
- Use email column to represent Right/Compared Email value.
- Include comparisonTable rows at minimum for: Overall Structure, Header Block, Traveler Block, Itinerary Block, Receipt/Payment Block, Footer/Contact Block, Key Labels, Table Structure.`;

  const userPrompt = `=== DETERMINISTIC HTML STRUCTURE METRICS ===
Base metrics:
${JSON.stringify(baseMetrics)}

Compared metrics:
${JSON.stringify(compareMetrics)}

=== LEFT / BASE EMAIL (HTML TO TEXT) ===
${baseEmailText}

=== RIGHT / COMPARED EMAIL (HTML TO TEXT) ===
${compareEmailText}

Compare and return JSON.`;

  let responseText = "";
  try {
    const response = await fetch(GITHUB_MODELS_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 3000,
        response_format: { type: "json_object" },
      }),
    });

    responseText = await response.text();

    if (!response.ok) {
      console.error("GitHub Models error:", response.status, responseText);
      return errorAIResult(`AI model request failed (HTTP ${response.status}): ${responseText}`);
    }

    const data = JSON.parse(responseText);
    const choice = data.choices?.[0];
    const content = choice?.message?.content;
    if (!content) {
      return errorAIResult("AI model returned an empty response.");
    }

    if (choice.finish_reason === "length") {
      console.error("AI response truncated (max_tokens reached)");
      return errorAIResult("AI response was truncated. Input may be too large.");
    }

    const parsed = JSON.parse(content);
    const aiResult: AIValidationResult = {
      status: parsed.status || "PASS",
      criticalIssues: Array.isArray(parsed.criticalIssues) ? parsed.criticalIssues : [],
      warnings: Array.isArray(parsed.warnings) ? parsed.warnings : [],
      confidenceScore: Math.min(100, Math.max(0, parsed.confidenceScore || 80)),
      summary: parsed.summary || "Validation completed",
      extractedData: parsed.extractedData || null,
      comparisonTable: Array.isArray(parsed.comparisonTable) ? parsed.comparisonTable : [],
    };

    return mergeDeterministicChecks(aiResult, deterministicChecks);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("AI email validation error:", message);
    return errorAIResult(`AI validation failed: ${message}`);
  }
}

interface HtmlStructureMetrics {
  skeletonFingerprint: string;
  totalTags: number;
  brCount: number;
  tagCounts: {
    table: number;
    tr: number;
    td: number;
    th: number;
    div: number;
    p: number;
    span: number;
    img: number;
    a: number;
    ul: number;
    li: number;
  };
  sections: {
    header: string;
    traveler: string;
    itinerary: string;
    receipt: string;
    footer: string;
  };
}

interface DeterministicChecks {
  hasCritical: boolean;
  hasWarning: boolean;
  criticalIssues: string[];
  warnings: string[];
  comparisonRows: Array<{
    field: string;
    pnr: string;
    email: string;
    match: boolean;
  }>;
}

function buildHtmlStructureMetrics(html: string): HtmlStructureMetrics {
  const lower = html.toLowerCase();
  const skeleton = toHtmlSkeleton(lower);

  return {
    skeletonFingerprint: fingerprint(skeleton),
    totalTags: countTag(lower, /<\/?[a-z][^>]*>/g),
    brCount: countTag(lower, /<br\b[^>]*>/g),
    tagCounts: {
      table: countTag(lower, /<table\b[^>]*>/g),
      tr: countTag(lower, /<tr\b[^>]*>/g),
      td: countTag(lower, /<td\b[^>]*>/g),
      th: countTag(lower, /<th\b[^>]*>/g),
      div: countTag(lower, /<div\b[^>]*>/g),
      p: countTag(lower, /<p\b[^>]*>/g),
      span: countTag(lower, /<span\b[^>]*>/g),
      img: countTag(lower, /<img\b[^>]*>/g),
      a: countTag(lower, /<a\b[^>]*>/g),
      ul: countTag(lower, /<ul\b[^>]*>/g),
      li: countTag(lower, /<li\b[^>]*>/g),
    },
    sections: {
      header: sectionFingerprint(lower, "electronic ticket receipt"),
      traveler: sectionFingerprint(lower, "<b>traveler</b>"),
      itinerary: sectionFingerprint(lower, "<b>itinerary</b>"),
      receipt: sectionFingerprint(lower, "<b>receipt</b>"),
      footer: sectionFingerprint(lower, "airline booking reference"),
    },
  };
}

function runDeterministicFormatChecks(
  base: HtmlStructureMetrics,
  compared: HtmlStructureMetrics,
): DeterministicChecks {
  const criticalIssues: string[] = [];
  const warnings: string[] = [];
  const rows: DeterministicChecks["comparisonRows"] = [];

  const isExactSkeletonMatch =
    base.skeletonFingerprint === compared.skeletonFingerprint;
  rows.push({
    field: "Overall Structure (Exact HTML Skeleton)",
    pnr: isExactSkeletonMatch ? "Exact match" : "Expected exact match",
    email: isExactSkeletonMatch ? "Exact match" : "Different HTML skeleton",
    match: isExactSkeletonMatch,
  });

  const isBrMatch = base.brCount === compared.brCount;
  rows.push({
    field: "BR Tag Count",
    pnr: String(base.brCount),
    email: String(compared.brCount),
    match: isBrMatch,
  });

  if (!isBrMatch) {
    criticalIssues.push(
      `Exact format mismatch: BR tag count differs (base=${base.brCount}, compared=${compared.brCount}).`,
    );
  }

  const structuralTags: Array<keyof HtmlStructureMetrics["tagCounts"]> = [
    "table",
    "tr",
    "td",
    "th",
    "div",
    "p",
    "span",
    "img",
    "a",
    "ul",
    "li",
  ];

  for (const tag of structuralTags) {
    const baseCount = base.tagCounts[tag];
    const comparedCount = compared.tagCounts[tag];
    const match = baseCount === comparedCount;
    rows.push({
      field: `Tag Count: <${tag}>`,
      pnr: String(baseCount),
      email: String(comparedCount),
      match,
    });
    if (!match) {
      criticalIssues.push(
        `Exact format mismatch: <${tag}> tag count differs (base=${baseCount}, compared=${comparedCount}).`,
      );
    }
  }

  const sectionFields: Array<keyof HtmlStructureMetrics["sections"]> = [
    "header",
    "traveler",
    "itinerary",
    "receipt",
    "footer",
  ];

  for (const section of sectionFields) {
    const baseSig = base.sections[section];
    const comparedSig = compared.sections[section];
    const bothPresent = baseSig !== "missing" && comparedSig !== "missing";
    const exactMatch = bothPresent && baseSig === comparedSig;

    rows.push({
      field: `${capitalize(section)} Block (Exact Structure)`,
      pnr: baseSig === "missing" ? "Missing" : "Present",
      email:
        comparedSig === "missing"
          ? "Missing"
          : bothPresent && exactMatch
          ? "Present (exact)"
          : "Present (different)",
      match: exactMatch,
    });

    if (!bothPresent) {
      criticalIssues.push(`Required section mismatch: ${section} block is missing in one of the emails.`);
      continue;
    }

    if (!exactMatch) {
      criticalIssues.push(`Exact format mismatch: ${section} block structure differs.`);
    }
  }

  if (!isExactSkeletonMatch) {
    criticalIssues.push("Exact format mismatch: overall HTML structure is different.");
  }

  if (criticalIssues.length === 0) {
    warnings.push("Deterministic check: exact HTML format matches.");
  }

  return {
    hasCritical: criticalIssues.length > 0,
    hasWarning: warnings.length > 0,
    criticalIssues,
    warnings,
    comparisonRows: rows,
  };
}

function mergeDeterministicChecks(
  aiResult: AIValidationResult,
  checks: DeterministicChecks,
): AIValidationResult {
  const comparisonTable = Array.isArray(aiResult.comparisonTable)
    ? [...aiResult.comparisonTable]
    : [];

  for (const row of checks.comparisonRows) {
    upsertRow(comparisonTable, row);
  }

  const criticalIssues = dedupeStrings([
    ...aiResult.criticalIssues,
    ...checks.criticalIssues,
  ]);
  const warnings = dedupeStrings([
    ...aiResult.warnings,
    ...checks.warnings,
  ]);

  let status = aiResult.status;
  let confidenceScore = aiResult.confidenceScore;

  if (checks.hasCritical) {
    status = "CRITICAL";
    confidenceScore = Math.min(confidenceScore, 49);
  } else if (checks.hasWarning && status === "PASS") {
    status = "WARNING";
    confidenceScore = Math.min(confidenceScore, 79);
  }

  const summaryPrefix = checks.hasCritical
    ? "Exact HTML format mismatch detected."
    : "Exact HTML format matched.";

  return {
    ...aiResult,
    status,
    confidenceScore,
    criticalIssues,
    warnings,
    summary: `${summaryPrefix} ${aiResult.summary}`.trim(),
    comparisonTable,
  };
}

function toHtmlSkeleton(input: string): string {
  return input
    .replace(/<!--([\s\S]*?)-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, "")
    .replace(/>[^<]*</g, "><")
    .replace(/\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/g, "=")
    .replace(/\s+/g, " ")
    .trim();
}

function sectionFingerprint(htmlLower: string, marker: string): string {
  const idx = htmlLower.indexOf(marker);
  if (idx < 0) {
    return "missing";
  }

  const start = Math.max(0, idx - 1200);
  const end = Math.min(htmlLower.length, idx + 2200);
  const window = htmlLower.slice(start, end);
  return fingerprint(toHtmlSkeleton(window));
}

function fingerprint(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return `${value.length}:${hash.toString(16)}`;
}

function countTag(input: string, regex: RegExp): number {
  return input.match(regex)?.length || 0;
}

function upsertRow(
  rows: Array<{ field: string; pnr: string; email: string; match: boolean }>,
  row: { field: string; pnr: string; email: string; match: boolean },
) {
  const index = rows.findIndex((item) => item.field === row.field);
  if (index >= 0) {
    rows[index] = row;
  } else {
    rows.push(row);
  }
}

function dedupeStrings(values: string[]): string[] {
  return Array.from(new Set(values.filter(Boolean)));
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function errorAIResult(error: string): AIValidationResult {
  return {
    status: "ERROR",
    criticalIssues: [],
    warnings: [],
    confidenceScore: 0,
    summary: "",
    error,
  };
}
