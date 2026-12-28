// Share links: the group export is stored on dpaste.com and the page URL carries its key as ?dpaste=<key>.
// Opening such a link imports the group on load. dpaste.com sends CORS headers, so the page calls it directly.
//
// Two older kinds of link still load, but are no longer made:
//   ?textdb=<key>  the export on textdb.online, also made by the "MWI Simulator Auto Import" userscript
//   #team=<data>   the group itself in the link (compactGroup.js)

import { unpackGroup } from "./compactGroup.js";

const DPASTE = "https://dpaste.com";
const TEXTDB = "https://api.textdb.online";
const TEAM_PREFIX = "#team=";
const EXPIRY_DAYS = 365;
// dpaste.com asks for at most one request a second.
const REQUEST_GAP = 1100;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Runs the action again once if it fails, since a single dropped request is common.
async function withRetry(action) {
    try {
        return await action();
    } catch (err) {
        console.warn("Share request failed, trying again:", err);
        await wait(REQUEST_GAP);
        return action();
    }
}

export async function createShareLink(text) {
    const key = await withRetry(() => saveShare(text));
    return `${location.origin}${location.pathname}?dpaste=${key}`;
}

// Stores the text and returns its key. It is stored deflated: dpaste.com refused texts as large as a plain
// export. It is read back before the key is trusted, so a link never points at nothing.
async function saveShare(text) {
    const packed = await pack(text);
    const response = await fetch(`${DPASTE}/api/v2/`, {
        method: "POST",
        body: new URLSearchParams({ content: packed, expiry_days: EXPIRY_DAYS }),
        signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const key = (await response.text()).trim().match(/^https:\/\/dpaste\.com\/(\w+)$/)?.[1];
    if (!key) throw new Error("unexpected answer from dpaste.com");
    await wait(REQUEST_GAP);
    if ((await fetchText(dpasteUrl(key))).trim() !== packed) throw new Error("the saved group did not read back");
    return key;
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

const urlParam = (name) => new URLSearchParams(location.search).get(name);
const dpasteUrl = (key) => `${DPASTE}/${encodeURIComponent(key)}.txt`;

export function hasSharedGroup() {
    return location.hash.startsWith(TEAM_PREFIX) || !!urlParam("dpaste") || !!urlParam("textdb");
}

// Returns { text, unknown } for the group the page's URL points to. `text` is "" when its key holds nothing,
// as after it expired; `unknown` counts names in a #team= link that this version of the game data doesn't have.
export async function loadSharedGroup() {
    if (location.hash.startsWith(TEAM_PREFIX)) {
        return unpackGroup(await unpack(location.hash.slice(TEAM_PREFIX.length)));
    }
    const key = urlParam("dpaste");
    if (key) {
        const packed = (await withRetry(() => fetchText(dpasteUrl(key)))).trim();
        return { text: packed && await unpack(packed), unknown: 0 };
    }
    return { text: await withRetry(() => fetchText(`${TEXTDB}/${encodeURIComponent(urlParam("textdb"))}`)), unknown: 0 };
}

// "" when there is nothing at the address.
async function fetchText(url) {
    const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (response.status === 404) return "";
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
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
