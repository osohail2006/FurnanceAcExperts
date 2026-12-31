// Turns what the phone company sends as caller ID into something worth showing.
const PLACE = /\s(ON|QC|BC|AB|MB|SK|NS|NB|NL|PE|YT|NT|NU|[A-Z]{2})$/;
const NOBODY = /^(unknown|private|anonymous|unavailable|wireless caller|cell phone|toll free|no name|blocked)/i;

/** "WEBER JONAS" -> "Weber Jonas". A city ("TORONTO ON"), a number or "WIRELESS CALLER" gives "". */
export function callerName(callerId: string) {
  const s = callerId.trim();
  if (!s || NOBODY.test(s) || !/[a-z]{2}/i.test(s) || (s === s.toUpperCase() && PLACE.test(s))) return "";
  return s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (m) => m.toUpperCase()) : s;
}
export const callLength = (seconds: number) => (seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min${seconds % 60 ? ` ${seconds % 60} s` : ""}`);
/** "+14165550151" and "4165550151" -> "416-555-0151"; anything else stays as it is. */
export function showPhone(number: string) {
  const d = number.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  return d.length === 10 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : number;
}
