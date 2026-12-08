// Ability dropdowns with icons. A native <select> cannot draw images, so each #selectAbility_N stays
// in the page (hidden) as the single source of truth, and a Bootstrap dropdown drawn over it shows
// the ability icons, grouped by stab / slash / smash / ranged / magic / heal / buff (except the
// special-ability slot, a plain list). Picking an item
// sets the select and fires its change event, so every existing handler keeps working; code that sets
// select.value directly (imports, slot swaps) is picked up by a per-element value hook.

import abilityDetailMap from "./combatsimulator/data/abilityDetailMap.json";
import { ABILITY_GROUPS, abilityBookLevel, abilityGroup } from "./combatsimulator/playerAbilities.js";

const SPRITE = "abilities_sprite.svg";
const pickers = [];

function abilityName(hrid) {
    return i18next.t("abilityNames." + hrid, { defaultValue: abilityDetailMap[hrid]?.name ?? hrid });
}

function groupName(group) {
    if (group === "heal" || group === "buff") {
        return i18next.t("common:abilityGroups." + group, { defaultValue: group === "heal" ? "Heal" : "Buff" });
    }
    return i18next.t("combatStyleNames./combat_styles/" + group, { defaultValue: group });
}

function icon(hrid) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ability-picker-icon");
    svg.setAttribute("aria-hidden", "true");
    if (hrid) {
        const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
        use.setAttribute("href", `${SPRITE}#${hrid.split("/").pop()}`);
        svg.appendChild(use);
    }
    return svg;
}

function buildPicker(select, grouped) {
    const wrapper = document.createElement("div");
    wrapper.className = "dropdown ability-picker";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "form-select ability-picker-toggle";
    toggle.setAttribute("data-bs-toggle", "dropdown");
    toggle.setAttribute("aria-expanded", "false");

    const menu = document.createElement("ul");
    menu.className = "dropdown-menu ability-picker-menu";

    select.classList.add("d-none");
    select.insertAdjacentElement("afterend", wrapper);
    wrapper.append(toggle, menu);

    const picker = { select, toggle, menu };

    // The menu mirrors the select's options: "Empty" first, then each group that has abilities.
    picker.renderMenu = () => {
        const values = Array.from(select.options, (option) => option.value);
        const items = [];
        const addItem = (hrid) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "dropdown-item d-flex align-items-center gap-2";
            button.dataset.value = hrid;
            if (hrid === select.value) button.classList.add("active");
            const label = document.createElement("span");
            label.textContent = hrid ? abilityName(hrid)
                : i18next.t("characterSelectPage.slots.empty", { defaultValue: "Empty" });
            button.append(icon(hrid), label);
            const li = document.createElement("li");
            li.appendChild(button);
            items.push(li);
        };
        if (values.includes("")) addItem("");
        if (!grouped) {
            values.filter(Boolean).forEach(addItem);
            menu.replaceChildren(...items);
            return;
        }
        for (const group of ABILITY_GROUPS) {
            // Within a group, highest book level requirement first; ties keep the game's order.
            const hrids = values
                .filter((hrid) => hrid && abilityDetailMap[hrid] && abilityGroup(abilityDetailMap[hrid]) === group)
                .sort((a, b) => abilityBookLevel(b) - abilityBookLevel(a));
            if (hrids.length === 0) continue;
            const header = document.createElement("li");
            header.innerHTML = '<h6 class="dropdown-header"></h6>';
            header.firstChild.textContent = groupName(group);
            items.push(header);
            hrids.forEach(addItem);
        }
        menu.replaceChildren(...items);
    };

    picker.renderToggle = () => {
        const hrid = select.value;
        const label = document.createElement("span");
        label.className = "ability-picker-label";
        label.textContent = hrid ? abilityName(hrid)
            : i18next.t("characterSelectPage.slots.empty", { defaultValue: "Empty" });
        toggle.replaceChildren(icon(hrid), label);
        toggle.title = hrid ? abilityName(hrid) : "";
        toggle.disabled = select.disabled;
        for (const item of menu.querySelectorAll(".dropdown-item")) {
            item.classList.toggle("active", item.dataset.value === hrid);
        }
    };

    menu.addEventListener("click", (event) => {
        const item = event.target.closest(".dropdown-item");
        if (!item) return;
        if (select.value !== item.dataset.value) {
            select.value = item.dataset.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
        }
    });

    // Keep the shown ability in step with the select however it changes.
    select.addEventListener("change", picker.renderToggle);
    for (const prop of ["value", "selectedIndex"]) {
        const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
        Object.defineProperty(select, prop, {
            configurable: true,
            get() { return native.get.call(this); },
            set(v) { native.set.call(this, v); picker.renderToggle(); },
        });
    }
    new MutationObserver(picker.renderToggle).observe(select, { attributes: true, attributeFilter: ["disabled"] });

    picker.renderMenu();
    picker.renderToggle();
    return picker;
}

export function initAbilityPickers() {
    for (let i = 0; i < 5; i++) {
        const select = document.getElementById("selectAbility_" + i);
        // Slot 0 holds only special abilities (auras and the like): a short list, so no group headings.
        if (select) pickers.push(buildPicker(select, i !== 0));
    }
    // Names follow the language; translations load after this runs and can be switched later.
    const relabel = () => setTimeout(() => pickers.forEach((p) => { p.renderMenu(); p.renderToggle(); }), 50);
    for (const event of ["initialized", "loaded", "languageChanged"]) {
        i18next.on(event, relabel);
    }
}
