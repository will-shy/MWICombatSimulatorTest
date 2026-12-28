// Share links: the group export JSON is stored on textdb.online under a random key, and the page
// URL carries that key as ?textdb=<key>. Opening such a link imports the group on load.
// The format matches the "MWI Simulator Auto Import" userscript, so links it made still load here.
// textdb.online sends CORS headers, so the page calls it directly.
// When textdb.online can't store the group, the link carries it instead: #team=<compact form
// (compactGroup.js), deflated, base64url>. Such a link is longer but needs no service and never expires.

import { packGroup, unpackGroup } from "./compactGroup.js";

const TEXTDB_API = "https://api.textdb.online";
const KEY_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
const SHARE_PARAM = "textdb";
const TEAM_PREFIX = "#team=";

function randomKey(length = 24) {
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    return Array.from(values, (v) => KEY_CHARS[v % KEY_CHARS.length]).join("");
}

// Returns { url, long } for the text: a short textdb link, or a long one when that service fails.
export async function createShareLink(text) {
    const page = `${location.origin}${location.pathname}`;
    try {
        return { url: `${page}?${SHARE_PARAM}=${encodeURIComponent(await saveShare(text))}`, long: false };
    } catch (err) {
        console.warn("textdb.online could not store the share, putting it in the link:", err);
        return { url: page + TEAM_PREFIX + await pack(packGroup(text)), long: true };
    }
}

// Stores the text and returns its key. The service has answered "saved" while storing nothing, so the text
// is read back before the key is trusted.
async function saveShare(text) {
    const params = new URLSearchParams({ key: randomKey(), value: text });
    const response = await fetch(`${TEXTDB_API}/update/`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
        signal: AbortSignal.timeout(15000),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.status !== 1) {
        throw new Error(result?.error || result?.message || `HTTP ${response.status}`);
    }
    const key = result.data.key;
    for (const delay of [0, 1500]) {
        await new Promise((resolve) => setTimeout(resolve, delay));
        if (await fetchShare(key) === text) return key;
    }
    throw new Error("the saved text did not read back");
}

async function pipe(bytes, stream) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

async function pack(text) {
    const bytes = await pipe(new TextEncoder().encode(text), new CompressionStream("deflate-raw"));
    const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
    return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function unpack(packed) {
    const binary = atob(packed.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(await pipe(bytes, new DecompressionStream("deflate-raw")));
}

export function hasSharedGroup() {
    return location.hash.startsWith(TEAM_PREFIX) || !!textdbKey();
}

// Returns { text, unknown } for the group the page's URL points to. `text` is "" when its key holds nothing;
// `unknown` counts names in the link that this version of the game data doesn't have.
export async function loadSharedGroup() {
    if (location.hash.startsWith(TEAM_PREFIX)) {
        return unpackGroup(await unpack(location.hash.slice(TEAM_PREFIX.length)));
    }
    const key = textdbKey();
    // Tries twice, since one dropped request would otherwise leave the page empty.
    try {
        return { text: await fetchShare(key), unknown: 0 };
    } catch (err) {
        console.warn("Loading the share failed, trying again:", err);
        return { text: await fetchShare(key), unknown: 0 };
    }
}

function textdbKey() {
    return new URLSearchParams(location.search).get(SHARE_PARAM);
}

async function fetchShare(key) {
    const response = await fetch(`${TEXTDB_API}/${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.text();
}

// Only the part after # differs between two long links, so opening one in a tab that already shows the page
// would not load it.
window.addEventListener("hashchange", () => {
    if (location.hash.startsWith(TEAM_PREFIX)) location.reload();
});

// A short message at the top of the page that fades out on its own.
export function showToast(message, kind = "info") {
    const colors = { info: "rgba(0, 0, 0, 0.8)", success: "rgba(25, 135, 84, 0.9)", error: "rgba(220, 53, 69, 0.9)" };
    const div = document.createElement("div");
    div.style.cssText = `position: fixed; top: 20px; left: 50%; transform: translateX(-50%); z-index: 9999;
        background-color: ${colors[kind] || colors.info}; color: white; padding: 10px 20px; border-radius: 5px;
        font-size: 14px; transition: opacity 0.3s ease-in-out;`;
    div.textContent = message;
    document.body.appendChild(div);
    setTimeout(() => {
        div.style.opacity = "0";
        setTimeout(() => div.remove(), 300);
    }, 3000);
}
