// Draws an element of the page as a PNG, in the browser and without a library: a copy of the element, the
// page's CSS and the icons it uses go into one SVG, which is then drawn on a canvas. That SVG can't load
// anything from outside itself, so everything has to be in it.

const XHTML = "http://www.w3.org/1999/xhtml";
const SVG = "http://www.w3.org/2000/svg";
const PADDING = 16;

const sprites = new Map();

function loadSprite(url) {
    if (!sprites.has(url)) {
        const loading = fetch(url).then(async (response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
            return new DOMParser().parseFromString(await response.text(), "image/svg+xml");
        });
        // A failed download is tried again next time.
        loading.catch(() => sprites.delete(url));
        sprites.set(url, loading);
    }
    return sprites.get(url);
}

// Replaces links into sprite files (<use href="file.svg#id">) with links to copies inside the picture.
async function embedIcons(root) {
    const holder = document.createElementNS(SVG, "svg");
    holder.setAttribute("style", "position: absolute; width: 0; height: 0;");
    for (const use of root.querySelectorAll("use")) {
        const [file, id] = use.getAttribute("href").split("#");
        const localId = `${file.replace(/\W/g, "_")}-${id}`;
        if (!holder.querySelector(`[id="${localId}"]`)) {
            const symbol = (await loadSprite(file)).getElementById(id);
            if (!symbol) continue; // The page shows no icon for it either.
            const copy = document.importNode(symbol, true);
            copy.id = localId;
            holder.append(copy);
        }
        use.setAttribute("href", "#" + localId);
    }
    root.prepend(holder);
}

function pageCss() {
    return [...document.styleSheets].map((sheet) => {
        try {
            return [...sheet.cssRules].map((rule) => rule.cssText).join("\n");
        } catch (e) {
            return ""; // A style sheet of another site, such as one a browser extension added.
        }
    }).join("\n");
}

// The size the element has with all the room it wants, so the picture is the same from any window.
function fullSize(element) {
    const before = element.style.cssText;
    element.style.width = "max-content";
    element.style.maxWidth = "none";
    const { width, height } = element.getBoundingClientRect();
    element.style.cssText = before;
    return { width: Math.ceil(width), height: Math.ceil(height) };
}

function backgroundOf(element) {
    for (let el = element; el; el = el.parentElement) {
        const color = getComputedStyle(el).backgroundColor;
        if (color !== "transparent" && color !== "rgba(0, 0, 0, 0)") return color;
    }
    return "white";
}

export async function elementToPng(element, scale = 2) {
    const { width, height } = fullSize(element);
    const [fullWidth, fullHeight] = [width + 2 * PADDING, height + 2 * PADDING];
    const style = getComputedStyle(element);

    const copy = element.cloneNode(true);
    Object.assign(copy.style, { width: width + "px", maxWidth: "none", margin: "0" });
    await embedIcons(copy);

    const css = document.createElementNS(XHTML, "style");
    css.textContent = pageCss();
    // A body of its own, so rules like "body.dark-mode ..." apply.
    const body = document.createElementNS(XHTML, "body");
    body.className = document.body.className;
    Object.assign(body.style, {
        margin: "0", padding: PADDING + "px", height: fullHeight + "px", boxSizing: "border-box",
        background: backgroundOf(element), color: style.color, fontFamily: style.fontFamily, lineHeight: style.lineHeight,
    });
    body.append(css, copy);

    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("width", fullWidth * scale);
    svg.setAttribute("height", fullHeight * scale);
    svg.setAttribute("viewBox", `0 0 ${fullWidth} ${fullHeight}`);
    svg.style.fontSize = getComputedStyle(document.documentElement).fontSize; // What rem is measured in.
    const holder = document.createElementNS(SVG, "foreignObject");
    holder.setAttribute("width", "100%");
    holder.setAttribute("height", "100%");
    holder.append(body);
    svg.append(holder);

    const image = new Image();
    // Not a blob: URL, which makes Chrome refuse to read the canvas.
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();

    const canvas = document.createElement("canvas");
    canvas.width = fullWidth * scale;
    canvas.height = fullHeight * scale;
    canvas.getContext("2d").drawImage(image, 0, 0);
    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("the picture is empty"))), "image/png");
    });
}
