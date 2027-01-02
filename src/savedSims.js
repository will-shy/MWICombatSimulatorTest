// Storage for saved sims, in IndexedDB because a result can outgrow localStorage. Two stores under one id:
// "summaries" holds what the list shows, "sims" the setup and the full result, read only when one is loaded.

const DB_NAME = "mwiSavedSims";
const STORES = ["summaries", "sims"];

const settled = (request) => new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
});

let opening = null;
function openDb() {
    opening ??= (() => {
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => STORES.forEach((name) => request.result.createObjectStore(name, { keyPath: "id" }));
        return settled(request).catch((error) => {
            opening = null;
            throw error;
        });
    })();
    return opening;
}

async function write(change) {
    const transaction = (await openDb()).transaction(STORES, "readwrite");
    await new Promise((resolve, reject) => {
        transaction.oncomplete = resolve;
        transaction.onerror = transaction.onabort = () => reject(transaction.error);
        change(transaction.objectStore("summaries"), transaction.objectStore("sims"));
    });
}

// `summary`: { id, savedAt, zoneHrid, difficultyTier, isDungeon, eph, runMinutes (dungeons), players }; `sim`: { setup, simResult }.
export function saveSim(summary, sim) {
    return write((summaries, sims) => {
        summaries.put(summary);
        sims.put({ id: summary.id, ...sim });
    });
}

// Adds runMinutes to a dungeon's summary, calculated from its result. Leaves a save deleted meanwhile deleted.
export async function fillRunMinutes(id, runMinutesOf) {
    const sim = await loadSim(id);
    return write((summaries) => {
        summaries.get(id).onsuccess = ({ target: { result: summary } }) => {
            if (summary) summaries.put({ ...summary, runMinutes: sim ? runMinutesOf(sim.simResult) : null });
        };
    });
}

export function deleteSim(id) {
    return write((summaries, sims) => {
        summaries.delete(id);
        sims.delete(id);
    });
}

// Newest first.
export async function listSims() {
    const all = await settled((await openDb()).transaction("summaries").objectStore("summaries").getAll());
    return all.sort((a, b) => b.savedAt - a.savedAt);
}

export async function loadSim(id) {
    return settled((await openDb()).transaction("sims").objectStore("sims").get(id));
}
