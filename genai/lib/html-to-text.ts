/**
 * Lightweight HTML-to-text converter that strips all markup and extracts
 * only the visible text content. Designed for airline confirmation emails
 * where the HTML is 90%+ boilerplate (styles, comments, SafeLinks, etc.)
 * and the actual booking data is tiny.
 */
export function htmlToText(html: string): string {
  let text = html;

  // Remove HTML comments (these are massive in Amadeus emails)
  text = text.replace(/<!--[\s\S]*?-->/g, "");

  // Remove <style> blocks
  text = text.replace(/<style[\s\S]*?<\/style>/gi, "");

  // Remove <script> blocks
  text = text.replace(/<script[\s\S]*?<\/script>/gi, "");

  // Remove <head> block entirely
  text = text.replace(/<head[\s\S]*?<\/head>/gi, "");

  // Remove <img> tags (logos, ads, QR codes)
  text = text.replace(/<img[^>]*>/gi, "");

  // Replace SafeLinks URLs — extract just the link text, not the huge URL
  // SafeLinks wraps: <a href="https://eur01.safelinks...">Display Text</a>
  text = text.replace(/<a[^>]*>([\s\S]*?)<\/a>/gi, "$1");

  // Convert <br>, <br/>, <br /> to newlines
  text = text.replace(/<br\s*\/?>/gi, "\n");

  // Convert block-level closing tags to newlines
  text = text.replace(/<\/(p|div|tr|td|th|li|h[1-6]|table)>/gi, "\n");

  // Strip all remaining HTML tags
  text = text.replace(/<[^>]+>/g, "");

  // Decode common HTML entities
  text = text.replace(/&nbsp;/gi, " ");
  text = text.replace(/&amp;/gi, "&");
  text = text.replace(/&lt;/gi, "<");
  text = text.replace(/&gt;/gi, ">");
  text = text.replace(/&quot;/gi, '"');
  text = text.replace(/&#39;/gi, "'");

  // Collapse multiple spaces into one
  text = text.replace(/[ \t]+/g, " ");

  // Collapse 3+ consecutive newlines into 2
  text = text.replace(/\n{3,}/g, "\n\n");

  // Trim each line
  text = text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");

  return text.trim();
}
