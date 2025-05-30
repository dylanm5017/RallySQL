export function safeString(val: any, maxLen?: number): string | null {
  if (val == null) return null;
  if (typeof val === "object") return null; // avoid [object Object]
  let s = typeof val === "string" ? val : String(val);
  // strip any embedded nulls (Tedious hates those)
  s = s.replace(/\0/g, "");
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen);
  return s;
}

// helper to truncate any string to maxLen, or return null
export function truncate(
  str: string | undefined,
  maxLen: number
): string | null {
  if (!str) return null;
  return str.length > maxLen ? str.slice(0, maxLen) : str;
}
