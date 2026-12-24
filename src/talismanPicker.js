// Talisman modifier dropdowns with the special modifiers coloured and listed first. A native
// <select> menu cannot be coloured on every platform (macOS draws it natively), so, like the ability
// pickers, each #selectTalismanModifier_* stays in the page (hidden) as the single source of truth and
// a Bootstrap dropdown drawn over it shows the options. Picking an item sets the select and fires its
// change event, so the existing talisman handlers keep working; code that sets select.value directly
// (imports, resets) is picked up by a per-element value hook.

function isSpecial(option) {
    return option.classList.contains("talisman-special");
}

function groupHeader(key, fallback) {
    const li = document.createElement("li");
    const h = document.createElement("h6");
    h.className = "dropdown-header";
    h.textContent = i18next.t(key, { defaultValue: fallback });
    li.appendChild(h);
    return li;
}

export function attachTalismanPicker(select) {
    const wrapper = document.createElement("div");
    wrapper.className = "dropdown ability-picker talisman-picker";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "form-select form-select-sm ability-picker-toggle";
    toggle.setAttribute("data-bs-toggle", "dropdown");
    toggle.setAttribute("aria-expanded", "false");

    const menu = document.createElement("ul");
    menu.className = "dropdown-menu ability-picker-menu";

    select.classList.add("d-none");
    select.insertAdjacentElement("afterend", wrapper);
    wrapper.append(toggle, menu);

    // The menu mirrors the select's options (their text, order and disabled state): "Empty", then the
    // special modifiers under their own header, then the rest. Rebuilt every time it opens, since the
    // talisman UI disables options as modifiers are picked.
    const renderMenu = () => {
        const items = [];
        const addItem = (option) => {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "dropdown-item";
            button.dataset.value = option.value;
            button.textContent = option.textContent;
            if (isSpecial(option)) button.classList.add("talisman-special");
            if (option.value === select.value) button.classList.add("active");
            if (option.disabled) {
                button.disabled = true;
                button.classList.add("disabled");
            }
            const li = document.createElement("li");
            li.appendChild(button);
            items.push(li);
        };
        const options = Array.from(select.options);
        options.filter((o) => !o.value).forEach(addItem);
        const special = options.filter((o) => o.value && isSpecial(o));
        const normal = options.filter((o) => o.value && !isSpecial(o));
        if (special.length) {
            items.push(groupHeader("common:talisman.specialGroup", "Special"));
            special.forEach(addItem);
        }
        if (normal.length) {
            items.push(groupHeader("common:talisman.normalGroup", "Normal"));
            normal.forEach(addItem);
        }
        menu.replaceChildren(...items);
    };

    const renderToggle = () => {
        const option = select.selectedOptions[0];
        const label = document.createElement("span");
        label.className = "ability-picker-label";
        label.textContent = option ? option.textContent : "";
        toggle.replaceChildren(label);
        toggle.title = option && option.value ? option.textContent : "";
        toggle.disabled = select.disabled;
        toggle.classList.toggle("talisman-special", !!option && !!option.value && isSpecial(option));
    };

    wrapper.addEventListener("show.bs.dropdown", renderMenu);
    menu.addEventListener("click", (event) => {
        const item = event.target.closest(".dropdown-item");
        if (!item || item.disabled) return;
        if (select.value !== item.dataset.value) {
            select.value = item.dataset.value;
            select.dispatchEvent(new Event("change", { bubbles: true }));
        }
    });

    // Keep the toggle in step with the select however it changes (value, disabled, option names).
    select.addEventListener("change", renderToggle);
    for (const prop of ["value", "selectedIndex"]) {
        const native = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, prop);
        Object.defineProperty(select, prop, {
            configurable: true,
            get() { return native.get.call(this); },
            set(v) { native.set.call(this, v); renderToggle(); },
        });
    }
    new MutationObserver(renderToggle).observe(select, {
        attributes: true, attributeFilter: ["disabled"], subtree: true, childList: true, characterData: true,
    });

    renderMenu();
    renderToggle();
}
