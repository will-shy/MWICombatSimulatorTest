// The summary at the top of Simulation Results: the headline numbers of the shown player as tiles,
// a table comparing the whole party, and
// the problems no tile shows (out of mana, level gap) as warnings under them. Deaths color their own tile.

const ONE_SECOND = 1e9;
const ONE_HOUR = 60 * 60 * ONE_SECOND;
// Warnings turn from orange to red from here on.
const OUT_OF_MANA_BAD = 0.1;
const DEATHS_PER_HOUR_BAD = 1;
// A mana gap shorter than this share of the run is noise.
const OUT_OF_MANA_MIN = 0.001;

export const whole = (value) => Math.round(value).toLocaleString();
export const decimals = (value, digits) => value.toLocaleString(undefined, { maximumFractionDigits: digits });

export function outOfManaShare(simResult, player) {
    const stat = simResult.playerRanOutOfMana?.[player] && simResult.playerRanOutOfManaTime?.[player];
    if (!stat) return 0;
    const open = stat.isOutOfMana ? simResult.simulatedTime - stat.startTimeForOutOfMana : 0;
    return (stat.totalTimeForOutOfMana + open) / simResult.simulatedTime;
}

export function damageOf(simResult, player) {
    let total = 0;
    for (const abilities of Object.values(simResult.attacks?.[player] ?? {})) {
        for (const hits of Object.values(abilities)) {
            for (const [damage, count] of Object.entries(hits)) {
                if (damage !== "miss") total += Number(damage) * count;
            }
        }
    }
    return total;
}

export const experienceOf = (simResult, player) =>
    Object.values(simResult.experienceGained?.[player] ?? {}).reduce((sum, value) => sum + value, 0);
export const deathsPerHour = (simResult, player) => (simResult.deaths?.[player] ?? 0) / (simResult.simulatedTime / ONE_HOUR);
export const deathLevelOf = (deaths) => deaths >= DEATHS_PER_HOUR_BAD ? "bad" : deaths > 0 ? "warn" : "";
export const manaLevelOf = (share) => share >= OUT_OF_MANA_BAD ? "bad" : share >= OUT_OF_MANA_MIN ? "warn" : "";

// One row per simulated player: DPS with its share of the party's, deaths/h and time out of mana.
// Clicking a row opens that player's tab. Nothing for a solo run.
function renderTeamTable(simResult, shownPlayer) {
    const table = document.getElementById("resultTeam");
    const players = Object.keys(simResult.dropRateMultiplier ?? {}).sort();
    table.classList.toggle("d-none", players.length < 2);
    if (players.length < 2) return;

    const damage = Object.fromEntries(players.map((player) => [player, damageOf(simResult, player)]));
    const partyDamage = Object.values(damage).reduce((sum, value) => sum + value, 0);
    table.tBodies[0].replaceChildren(...players.map((player) => {
        const deaths = deathsPerHour(simResult, player);
        const outOfMana = outOfManaShare(simResult, player);
        const tab = document.getElementById(player + "-tab");
        const row = document.createElement("tr");
        row.classList.toggle("shown", player === shownPlayer);
        const cell = (text, level) => {
            const td = row.insertCell();
            td.textContent = text;
            if (level) td.className = level;
        };
        cell(tab.textContent.trim());
        cell(decimals(damage[player] * ONE_SECOND / simResult.simulatedTime, 1));
        cell(partyDamage > 0 ? Math.round(100 * damage[player] / partyDamage) + "%" : "-");
        cell(decimals(deaths, 2), deathLevelOf(deaths));
        cell((outOfMana * 100).toFixed(1) + "%", manaLevelOf(outOfMana));
        row.addEventListener("click", () => tab.click());
        return row;
    }));
}

function labelled(className, i18nKey, value, level) {
    const box = document.createElement("div");
    box.className = className + (level ? " " + level : "");
    const label = document.createElement("span");
    label.className = "summary-label";
    label.setAttribute("data-i18n", i18nKey);
    const number = document.createElement("span");
    number.className = "summary-value";
    number.textContent = value;
    box.append(label, number);
    return box;
}

// Minutes per completed run, up to the last finished one; null without a completed run.
export function dungeonRunMinutes(simResult) {
    if (!(simResult.dungeonsCompleted > 0)) return null;
    return (simResult.lastDungeonFinishTime || simResult.lastEncounterFinishTime || simResult.simulatedTime)
        / ONE_HOUR * 60 / simResult.dungeonsCompleted;
}

// Dungeon runs completed and failed, and the hours they took: the label's text goes on with the hours.
export function dungeonRuns(simResult) {
    return {
        labelKey: "common:resultSummary.dungeonRuns",
        value: `${whole(simResult.dungeonsCompleted ?? 0)} / ${whole(simResult.dungeonsFailed ?? 0)}`,
        hours: `(${decimals(simResult.simulatedTime / ONE_HOUR, 1)}h)`,
    };
}

function smallButton(i18nKey, className, onClick) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-sm " + className;
    button.setAttribute("data-i18n", i18nKey);
    button.addEventListener("click", onClick);
    return button;
}

// Under the profit: the button that loads the prices, then a switch for the price drops sell at.
function profitControls(hasPrices, { dropPriceSide, onGetPrices, onDropPriceSide }) {
    const controls = document.createElement("div");
    controls.className = "profit-controls";
    if (!hasPrices) {
        controls.append(smallButton("common:getPrices", "btn-outline-secondary", async ({ currentTarget: button }) => {
            button.disabled = true;
            await onGetPrices();
            // Still on screen only if loading failed.
            button.disabled = false;
        }));
        return controls;
    }
    for (const [side, key] of [["ask", "common:resultSummary.sellAsk"], ["bid", "common:resultSummary.sellBid"]]) {
        const active = dropPriceSide === side;
        const button = smallButton(key, active ? "btn-secondary" : "btn-outline-secondary", () => {
            if (!active) onDropPriceSide(side);
        });
        button.setAttribute("aria-pressed", active);
        controls.append(button);
    }
    return controls;
}

// `encounters` is { labelKey, value }, encounters per hour or a dungeon's average run time; `drops` the expected drops of the
// whole run (item hrid -> amount); `profit` the expected profit of the whole run, null without prices.
export function renderResultSummary(simResult, player, { encounters, drops, profit, ...priceControls }) {
    const hours = simResult.simulatedTime / ONE_HOUR;
    const xp = experienceOf(simResult, player);
    const deaths = deathsPerHour(simResult, player);
    const outOfMana = outOfManaShare(simResult, player);
    const levelGap = simResult.debuffOnLevelGap?.[player] ?? 0;

    const tiles = [
        labelled("summary-tile", encounters.labelKey, encounters.value),
        labelled("summary-tile", "common:resultSummary.dps", decimals(damageOf(simResult, player) * ONE_SECOND / simResult.simulatedTime, 1)),
        labelled("summary-tile", "common:resultSummary.xp", whole(xp / hours)),
        labelled("summary-tile", "common:resultSummary.deaths", decimals(deaths, 2), deathLevelOf(deaths)),
    ];
    if (simResult.isDungeon) {
        const runs = dungeonRuns(simResult);
        const tile = labelled("summary-tile", runs.labelKey, runs.value);
        // Beside the translated text, not in it: translating replaces an element's content.
        const label = document.createElement("span");
        label.className = "summary-label";
        const text = tile.firstElementChild;
        text.className = "";
        text.replaceWith(label);
        label.append(text, " " + runs.hours);
        tiles.splice(1, 0, tile);
    }
    for (const [hrid, amount] of drops) {
        if (hrid.endsWith("_key_fragment")) {
            tiles.push(labelled("summary-tile", "itemNames." + hrid, decimals(amount / hours, 3) + "/h"));
        }
    }
    if (drops.size > 0) {
        const tile = labelled("summary-tile", "common:resultSummary.profit", profit === null ? "—" : whole(profit / hours),
            profit < 0 ? "bad" : "");
        tile.id = "summaryProfit";
        tile.append(profitControls(profit !== null, priceControls));
        tiles.push(tile);
    }

    const warnings = [];
    if (outOfMana >= OUT_OF_MANA_MIN) {
        warnings.push(labelled("summary-warning", "common:resultSummary.outOfMana", (outOfMana * 100).toFixed(1) + "%",
            manaLevelOf(outOfMana)));
    }
    if (levelGap < 0) {
        warnings.push(labelled("summary-warning", "common:resultSummary.levelGap", (levelGap * 100).toFixed(1) + "%", "warn"));
    }

    renderTeamTable(simResult, player);
    document.getElementById("resultSummaryTiles").replaceChildren(...tiles);
    document.getElementById("resultSummaryWarnings").replaceChildren(...warnings);
}
