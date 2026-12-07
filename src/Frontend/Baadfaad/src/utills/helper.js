export function generateUniqueId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
    const r = Math.random() * 16 | 0, v = c === 'x' ? r : (r & 0x3 | 0x8);
    return v.toString(16);
  });
}

export function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/);
  if (!parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function base64Decode(base64) {
  if (!base64) {
    console.error("Base64 string is null or undefined");
    return null;
  }
  try {
    const standardBase64 = base64.replace(/-/g, "+").replace(/_/g, "/");
    const decoded = atob(standardBase64);
    return JSON.parse(decoded);
  } catch (error) {
    console.error("Error decoding base64 string:", error);
    return null;
  }
}
/** True for values that should not appear in a URL ("", null, "null", "undefined"). */
const isBlankParam = (value) =>
  value === undefined || value === null || value === "" || value === "null" || value === "undefined";

/**
 * Read a query parameter, treating stringified null/undefined as missing.
 * @param {URLSearchParams} searchParams
 * @param {string} key
 */
export function queryParam(searchParams, key) {
  const value = searchParams.get(key);
  return isBlankParam(value) ? null : value;
}

/**
 * Build an app path with query params, omitting blank values.
 * buildPath("/split/scan", { splitId, sessionId: null }) -> "/split/scan?splitId=..."
 */
export function buildPath(pathname, params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (!isBlankParam(value)) qs.set(key, String(value));
  });
  const query = qs.toString();
  return query ? `${pathname}?${query}` : pathname;
}
