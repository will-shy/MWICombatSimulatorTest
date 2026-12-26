// Share links: the group export JSON is stored on textdb.online under a random key, and the page
// URL carries that key as ?textdb=<key>. Opening such a link imports the group on load.
// The format matches the "MWI Simulator Auto Import" userscript, so links it made still load here.
// textdb.online sends CORS headers, so the page calls it directly.

const TEXTDB_API = "https://api.textdb.online";
const KEY_CHARS = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_";
export const SHARE_PARAM = "textdb";

function randomKey(length = 24) {
    const values = new Uint32Array(length);
    crypto.getRandomValues(values);
    return Array.from(values, (v) => KEY_CHARS[v % KEY_CHARS.length]).join("");
}

// Stores the text and returns its key.
export async function saveShare(text) {
    const params = new URLSearchParams({ key: randomKey(), value: text });
    const response = await fetch(`${TEXTDB_API}/update/`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params.toString(),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.status !== 1) {
        throw new Error(result?.message || `HTTP ${response.status}`);
    }
    return result.data.key;
}

// Returns the stored text, or "" when the key holds nothing. Tries twice, since one dropped request
// would otherwise leave the page empty.
export async function loadShare(key) {
    try {
        return await fetchShare(key);
    } catch (err) {
        console.warn("Loading the share failed, trying again:", err);
        return fetchShare(key);
    }
}

async function fetchShare(key) {
    const response = await fetch(`${TEXTDB_API}/${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
    }
    return response.text();
}

export function shareUrl(key) {
    return `${location.origin}${location.pathname}?${SHARE_PARAM}=${encodeURIComponent(key)}`;
}

export function shareKeyFromUrl() {
    return new URLSearchParams(location.search).get(SHARE_PARAM);
}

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
