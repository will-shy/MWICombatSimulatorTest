// Writes a canvas as a PNG with at most 256 colors. For flat pictures (text, icons) that looks the same as the
// browser's own PNG, which stores four bytes a pixel, at a fraction of the size. Transparency is not kept.

const MAX_COLORS = 256;
const ROUNDS = 6;

// Median cut: splits the colors into boxes until there are enough, always the box with the most to gain.
function startPalette(colors) {
    const describe = (list) => {
        let best = { spread: -1 };
        for (let channel = 0; channel < 3; channel++) {
            let min = 255, max = 0;
            for (const color of list) {
                min = Math.min(min, color[channel]);
                max = Math.max(max, color[channel]);
            }
            if (max - min > best.spread) best = { spread: max - min, channel };
        }
        const weight = list.reduce((sum, color) => sum + color[3], 0);
        return { list, channel: best.channel, score: best.spread * weight };
    };
    const boxes = [describe(colors)];
    while (boxes.length < MAX_COLORS) {
        boxes.sort((a, b) => b.score - a.score);
        if (!(boxes[0].score > 0)) break;
        const { list, channel } = boxes.shift();
        list.sort((a, b) => a[channel] - b[channel]);
        const half = list.reduce((sum, color) => sum + color[3], 0) / 2;
        let cut = 0;
        for (let sum = 0; cut < list.length - 1 && sum < half; cut++) sum += list[cut][3];
        cut = Math.max(1, cut);
        boxes.push(describe(list.slice(0, cut)), describe(list.slice(cut)));
    }
    return boxes.map(({ list }) => list.reduce((most, color) => (color[3] > most[3] ? color : most)).slice(0, 3));
}

function nearest(palette, color) {
    let best = 0, bestDistance = Infinity;
    for (let i = 0; i < palette.length; i++) {
        const r = palette[i][0] - color[0], g = palette[i][1] - color[1], b = palette[i][2] - color[2];
        const distance = 2 * r * r + 4 * g * g + 3 * b * b; // The eye is most sensitive to green.
        if (distance < bestDistance) {
            bestDistance = distance;
            best = i;
        }
    }
    return best;
}

// `colors` is [[r, g, b, weight]].
function choosePalette(colors) {
    let palette = startPalette([...colors]);
    for (let round = 0; round < ROUNDS; round++) {
        const sums = palette.map(() => [0, 0, 0, 0]);
        for (const color of colors) {
            const sum = sums[nearest(palette, color)];
            for (let i = 0; i < 3; i++) sum[i] += color[i] * color[3];
            sum[3] += color[3];
        }
        palette = palette.map((old, i) => (sums[i][3] ? sums[i].slice(0, 3).map((value) => Math.round(value / sums[i][3])) : old));
    }
    return palette;
}

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n;
});

function chunk(type, data) {
    const bytes = new Uint8Array(12 + data.length);
    const view = new DataView(bytes.buffer);
    view.setUint32(0, data.length);
    bytes.set(new TextEncoder().encode(type), 4);
    bytes.set(data, 8);
    let crc = 0xffffffff;
    for (let i = 4; i < 8 + data.length; i++) crc = CRC_TABLE[(crc ^ bytes[i]) & 255] ^ (crc >>> 8);
    view.setUint32(8 + data.length, crc ^ 0xffffffff);
    return bytes;
}

export async function canvasToPalettePng(canvas) {
    const { width, height } = canvas;
    const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
    const pixels = new Uint32Array(data.buffer); // 0xAABBGGRR
    const counts = new Map();
    for (const pixel of pixels) counts.set(pixel, (counts.get(pixel) ?? 0) + 1);

    // By the square root of how often a color is used, so the background doesn't take the icons' share.
    const colors = [...counts].map(([pixel, count]) => [pixel & 255, (pixel >> 8) & 255, (pixel >> 16) & 255, Math.sqrt(count)]);
    // The most used colors are kept exactly: the averages would shift the background and the text.
    const palette = choosePalette(colors);
    for (const color of [...colors].sort((a, b) => b[3] - a[3]).slice(0, 8)) palette[nearest(palette, color)] = color.slice(0, 3);

    const indexOf = new Map([...counts.keys()].map((pixel, i) => [pixel, nearest(palette, colors[i])]));
    const rows = new Uint8Array((width + 1) * height); // Each row starts with its filter, 0 for none.
    for (let y = 0, from = 0, to = 0; y < height; y++) {
        to++;
        for (let x = 0; x < width; x++) rows[to++] = indexOf.get(pixels[from++]);
    }
    const packed = new Uint8Array(await new Response(
        new Blob([rows]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());

    const header = new Uint8Array(13);
    const view = new DataView(header.buffer);
    view.setUint32(0, width);
    view.setUint32(4, height);
    header.set([8, 3], 8); // 8 bits a pixel, from a palette.
    return new Blob([
        Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
        chunk("IHDR", header), chunk("PLTE", Uint8Array.from(palette.flat())), chunk("IDAT", packed), chunk("IEND", new Uint8Array(0)),
    ], { type: "image/png" });
}
