/**
 * Offline share codec for containers.
 * Produces / consumes a compact "nms1:..." token that encodes the container
 * as URL-safe base64 JSON. Works fully offline — no server round-trip.
 */

export type ShareContainer = {
  number: number;
  name: string;
  items: { name: string; tags: string[] }[];
};

// Cross-platform base64. Uses global btoa/atob when present, otherwise a
// minimal polyfill so React Native (any version) works without deps.
const B64 =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function btoaSafe(bin: string): string {
  if (typeof btoa === "function") return btoa(bin);
  let out = "";
  let i = 0;
  while (i < bin.length) {
    const c1 = bin.charCodeAt(i++) & 0xff;
    const c2 = bin.charCodeAt(i++) & 0xff;
    const c3 = bin.charCodeAt(i++) & 0xff;
    const e1 = c1 >> 2;
    const e2 = ((c1 & 3) << 4) | (c2 >> 4);
    const e3 = ((c2 & 15) << 2) | (c3 >> 6);
    const e4 = c3 & 63;
    out += B64[e1] + B64[e2];
    out += i - 1 > bin.length ? "=" : B64[e3];
    out += i > bin.length ? "=" : B64[e4];
  }
  return out;
}

function atobSafe(b64: string): string {
  if (typeof atob === "function") return atob(b64);
  let out = "";
  let i = 0;
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, "");
  while (i < clean.length) {
    const e1 = B64.indexOf(clean[i++]);
    const e2 = B64.indexOf(clean[i++]);
    const e3 = B64.indexOf(clean[i++]);
    const e4 = B64.indexOf(clean[i++]);
    const c1 = (e1 << 2) | (e2 >> 4);
    const c2 = ((e2 & 15) << 4) | (e3 >> 2);
    const c3 = ((e3 & 3) << 6) | e4;
    out += String.fromCharCode(c1);
    if (e3 !== 64 && e3 !== -1) out += String.fromCharCode(c2);
    if (e4 !== 64 && e4 !== -1) out += String.fromCharCode(c3);
  }
  return out;
}

function utf8ToLatin1(str: string): string {
  return unescape(encodeURIComponent(str));
}

function latin1ToUtf8(str: string): string {
  return decodeURIComponent(escape(str));
}

/** Encode container into a shareable "nms1:..." string (URL-safe base64). */
export function encodeShare(container: ShareContainer): string {
  const payload = {
    v: 1,
    ts: Date.now(),
    container: {
      number: container.number,
      name: container.name,
      items: container.items.map((i) => ({
        name: i.name,
        tags: Array.isArray(i.tags) ? i.tags : [],
      })),
    },
  };
  const json = JSON.stringify(payload);
  const b64 = btoaSafe(utf8ToLatin1(json))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `nms1:${b64}`;
}

/** Decode a "nms1:..." (or raw base64) token back into a container preview. */
export function decodeShare(data: string): ShareContainer {
  let s = data.trim();
  if (s.startsWith("nms1:")) s = s.slice(5);
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  const padded = s + "=".repeat((-s.length % 4 + 4) % 4);
  const bin = atobSafe(padded);
  const json = latin1ToUtf8(bin);
  const obj = JSON.parse(json);
  if (!obj || typeof obj !== "object" || !obj.container) {
    throw new Error("Malformed share payload");
  }
  const c = obj.container;
  return {
    number: Number(c.number ?? 0),
    name: String(c.name ?? ""),
    items: Array.isArray(c.items)
      ? c.items.map((i: any) => ({
          name: String(i?.name ?? ""),
          tags: Array.isArray(i?.tags) ? i.tags.map(String) : [],
        }))
      : [],
  };
}
