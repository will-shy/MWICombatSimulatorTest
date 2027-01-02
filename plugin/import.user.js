// ==UserScript==
// @name         [战斗模拟器]配装导入
// @version      1.8.23
// @description  配装导入模拟器
// @author       AstroV GPT DiamondMoo willshy
// @match        https://www.milkywayidle.com/*
// @match        https://www.milkywayidlecn.com/*
// @match        https://test.milkywayidle.com/*
// @match        https://test.milkywayidlecn.com/*
// @match        https://shykai.github.io/MWICombatSimulatorTest/*
// @match        *.github.io/MWICombatSimulator*
// @icon         data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA0OCA0OCI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJtd2lCZyIgeDE9IjAiIHkxPSIwIiB4Mj0iMSIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzNiMmE3OCIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzBmOGY4YSIvPjwvbGluZWFyR3JhZGllbnQ+PGxpbmVhckdyYWRpZW50IGlkPSJtd2lTaCIgeDE9IjAiIHkxPSIwIiB4Mj0iMCIgeTI9IjEiPjxzdG9wIG9mZnNldD0iMCIgc3RvcC1jb2xvcj0iIzJiMmY2MyIvPjxzdG9wIG9mZnNldD0iMSIgc3RvcC1jb2xvcj0iIzE0MzQ0ZiIvPjwvbGluZWFyR3JhZGllbnQ+PGcgaWQ9Im13aVN3Ij48cGF0aCBkPSJNMjQgM2wzIDR2MjNoLTZWN3oiIGZpbGw9IiNmNGY4ZmYiLz48cGF0aCBkPSJNMjQgM2wzIDR2MjNoLTN6IiBmaWxsPSIjYTliZGRiIi8+PHBhdGggZD0iTTE3IDMwaDE0djMuNEgxN3oiIGZpbGw9IiNmZmM5NGQiLz48cGF0aCBkPSJNMjIuNCAzMy40aDMuMlY0MGgtMy4yeiIgZmlsbD0iI2E4NjcyYSIvPjxjaXJjbGUgY3g9IjI0IiBjeT0iNDEuNSIgcj0iMi40IiBmaWxsPSIjZmZjOTRkIi8+PC9nPjwvZGVmcz48cmVjdCB3aWR0aD0iNDgiIGhlaWdodD0iNDgiIHJ4PSIxMiIgZmlsbD0idXJsKCNtd2lCZykiLz48cGF0aCBkPSJNMjQgN2wxNCA0LjVWMjNjMCA5LTYgMTUtMTQgMTguNUMxNiAzOCAxMCAzMiAxMCAyM1YxMS41eiIgZmlsbD0idXJsKCNtd2lTaCkiIHN0cm9rZT0iI2ZmYzk0ZCIgc3Ryb2tlLXdpZHRoPSIyIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8+PHVzZSBocmVmPSIjbXdpU3ciIHRyYW5zZm9ybT0icm90YXRlKDQ1IDI0IDI0KSIvPjx1c2UgaHJlZj0iI213aVN3IiB0cmFuc2Zvcm09InJvdGF0ZSgtNDUgMjQgMjQpIi8+PC9zdmc+
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addValueChangeListener
// @license      MIT
// @namespace    http://tampermonkey.net/
// @downloadURL https://raw.githubusercontent.com/will-shy/MWICombatSimulatorTest/prod/plugin/import.user.js
// @updateURL https://raw.githubusercontent.com/will-shy/MWICombatSimulatorTest/prod/plugin/import.user.js
// ==/UserScript==

const STORAGE_KEY = "mwi_combat_loadouts_v1";
const IMPORT_REQUEST_KEY = "mwi_import_request";
const UI_POS_GAME = "mwi_ui_pos_game_v1";
const UI_POS_SIM = "mwi_ui_pos_sim_v1";
const UI_POS_LAST_GAME = "mwi_ui_last_pos_game_v1";
const UI_POS_LAST_SIM = "mwi_ui_last_pos_sim_v1";
const UI_POS_PANEL_GAME = "mwi_panel_pos_game_v2";
const KEY_LAST_ACTIVE_CHAR = "mwi_last_active_char";
const KEY_FIRST_OPEN = "mwi_first_open";
const KEY_SIM_PANEL_OPEN = "mwi_sim_panel_open";
const KEY_SETTINGS = "mwi_settings_v1";
// 模拟器站点上的页面读不到油猴存储，所以在模拟器域名下把整份角色数据镜像到
// localStorage，给 optimization.html 之类的页面用。必须和 src/optimization.js 里的
// PLUGIN_MIRROR_KEY 保持一致。
const PAGE_MIRROR_KEY = "mwiPluginCharacters";
// 同一份数据也挂到页面 DOM 上。油猴的 localStorage 不一定和页面同源可见，但面板本身
// 就画在页面 DOM 里，所以这条通道一定通。页面优先读它。
const PAGE_MIRROR_NODE_ID = "mwi-plugin-data";
const PAGE_MIRROR_EVENT = "mwi-plugin-data";
const TAB_INSTANCE_ID = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
const HOST = location.hostname;
// 本地 webpack dev server 也算模拟器页面，否则点配装会走"复制到剪贴板"分支，
// 而不是直接填进模拟器的导入框。脚本头里不再匹配 localhost，本地调试时请在
// 油猴里自行加一条用户匹配规则。
const IS_LOCAL_SIM = ["localhost", "127.0.0.1", "[::1]", "::1"].includes(HOST);
const IS_SIM = HOST.includes(".github.io") || IS_LOCAL_SIM;
// 模拟器站点上只有主页（index.html）放配装按钮和面板；optimization.html 等其他页面
// 只需要数据镜像，不画界面。
const IS_SIM_MAIN_PAGE = IS_SIM && /\/(index\.html)?$/.test(location.pathname);
const IS_MILKY = HOST.includes("milkywayidle");
const IS_TEST = HOST.includes("test.milkywayidle");
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
let currentScale = 1.0;
let panelPositionLock = { horizontal: "right", vertical: "bottom" };

function safeJSONParse(s, f = null) { try { return JSON.parse(s); } catch { return f } }
function nowTs() { return Date.now(); }

// 提示条。放在模块作用域：importLoadoutToSimulator、buildSettingsModal 等都在
// createFloatingUI 的闭包之外，之前调用会直接抛 ReferenceError。元素按需创建，
// 样式挂在 #mwi-toast 上，面板还没初始化时也能提示。
let toastTimer = null;
function showToast(msg) {
  let toast = document.getElementById("mwi-toast");
  if (!toast) {
    if (!document.body) return;
    toast = document.createElement("div");
    toast.id = "mwi-toast";
    document.body.appendChild(toast);
  }
  toast.innerText = msg;
  toast.style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.style.opacity = "0", 1500);
}

const DEFAULT_SETTINGS = {
  READ_ONLY_IRONCOW: false,
  BLOCK_TEST_SERVERS: true,
  ENABLE_AUTO_READ_ON_ENTER: true,
  SIM_SCALE: 1.0,
  MWI_SCALE: 1.0,
  SIM_THEME: "follow",
  GAME_THEME: "dark",
  LOADOUT_BLOCK_WORDS: [],
  LANGUAGE: "en"
};

// 界面文案。默认英文，设置面板里可切到中文。{name} 这种占位符由 t() 替换。
const I18N = {
  en: {
    floatingBtnTitle: "Loadout import (drag to move)",
    panelTitle: "Loadout Import",
    closePanel: "Close",
    notSelected: "(none selected)",
    notRead: "(not read yet)",
    lastSynced: "Last synced: {time}",
    slot: "Slot",
    character: "Character",
    refresh: "Refresh",
    refreshOk: "Refreshed",
    refreshFail: "Refresh failed",
    charDetail: "Character details",
    charDetailCount: "Character details · Shrines {shrines} · Abilities {abilities} · Items {items}",
    exportChar: "Export character",
    exportCharTitle: "Download this character (loadouts, ability levels, owned items) as a file the Optimization 2 page can import",
    exportedChar: "Exported {name}",
    pickCharacter: "Select a character",
    noCharData: "No data for this character",
    shrines: "Guild shrines",
    abilityLevels: "Ability levels",
    noShrineData: "No shrine data. Refresh on the game page.",
    noAbilityData: "No ability data. Refresh on the game page.",
    loadouts: "Loadouts",
    noCharacters: "No characters read yet",
    noLoadouts: "This character has no loadouts",
    allBlocked: "All loadouts are hidden by the block words",
    confirmDelete: "Delete character {name} from local storage?",
    unknownChar: "Unknown character",
    unknownLoadout: "Unknown loadout",
    copiedLoadout: "Copied [{char}] - [{loadout}]",
    copied: "Loadout data copied",
    copyFail: "Copy failed, please copy manually",
    importFail: "Import failed",
    importedToSlot: "Imported loadout to slot {slot}",
    settings: "Settings",
    settingsTitle: "Loadout Import Settings",
    setLanguage: "Language",
    setReadOnlyIroncow: "Hide standard characters",
    setBlockTest: "Hide test server characters",
    setAutoRead: "Read character on entering the game",
    slotBoundTo: "Slot {slot}: {char} - {loadout}",
    slotNotBound: "Slot {slot}: not bound (import a loadout to bind it)",
    slotBindingMissing: "Slot {slot}: bound loadout no longer exists",
    unbind: "Unbind",
    unbindAll: "Clear all",
    bindingsCleared: "All slot bindings cleared",
    setBlockWords: "Loadout name block words",
    blockWordsPlaceholder: "One block word per line, e.g.:\nGathering\nBoss",
    saveBlockWords: "Save",
    setSimScale: "Simulator scale",
    setMwiScale: "MWI scale",
    scaleSaved: "Scale saved: {scale}×",
    setSimTheme: "Simulator theme",
    setGameTheme: "MWI page theme",
    themeFollow: "Follow",
    themeDark: "Dark",
    themeLight: "Light",
    partyReadLoadout: "Read loadout",
    partyReadProfile: "Read profile",
    partyCopy: "Copy",
    partyReading: "Reading…",
    partyCopied: "Copied {name}",
    partyNotRead: "Not read yet",
    partyLoadoutChanged: "They changed their party loadout since: read it again",
    partyNoGame: "Can't reach the game page data",
    partyReadFail: "No reply for {name}",
    partyNoLoadout: "{name} has no party loadout selected",
    partySelfLive: "Your party loadout (saved characters)",
    partySelfNoLoadout: "Select a party loadout first",
    partyOwnLive: "Your character (saved characters)",
    partyOwnTitle: "From the characters this browser has read, the same list as the plugin panel",
    partyLabel: "Party",
    partyLoad: "Load party",
    partyLoaded: "Loaded {n} party member(s)",
    partyMissing: "Missing loadout or profile: {names}",
    partyNone: "No party read yet: open the party page in the game",
    partyStateReady: "loaded",
    partyStateNoLoadout: "no loadout",
    partyStateNoProfile: "no profile",
    partyStateStale: "loadout changed",
    planetLoadouts: "Planet loadouts",
    planetAllTiers: "All tiers",
    planetHint: "Pick a planet and tier, then the loadout for each ironcow character. All tiers counts for every tier without its own config. The game's My Party page warns when a loadout doesn't match or nothing is configured.",
    planetAdd: "Add config",
    planetEditing: "Edit config",
    planetEditBtn: "Edit",
    planetFilled: "Filled in with the loadouts selected in the party. Save to keep them.",
    planetLoadTitle: "Load this team, planet and tier into the simulator",
    planetNew: "New",
    planetSave: "Save",
    planetDelete: "Delete",
    planetPlanet: "Planet",
    planetTier: "Tier",
    planetSaved: "Saved: {title}",
    planetPickOne: "Pick a loadout for at least one character",
    planetEmpty: "No configs yet",
    planetNotSet: "(not set)",
    planetInherited: "(all tiers: {loadout})",
    planetLoadoutGone: "loadout no longer exists",
    planetNoChars: "No ironcow characters read yet: open the game once with each of them",
    planetWrong: "{name}: should use \"{want}\", now \"{have}\"",
    planetNone: "{name}: should use \"{want}\", no party loadout selected",
    planetGone: "{name}: the loadout set here no longer exists, pick another",
    planetUnset: "Not configured: {names}",
    planetNoConfig: "Not configured",
    planetOk: "Loadouts match",
    planetEdit: "Set up",
    partyBannerHint: "Read what's missing on the game's party page (Read loadout / Read profile)",
    shrine_force: "Shrine of Force",
    shrine_tempo: "Shrine of Tempo",
    shrine_spirit: "Shrine of Spirit",
    shrine_scholar: "Shrine of Scholar"
  },
  zh: {
    floatingBtnTitle: "配装导入（可拖动）",
    panelTitle: "配装导入",
    closePanel: "关闭配装导入",
    notSelected: "（未选择）",
    notRead: "（未读取）",
    lastSynced: "最后同步：{time}",
    slot: "序号",
    character: "角色",
    refresh: "刷新",
    refreshOk: "刷新成功",
    refreshFail: "刷新失败",
    charDetail: "角色详情",
    charDetailCount: "角色详情 · 神龛 {shrines} · 技能 {abilities} · 物品 {items}",
    exportChar: "导出角色",
    exportCharTitle: "把这个角色（配装、技能等级、拥有的物品）下载成文件，可在配装优化 2 页面导入",
    exportedChar: "已导出 {name}",
    pickCharacter: "请选择角色",
    noCharData: "该角色暂无数据",
    shrines: "公会神龛",
    abilityLevels: "技能等级",
    noShrineData: "未读取到神龛数据，请在游戏页刷新",
    noAbilityData: "未读取到技能数据，请在游戏页刷新",
    loadouts: "配装",
    noCharacters: "暂无已读取角色",
    noLoadouts: "该角色暂无配装",
    allBlocked: "没有符合当前屏蔽规则的配装",
    confirmDelete: "确定从本地删除角色 {name} 吗？",
    unknownChar: "未知角色",
    unknownLoadout: "未知配装",
    copiedLoadout: "已复制【{char}】-【{loadout}】",
    copied: "已复制配装数据",
    copyFail: "复制失败，请手动复制",
    importFail: "导入失败",
    importedToSlot: "已导入配装到序号{slot}",
    settings: "设置",
    settingsTitle: "配装导入 设置",
    setLanguage: "语言",
    setReadOnlyIroncow: "屏蔽标准角色",
    setBlockTest: "屏蔽测试服角色",
    setAutoRead: "进入游戏时读取角色配置",
    slotBoundTo: "序号{slot}：{char} - {loadout}",
    slotNotBound: "序号{slot}：未绑定（导入一套配装即绑定）",
    slotBindingMissing: "序号{slot}：绑定的配装已不存在",
    unbind: "解除绑定",
    unbindAll: "全部清除",
    bindingsCleared: "已清除所有序号绑定",
    setBlockWords: "配装名称屏蔽词",
    blockWordsPlaceholder: "每行一个屏蔽词，例如：\n采集\nBoss",
    saveBlockWords: "保存屏蔽词",
    setSimScale: "战斗模拟器缩放倍率",
    setMwiScale: "MWI缩放倍率",
    scaleSaved: "缩放倍率已保存: {scale}×",
    setSimTheme: "战斗模拟器主题",
    setGameTheme: "MWI页面主题",
    themeFollow: "跟随",
    themeDark: "黑暗",
    themeLight: "明亮",
    partyReadLoadout: "读取配装",
    partyReadProfile: "读取资料",
    partyCopy: "复制",
    partyReading: "读取中…",
    partyCopied: "已复制 {name}",
    partyNotRead: "未读取",
    partyLoadoutChanged: "队员已换了组队配装，请重新读取",
    partyNoGame: "读不到游戏页面数据",
    partyReadFail: "{name} 没有返回数据",
    partyNoLoadout: "{name} 没有选择组队配装",
    partySelfLive: "自己的组队配装（已读取的角色）",
    partySelfNoLoadout: "请先选择组队配装",
    partyOwnLive: "自己的角色（已读取的角色）",
    partyOwnTitle: "来自本浏览器读取过的角色，和插件面板里的角色列表是同一份",
    partyLabel: "队伍",
    partyLoad: "载入队伍",
    partyLoaded: "已载入 {n} 名队员",
    partyMissing: "缺少配装或资料：{names}",
    partyNone: "还没有读到队伍：请在游戏里打开组队页",
    partyStateReady: "已载入",
    partyStateNoLoadout: "缺配装",
    partyStateNoProfile: "缺资料",
    partyStateStale: "配装已变更",
    planetLoadouts: "星球配装",
    planetAllTiers: "所有难度",
    planetHint: "选星球和难度，再给每个铁牛角色指定配装。难度选“所有难度”时，对没有单独配置的难度都生效。游戏的“我的队伍”页会在配装不符或没有配置时警告。",
    planetAdd: "新增配置",
    planetEditing: "修改配置",
    planetEditBtn: "修改",
    planetFilled: "已填入队伍当前选择的配装，点保存生效",
    planetLoadTitle: "把这支队伍、星球和难度载入模拟器",
    planetNew: "新增",
    planetSave: "保存",
    planetDelete: "删除",
    planetPlanet: "星球",
    planetTier: "难度",
    planetSaved: "已保存：{title}",
    planetPickOne: "请至少给一个角色选择配装",
    planetEmpty: "还没有配置",
    planetNotSet: "（未设置）",
    planetInherited: "（同所有难度：{loadout}）",
    planetLoadoutGone: "配装已不存在",
    planetNoChars: "还没有读取过铁牛角色：请先用各角色打开一次游戏",
    planetWrong: "{name}：应使用「{want}」，当前是「{have}」",
    planetNone: "{name}：应使用「{want}」，当前没有选择组队配装",
    planetGone: "{name}：设置的配装已不存在，请重新设置",
    planetUnset: "未配置：{names}",
    planetNoConfig: "未配置",
    planetOk: "配装正确",
    planetEdit: "设置",
    partyBannerHint: "缺的数据请到游戏组队页点「读取配装」「读取资料」",
    shrine_force: "力量神龛",
    shrine_tempo: "节奏神龛",
    shrine_spirit: "精神神龛",
    shrine_scholar: "学者神龛"
  }
};

// 设置还没读到时（脚本刚启动）按默认英文走。
function currentLang() {
  const lang = window.__mwi_settings_cache?.LANGUAGE;
  return I18N[lang] ? lang : DEFAULT_SETTINGS.LANGUAGE;
}

function t(key, vars) {
  const s = I18N[currentLang()][key] ?? I18N.en[key] ?? key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

// 切语言：静态文案就地换，面板里的动态内容（角色、配装、详情）整体重画。
function applyLanguage() {
  applyStaticTexts();
  window.__mwi_panel?.refresh?.();
  if (IS_MILKY) schedulePartyTick();
  renderPlanetPresets();
}

// 静态文案挂 data-mwi-i18n（文本）、data-mwi-i18n-title（title）、
// data-mwi-i18n-placeholder，切语言时统一刷新；动态内容由各自的 render 重画。
function applyStaticTexts(scope = document) {
  if (!scope) return;
  scope.querySelectorAll("[data-mwi-i18n]").forEach(el => { el.innerText = t(el.dataset.mwiI18n); });
  scope.querySelectorAll("[data-mwi-i18n-title]").forEach(el => { el.title = t(el.dataset.mwiI18nTitle); });
  scope.querySelectorAll("[data-mwi-i18n-placeholder]").forEach(el => { el.placeholder = t(el.dataset.mwiI18nPlaceholder); });
}

GM_addStyle(`
.mwi-ui { box-sizing: border-box; font-family: -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto; user-select: none !important; }
#mwi-floating-btn, #mwi-panel, #mwi-panel * { -webkit-user-select:none !important; -moz-user-select:none !important; user-select:none !important; }
#mwi-floating-btn{position:fixed;left:12px;top:25%;z-index:2147483647;width:40px;height:40px;touch-action:none;border-radius:10px;cursor:grab;box-shadow:0 3px 10px rgba(0,0,0,0.35);transition:box-shadow .18s,filter .18s}
#mwi-floating-btn:hover{box-shadow:0 0 0 2px #ffc94d,0 4px 14px rgba(0,0,0,0.45);filter:brightness(1.12)}
#mwi-floating-btn svg{display:block;width:100%;height:100%;pointer-events:none}
#mwi-panel{position:fixed;left:60px;top:24%;width:360px;max-height:560px;overflow:auto;z-index:2147483646;border-radius:12px;padding:12px;display:none;flex-direction:column;gap:8px;box-shadow:0 18px 38px rgba(0,0,0,0.25);border:1px solid var(--mwi-panel-border);font-size:14px}
#mwi-panel-drag-handle{cursor:grab;touch-action:none}
.mwi-row{display:flex;flex-wrap:wrap;gap:8px}
.mwi-title { font-size: 16px !important; }
.mwi-section-label { font-size: 12px !important; }
.mwi-btn-text { font-size: 14px !important; }
.mwi-small-muted{font-size:12px !important;color:var(--mwi-muted,#888)}
.mwi-slot-btn{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;cursor:pointer;transition:all .12s;border:1px solid var(--mwi-btn-border);font-size:14px !important;}
.mwi-item-btn{height:32px;min-width:110px;border-radius:8px;padding:0 8px;display:flex;align-items:center;justify-content:center;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:all .12s;border:1px solid var(--mwi-btn-border);font-size:14px !important;}
.mwi-delete-btn{margin-left:6px;color:var(--mwi-danger,#ff6b6b);cursor:pointer;font-weight:700;font-size:14px !important;}
.mwi-active{box-shadow:0 6px 12px rgba(0,0,0,0.12);}
.mwi-item-btn:hover, .mwi-slot-btn:hover { transform:translateY(-2px); box-shadow:0 6px 12px rgba(0,0,0,0.08); }
.mwi-item-btn.selected{border-color:var(--mwi-accent,#69a8ff); background:var(--mwi-selected-bg,#e0efff); color:var(--mwi-selected-color,#111);}
.mwi-slot-btn.selected{border-color:var(--mwi-accent,#69a8ff); background:var(--mwi-selected-bg,#e0efff); color:var(--mwi-selected-color,#111);}
.mwi-slot-btn.mwi-bound{position:relative}
.mwi-slot-btn.mwi-bound::after{content:"";position:absolute;right:3px;top:3px;width:6px;height:6px;border-radius:50%;background:var(--mwi-accent,#69a8ff)}
#mwi-slot-binding{display:flex;align-items:center;gap:8px;font-size:12px !important;min-height:18px}
#mwi-slot-binding-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mwi-slot-unbind,#mwi-slot-unbind-all{cursor:pointer;color:var(--mwi-danger,#ff6b6b);white-space:nowrap}
#mwi-char-detail{border:1px solid var(--mwi-btn-border);border-radius:8px;padding:6px 8px}
#mwi-char-detail>summary{cursor:pointer;list-style:none;font-size:12px !important;color:var(--mwi-muted,#888)}
#mwi-char-detail>summary::-webkit-details-marker{display:none}
#mwi-char-detail>summary::before{content:"▸ "}
#mwi-char-detail[open]>summary::before{content:"▾ "}
.mwi-detail-group{margin-top:8px}
.mwi-detail-grid{display:grid;grid-template-columns:1fr auto;gap:2px 10px;font-size:12px;margin-top:4px}
.mwi-detail-grid>div{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mwi-detail-lv{text-align:right;font-variant-numeric:tabular-nums;color:var(--mwi-muted,#888)}
#mwi-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:12%;padding:8px 12px;border-radius:8px;background:rgba(0,0,0,0.75);color:#fff;opacity:0;transition:opacity .25s;font-size:13px;pointer-events:none;z-index:2147483648}
:root.mwi-theme-light {
  --mwi-bg: #ffffff;
  --mwi-fg:#111;
  --mwi-muted:#666;
  --mwi-selected-bg:#fff4d2;
  --mwi-selected-color:#111;
  --mwi-accent:#ffca7a;
  --mwi-danger:#c0392b;
  --mwi-panel-border:rgba(0,0,0,0.06);
  --mwi-btn-border: rgba(0,0,0,0.1);
}
:root.mwi-theme-light #mwi-panel, :root.mwi-theme-light #mwi-settings-modal { background:var(--mwi-bg); color:var(--mwi-fg); border-color: var(--mwi-panel-border); }
:root.mwi-theme-dark {
  --mwi-bg:#212121;
  --mwi-fg:#e8f0e8;
  --mwi-muted:#9aa79a;
  --mwi-selected-bg:#274a3a;
  --mwi-selected-color:#e6f6e8;
  --mwi-accent:#3f7f5f;
  --mwi-danger:#ff6b6b;
  --mwi-panel-border:rgba(255,255,255,0.1);
  --mwi-btn-border: rgba(255,255,255,0.15);
}
:root.mwi-theme-dark #mwi-panel, :root.mwi-theme-dark #mwi-settings-modal { background:var(--mwi-bg); color:var(--mwi-fg); border-color: var(--mwi-panel-border); }
:root.mwi-sim-scale #mwi-panel{transform-origin:top left}
:root.mwi-sim-scale #mwi-floating-btn{transform-origin:top left}
#mwi-settings-modal{position:fixed;left:12px;top:12px;transform-origin:top left;max-height:calc(100vh - 24px);overflow:auto;z-index:2147483650;width:520px;max-width:95%;background:#fff;border-radius:12px;padding:16px;box-shadow:0 22px 54px rgba(0,0,0,0.6);display:none;color:#111;transition:transform .2s ease;}
#mwi-settings-modal.dark{background:var(--mwi-bg);color:var(--mwi-fg);border:1px solid var(--mwi-panel-border);}
#mwi-settings-modal h3{margin:0 0 8px 0;font-size:16px !important;}
#mwi-settings-list{display:flex;flex-direction:column;gap:8px}
.mwi-settings-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px;border-radius:8px}
.mwi-settings-row label{flex:1;font-size:14px !important;}
.mwi-settings-controls{min-width:220px;display:flex;gap:8px;align-items:center}
#s_mwi_settings_close{position:absolute;right:8px;top:8px;cursor:pointer;font-size:14px !important;z-index:2147483651;}
#s_mwi_settings_btn{flex-shrink:0;width:26px;height:26px;font-size:14px !important;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;border:1px solid var(--mwi-btn-border);background:rgba(255,255,255,0.06);color:inherit}
#mwi-refresh-btn {
  background: var(--mwi-bg) !important;
  color: var(--mwi-fg) !important;
  border: 1px solid var(--mwi-btn-border) !important;
  min-width: 30px !important;
  width: 30px !important;
  padding: 0 !important;
  font-size: 16px !important;
  height: 26px !important;
  border-radius: 8px !important;
  transition: all .12s !important;
  font-size: 14px !important;
}
#mwi-refresh-btn .mwi-refresh-icon { display: inline-block; line-height: 1; }
#mwi-refresh-btn.mwi-refreshing .mwi-refresh-icon { animation: mwi-spin .8s linear infinite; }
@keyframes mwi-spin { to { transform: rotate(360deg); } }
#mwi-refresh-btn:hover {
  transform: translateY(-2px) !important;
  box-shadow: 0 6px 12px rgba(0,0,0,0.08) !important;
}
#mwi-refresh-btn:disabled {
  opacity: 0.7 !important;
  cursor: not-allowed !important;
  transform: none !important;
  box-shadow: none !important;
}
#mwi-panel-close{min-width:30px!important;width:30px!important;height:26px!important;padding:0!important}
#mwi-panel h4,#mwi-panel .mwi-section-label{white-space:nowrap}
#mwi-panel h4{overflow:hidden;text-overflow:ellipsis}
#mwi-panel-drag-handle{gap:8px;padding-bottom:8px;border-bottom:1px solid var(--mwi-btn-border)}
#mwi-role-last-saved{flex:1;min-width:0;text-align:right;overflow:hidden;text-overflow:ellipsis}
#mwi-char-row,#mwi-load-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#mwi-char-row>:not(.mwi-char-item),#mwi-load-row>:not(.mwi-item-btn){grid-column:1/-1}
#mwi-panel .mwi-item-btn{min-width:0;background-color:transparent;color:inherit}
#mwi-panel .mwi-item-btn.selected{background:var(--mwi-selected-bg,#e0efff);color:var(--mwi-selected-color,#111)}
#mwi-panel #mwi-load-row .mwi-item-btn{display:block;line-height:30px;text-align:center}
#mwi-panel .mwi-item-btn:hover,#mwi-panel .mwi-slot-btn:hover{transform:none;border-color:var(--mwi-accent,#69a8ff)}
.mwi-char-item{position:relative;min-width:0}
.mwi-char-item .mwi-item-btn{padding:0 20px 0 6px}
.mwi-char-item .mwi-item-btn>div{overflow:hidden;text-overflow:ellipsis}
.mwi-char-item .mwi-delete-btn{position:absolute;right:0;top:0;width:20px;line-height:32px;margin:0;text-align:center;font-size:11px !important;opacity:.55}
.mwi-char-item .mwi-delete-btn:hover{opacity:1}
#mwi-planet-open{flex-shrink:0;height:26px;padding:0 10px;font-size:12px;border-radius:8px}
#mwi-panel-close{flex-shrink:0}
#mwi-settings-modal{width:440px}
#mwi-settings-modal .mwi-settings-row{padding:10px 4px;border-radius:0;border-bottom:1px solid var(--mwi-btn-border)}
#mwi-settings-modal .mwi-settings-row:last-child{border-bottom:0}
#mwi-settings-list{gap:0}
#mwi-settings-modal .mwi-settings-row label{white-space:nowrap;margin:0}
#mwi-settings-modal .mwi-settings-controls{min-width:0;justify-content:flex-end}
#mwi-settings-modal .mwi-settings-controls>div{width:200px}
#mwi-settings-modal input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:#3f9f6f;cursor:pointer}
#mwi-settings-modal input[type=range]{width:100%;accent-color:#3f9f6f}
#mwi-settings-modal select,#mwi-settings-modal textarea{border-radius:6px;border:1px solid var(--mwi-btn-border);background:var(--mwi-bg,#212121);color:inherit;font-size:13px !important}
#mwi-settings-modal select{width:200px;height:30px;padding:0 6px}
#mwi-settings-modal textarea{padding:6px 8px}
#mwi-settings-modal .mwi-item-btn{background:transparent;color:inherit;border-color:var(--mwi-accent,#69a8ff)}
#mwi-planet-modal .mwi-pl-form > b{font-size:14px}
#mwi-planet-modal .mwi-party-btn{font-size:12px;padding:3px 10px;border-radius:6px}
#mwi-planet-modal .mwi-pl-actions .mwi-party-btn:first-child{background:#3f7f5f;border-color:#3f7f5f;color:#fff}
#mwi-planet-modal th{white-space:nowrap;color:var(--mwi-muted,#888);font-size:12px}
#mwi-planet-modal tbody tr:last-child td{border-bottom:0}
#mwi-planet-presets .mwi-party-btn{font-size:12px;padding:2px 8px;border-radius:6px}
#mwi-block-words{width:100%;min-height:72px;resize:vertical;box-sizing:border-box}
#mwi-party-tools-row{position:relative;margin:4px 0 6px}
#mwi-party-tools-row .mwi-party-tools{position:absolute;top:0;box-sizing:border-box;display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:4px;padding:0 2px}
#mwi-party-tools-row .mwi-party-name{display:none}
#mwi-party-tools-row.stacked .mwi-party-tools{position:static;justify-content:flex-start;margin-bottom:4px}
#mwi-party-tools-row.stacked .mwi-party-name{display:inline;font-size:12px;font-weight:700;margin-right:4px}
.mwi-party-note{font-size:11px;opacity:.75}
.mwi-party-btn{font-size:11px;line-height:1.3;padding:2px 6px;border-radius:4px;border:1px solid rgba(255,255,255,0.25);background:rgba(0,0,0,0.35);color:inherit;cursor:pointer;white-space:nowrap}
.mwi-party-btn:disabled{opacity:.6;cursor:wait}
.mwi-party-btn.done{border-color:#4caf50}
.mwi-party-btn.stale{border-color:#e0a030}
.mwi-party-btn.copy{background:#3f7f5f;border-color:#4caf50;color:#fff}
#mwi-planet-check{display:flex;align-items:center;flex-wrap:wrap;gap:4px 12px;margin:4px 0;padding:6px 10px;border-radius:6px;border:1px solid rgba(255,255,255,0.2);font-size:13px;line-height:1.4}
#mwi-planet-check .mwi-pc-title{font-weight:700}
#mwi-planet-check.ok{border-color:#4caf50}
#mwi-planet-check.warn{background:#7a2318;border-color:#ff6b6b;color:#fff}
#mwi-planet-check.warn .mwi-pc-bad{font-weight:700}
#mwi-planet-presets{display:flex;align-items:center;flex-wrap:wrap;gap:6px 16px;padding:8px 12px;border-radius:8px;border:1px solid var(--mwi-panel-border);background:var(--mwi-bg,#212121);color:var(--mwi-fg,#e8f0e8);font-size:13px}
#mwi-planet-presets .mwi-pp-planet{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}
#mwi-planet-presets .mwi-party-btn,#mwi-planet-modal .mwi-party-btn,#mwi-planet-open{background:transparent;color:inherit;border:1px solid var(--mwi-accent,#69a8ff)}
#mwi-planet-presets .mwi-party-btn:hover,#mwi-planet-modal .mwi-party-btn:hover,#mwi-planet-open:hover{background:var(--mwi-selected-bg);color:var(--mwi-selected-color)}
#mwi-planet-modal{position:fixed;left:50%;top:5vh;transform:translateX(-50%);max-height:90vh;overflow:auto;z-index:2147483650;width:680px;max-width:95%;border-radius:12px;padding:16px;box-shadow:0 22px 54px rgba(0,0,0,0.6);background:var(--mwi-bg,#212121);color:var(--mwi-fg,#e8f0e8);border:1px solid var(--mwi-panel-border)}
#mwi-planet-modal .mwi-pl-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
#mwi-planet-modal .mwi-pl-form{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px;margin:10px 0;padding:10px;border:1px solid var(--mwi-btn-border);border-radius:8px}
#mwi-planet-modal .mwi-pl-form > b,#mwi-planet-modal .mwi-pl-actions{grid-column:1/-1}
#mwi-planet-modal .mwi-pl-actions{display:flex;align-items:center;gap:8px}
#mwi-planet-modal label{display:block;font-size:12px}
#mwi-planet-modal select{display:block;width:100%;height:30px;margin-top:2px;border-radius:6px;border:1px solid var(--mwi-btn-border);background:var(--mwi-bg,#212121);color:inherit}
#mwi-planet-modal table{width:100%;border-collapse:collapse;font-size:13px}
#mwi-planet-modal th,#mwi-planet-modal td{padding:5px 6px;text-align:left;border-bottom:1px solid var(--mwi-btn-border)}
#mwi-planet-modal tr.current td{background:rgba(76,175,80,.18)}
#mwi-planet-modal td:last-child{text-align:right;white-space:nowrap}
#mwi-planet-modal .gone{color:var(--mwi-danger,#ff6b6b)}
#mwi-party-banner{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;padding:8px 12px;border-radius:8px;background:#ffe066;color:#3a2f00;border:1px solid #d4b106;font-size:14px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif}
#mwi-top-bars{display:flex;flex-direction:column;gap:8px;padding:8px 0}
#mwi-top-bars:empty{display:none}
/* 第一条给右上角固定的语言、补丁说明按钮让位；窄屏放不下，整体下移 */
#mwi-top-bars>:first-child{margin-right:23rem}
@media (max-width:767.98px){#mwi-top-bars{padding-top:3rem}#mwi-top-bars>:first-child{margin-right:0}}
#mwi-party-banner .mwi-pb-label{font-weight:700}
#mwi-party-banner .mwi-pb-member{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:10px;background:rgba(255,255,255,0.55)}
#mwi-party-banner .mwi-pb-member.ok{color:#1e6b2e}
#mwi-party-banner .mwi-pb-member.miss{color:#9a3412}
#mwi-party-banner .mwi-pb-load{padding:4px 12px;border-radius:6px;border:1px solid #8a6d00;background:#3a2f00;color:#ffe066;font-weight:700;cursor:pointer}
#mwi-party-banner .mwi-pb-load:disabled{opacity:.5;cursor:not-allowed}
#mwi-party-banner .mwi-pb-hint{font-size:12px;opacity:.8}
/* “设置”打开窗口，不是载入按钮：不描边、靠右，和难度按钮区分开 */
#mwi-planet-presets .mwi-planet-setup,#mwi-planet-check .mwi-planet-setup{margin-left:auto;border-color:transparent;background:transparent;color:inherit;opacity:.7}
#mwi-planet-presets .mwi-planet-setup:hover,#mwi-planet-check .mwi-planet-setup:hover{opacity:1;border-color:transparent;background:rgba(128,128,128,0.2);color:inherit}
#mwi-planet-check.warn .mwi-planet-setup{opacity:1;border-color:rgba(255,255,255,0.6)}
/* 模拟器页的正文是 16px，插件的字跟着放大；游戏页不变 */
:root.mwi-sim-scale :is(#mwi-planet-presets,#mwi-party-banner){font-size:16px}
:root.mwi-sim-scale #mwi-planet-presets .mwi-party-btn{font-size:15px;padding:3px 10px}
:root.mwi-sim-scale #mwi-party-banner .mwi-pb-hint{font-size:14px}
:root.mwi-sim-scale :is(#mwi-panel,#mwi-settings-modal,#mwi-planet-modal) .mwi-title{font-size:18px !important}
:root.mwi-sim-scale :is(#mwi-panel,#mwi-settings-modal) :is(.mwi-btn-text,label){font-size:15px !important}
:root.mwi-sim-scale :is(#mwi-panel,#mwi-planet-modal) :is(.mwi-section-label,.mwi-small-muted),:root.mwi-sim-scale #mwi-slot-binding,:root.mwi-sim-scale #mwi-char-detail>summary,:root.mwi-sim-scale .mwi-detail-grid{font-size:14px !important}
:root.mwi-sim-scale #mwi-panel .mwi-char-item .mwi-delete-btn{font-size:12px !important}
:root.mwi-sim-scale #mwi-planet-open{font-size:14px;height:28px}
:root.mwi-sim-scale #mwi-settings-modal :is(select,textarea){font-size:15px !important}
:root.mwi-sim-scale #mwi-settings-modal{width:480px}
:root.mwi-sim-scale #mwi-planet-modal{width:820px}
:root.mwi-sim-scale #mwi-planet-modal :is(select,table,.mwi-pl-form > b){font-size:15px}
:root.mwi-sim-scale #mwi-planet-modal :is(label,th,.mwi-party-btn){font-size:14px}
:root.mwi-sim-scale #mwi-planet-modal select{height:34px}
:root.mwi-sim-scale #mwi-planet-modal .mwi-pl-form{grid-template-columns:repeat(auto-fit,minmax(135px,1fr))}
`);

async function getSettings() {
  const raw = await GM_getValue(KEY_SETTINGS, null);
  if (!raw) { await GM_setValue(KEY_SETTINGS, JSON.stringify(DEFAULT_SETTINGS)); return Object.assign({}, DEFAULT_SETTINGS); }
  const parsed = safeJSONParse(raw, {});
  return Object.assign({}, DEFAULT_SETTINGS, parsed);
}

async function saveSettings(obj) {
  await GM_setValue(KEY_SETTINGS, JSON.stringify(obj));
  await GM_setValue(KEY_SETTINGS + "_ts", Date.now());
}

async function saveAllData(o) { await GM_setValue(STORAGE_KEY, JSON.stringify(o)); }
async function loadAllData() { return safeJSONParse(await GM_getValue(STORAGE_KEY, "{}"), {}); }

// 只在模拟器页面写；游戏页面写了也没人读。整份覆盖，删掉的角色不会残留。
// 两条通道都写：DOM 节点（一定可见）和 localStorage（方便刷新后立即拿到）。
async function mirrorStoreToPage() {
  if (!IS_SIM) return;
  let payload;
  try {
    const all = await loadAllData();
    payload = JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), characters: all });
  } catch (e) {
    console.error("Mirror to page failed:", e);
    return;
  }

  try {
    localStorage.setItem(PAGE_MIRROR_KEY, payload);
  } catch (e) {
    // 存储被禁用或隔离时不影响 DOM 通道。
  }

  try {
    const host = document.body || document.documentElement;
    if (!host) return;
    let node = document.getElementById(PAGE_MIRROR_NODE_ID);
    if (!node) {
      node = document.createElement("script");
      // application/json 不会被执行，只是个数据容器。
      node.type = "application/json";
      node.id = PAGE_MIRROR_NODE_ID;
      host.appendChild(node);
    }
    node.textContent = payload;
    window.dispatchEvent(new CustomEvent(PAGE_MIRROR_EVENT));
  } catch (e) {
    console.error("Mirror node write failed:", e);
  }
}

function readGameStateFromPage() {
  try {
    const el = document.querySelector('[class^="GamePage"]');
    if (!el) return null;
    const fiberKey = Reflect.ownKeys(el).find(k => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    const fiber = el?.[fiberKey];
    if (!fiber) return null;
    const stateNode = fiber.return?.stateNode || fiber?.return?.stateNode;
    if (!stateNode) return null;
    return stateNode.state || stateNode.props?.state || stateNode;
  } catch { return null }
}

function parseEquipmentFromWearableMap(map) {
  const out = [];
  if (!map) return out;
  for (const loc of Reflect.ownKeys(map)) {
    const raw = map[loc];
    if (!raw) continue;
    const parts = String(raw).split("::");
    let itemHrid = parts.find(p => typeof p === "string" && p.startsWith("/items/")) || "";
    let enh = 0;
    const last = parts[parts.length - 1];
    if (/^\d+$/.test(last)) enh = Number(last);
    out.push({ itemLocationHrid: loc, itemHrid: itemHrid, enhancementLevel: enh });
  }
  return out;
}

// 符石：模拟器要的是 [{ talismanTypeHrid, slotIndex, modifiers: [{ hrid, grade }] }]，生活符石不要。
function toSlottedTalismans(list) {
  return (list || [])
    .filter(x => x && x.talismanTypeHrid === "/talisman_types/combat" && Number(x.slotIndex) > 0)
    .map(x => ({
      talismanTypeHrid: x.talismanTypeHrid,
      slotIndex: Number(x.slotIndex),
      modifiers: (x.modifiers || []).filter(m => m?.hrid).map(m => ({ hrid: m.hrid, grade: Number(m.grade) || 1 }))
    }))
    .sort((a, b) => a.slotIndex - b.slotIndex);
}

// 配装里只存每个槽位的符石 id（talismanIdMap），词条在角色的 characterTalismanMap 里。
// 符石自己的 slotIndex 是现在身上的槽位，和配装里的可能不同，以配装为准。
function parseTalismansFromLoadout(idMap, talismanMap) {
  const owned = typeof talismanMap?.values === "function" ? Array.from(talismanMap.values()) : Object.values(talismanMap || {});
  const byId = new Map(owned.filter(Boolean).map(x => [String(x.id), x]));
  return toSlottedTalismans(Object.entries(idMap || {})
    .filter(([, id]) => byId.has(String(id)))
    .map(([slot, id]) => ({ ...byId.get(String(id)), slotIndex: Number(slot) })));
}

function parseFoodAndDrinks(loadout) {
  const foods = (loadout.foodItemHrids || []).filter(Boolean);
  const drinks = (loadout.drinkItemHrids || []).filter(Boolean);
  const f = []; const d = [];
  for (let i = 0; i < 3; i++) { f.push({ itemHrid: foods[i] || "" }); d.push({ itemHrid: drinks[i] || "" }); }
  return { food: { "/action_types/combat": f }, drinks: { "/action_types/combat": d } };
}

function parseAbilitiesFromMap(abilityMap, abilityLevelMap) {
  const plain = {};
  try { if (abilityLevelMap?.get) for (const [k, v] of abilityLevelMap.entries()) plain[k] = v; else Object.assign(plain, abilityLevelMap || {}); } catch { }
  const keys = Reflect.ownKeys(abilityMap || {}).sort((a, b) => Number(a) - Number(b));
  const out = [];
  for (const k of keys) {
    const hrid = abilityMap[k] || ""; let level = "1";
    if (hrid && plain[hrid] && Number.isFinite(Number(plain[hrid].level))) level = String(plain[hrid].level);
    out.push({ abilityHrid: hrid, level });
  }
  while (out.length < 5) out.push({ abilityHrid: "", level: "1" });
  return out.slice(0, 5);
}

// 从 key 或者技能对象里取 abilityHrid，兼容 "<id>::/abilities/x" 这种带前缀的 key。
function abilityHridFrom(key, ability) {
  if (ability && typeof ability.abilityHrid === "string") return ability.abilityHrid;
  if (typeof key !== "string") return "";
  return key.split("::").find(p => p.startsWith("/abilities/")) || "";
}

// 角色已学的全部技能等级，不只是当前配装装备的 5 个。
// 这样在模拟器里可以拿一套配装当基准，把技能换成别的（按真实等级）再看效果。
function parseAllAbilityLevels(abilityLevelMap) {
  const out = {};
  if (!abilityLevelMap) return out;
  const entries = typeof abilityLevelMap.entries === "function" ? Array.from(abilityLevelMap.entries()) : Reflect.ownKeys(abilityLevelMap).map(k => [k, abilityLevelMap[k]]);
  for (const [key, ability] of entries) {
    const hrid = abilityHridFrom(key, ability);
    const level = Number(ability?.level);
    if (hrid && level > 0) out[hrid] = level;
  }
  return out;
}

function parseCombatLevels(skillMap) {
  const get = hrid => { try { if (!skillMap) return 1; if (skillMap.get) return Number(skillMap.get(hrid)?.level || 1); if (skillMap[hrid]) return Number(skillMap[hrid].level || 1); } catch { } return 1; };
  return {
    attackLevel: get("/skills/attack"),
    magicLevel: get("/skills/magic"),
    meleeLevel: get("/skills/melee"),
    rangedLevel: get("/skills/ranged"),
    defenseLevel: get("/skills/defense"),
    staminaLevel: get("/skills/stamina"),
    intelligenceLevel: get("/skills/intelligence")
  };
}

function parseHouseRooms(dict) { const out = {}; if (!dict) return out; for (const k of Reflect.ownKeys(dict)) out[k] = dict[k].level || 0; return out; }


function parseAchievement(dict) {
  const result = {};
  for (const [key, achievement] of dict) {
    // 使用 achievementHrid 作为键，isCompleted 作为值
    result[achievement.achievementHrid] = achievement.isCompleted;
  }
  return result;
}


function convertStateToLoadoutJson(state, characterID, loadout) {
  const equipment = parseEquipmentFromWearableMap(loadout.wearableMap || {});
  const { food, drinks } = parseFoodAndDrinks(loadout);
  const abilities = parseAbilitiesFromMap(loadout.abilityMap || {}, state.characterAbilityMap || {});
  const triggerMap = Object.assign({}, loadout.abilityCombatTriggersMap || {}, loadout.consumableCombatTriggersMap || {});
  const zone = state.zone || loadout.zone || "/actions/combat/fly";
  const simulationTime = String(loadout.simulationTime || state.simulationTime || 100);
  const houseRooms = parseHouseRooms(state.characterHouseRoomDict || {});
  const combatLevels = parseCombatLevels(state.characterSkillMap || {});
  const charMeta = state.character || {};
  const achievements = parseAchievement(state.characterAchievementMap || {});
  const guildShrine = parseCharacterGuildBuffDict(state.characterGuildBuffDict);
  const abilityLevels = parseAllAbilityLevels(state.characterAbilityMap);
  const slottedTalismans = parseTalismansFromLoadout(loadout.talismanIdMap, state.characterTalismanMap);

  return {
    player: { ...combatLevels, equipment },
    slottedTalismans,
    food,
    drinks,
    abilities,
    triggerMap,
    zone,
    simulationTime,
    achievements,
    houseRooms,
    guildShrine,
    ...(Object.keys(abilityLevels).length > 0 ? { abilityLevels } : {}),
    characterName: charMeta.name || `Player ${characterID.slice(-1)}`
  };
}

// 战斗神龛：力量 / 节奏 / 精神 / 学者。采集、生产那些技能神龛模拟器用不上，直接丢掉。
// 游戏里的 key 可能是 /guild_buffs/<name> 也可能带 _combat 后缀，两种都认；白名单之外
// 的一律不输出。这四个固定输出：没建的龛就是 0 级，和"整个字段缺失"（模拟器改用自己
// 的缓存）区分开。将来游戏加了新的战斗神龛，这里和模拟器的 shrineDetailMap 都要补。
const COMBAT_SHRINES = ["force", "tempo", "spirit", "scholar"];

function parseCharacterGuildBuffDict(dict) {
  const out = {};
  for (const name of COMBAT_SHRINES) out[name] = 0;
  if (!dict) return out;
  const entries = typeof dict.entries === "function" ? Array.from(dict.entries()) : Reflect.ownKeys(dict).map(k => [k, dict[k]]);
  for (const [key, buff] of entries) {
    if (typeof key !== "string") continue;
    const m = /^\/guild_buffs\/(.+?)(?:_combat)?$/.exec(key);
    if (!m || !COMBAT_SHRINES.includes(m[1])) continue;
    out[m[1]] = Number(buff?.level) || 0;
  }
  return out;
}

// 神龛和技能书都是角色级别的数据，旧版本存下来的配装里没有这两项。导出时在游戏
// 页面从当前状态补一次；补不到就让字段缺失，模拟器会用它自己缓存的值。
function readCharacterExtrasFromPage() {
  const state = readGameStateFromPage();
  if (!state) return null;
  const abilityLevels = parseAllAbilityLevels(state.characterAbilityMap);
  return {
    guildShrine: state.characterGuildBuffDict ? parseCharacterGuildBuffDict(state.characterGuildBuffDict) : null,
    abilityLevels: Object.keys(abilityLevels).length > 0 ? abilityLevels : null
  };
}

const shrineLabel = key => COMBAT_SHRINES.includes(key) ? t("shrine_" + key) : key;

// 技能中文名。和仓库 js/i18n.js 里的 zh.abilityNames 一致，直接内嵌：面板在游戏页和
// 模拟器页都能显示中文，不依赖游戏内部数据，也不用联网。
const ABILITY_NAMES_CN = {
  "/abilities/poke": "破胆之刺",
  "/abilities/impale": "透骨之刺",
  "/abilities/puncture": "破甲之刺",
  "/abilities/penetrating_strike": "贯心之刺",
  "/abilities/scratch": "爪影斩",
  "/abilities/cleave": "分裂斩",
  "/abilities/maim": "血刃斩",
  "/abilities/crippling_slash": "致残斩",
  "/abilities/smack": "重碾",
  "/abilities/sweep": "重扫",
  "/abilities/stunning_blow": "重锤",
  "/abilities/fracturing_impact": "碎裂冲击",
  "/abilities/shield_bash": "盾击",
  "/abilities/quick_shot": "快速射击",
  "/abilities/aqua_arrow": "流水箭",
  "/abilities/flame_arrow": "烈焰箭",
  "/abilities/rain_of_arrows": "箭雨",
  "/abilities/silencing_shot": "沉默之箭",
  "/abilities/steady_shot": "稳定射击",
  "/abilities/pestilent_shot": "疫病射击",
  "/abilities/penetrating_shot": "贯穿射击",
  "/abilities/water_strike": "流水冲击",
  "/abilities/ice_spear": "冰枪术",
  "/abilities/frost_surge": "冰霜爆裂",
  "/abilities/mana_spring": "法力喷泉",
  "/abilities/entangle": "缠绕",
  "/abilities/toxic_pollen": "剧毒粉尘",
  "/abilities/natures_veil": "自然菌幕",
  "/abilities/life_drain": "生命吸取",
  "/abilities/fireball": "火球",
  "/abilities/flame_blast": "熔岩爆裂",
  "/abilities/firestorm": "火焰风暴",
  "/abilities/smoke_burst": "烟爆灭影",
  "/abilities/minor_heal": "初级自愈术",
  "/abilities/heal": "自愈术",
  "/abilities/quick_aid": "快速治疗术",
  "/abilities/rejuvenate": "群体治疗术",
  "/abilities/taunt": "嘲讽",
  "/abilities/provoke": "挑衅",
  "/abilities/toughness": "坚韧",
  "/abilities/elusiveness": "闪避",
  "/abilities/precision": "精确",
  "/abilities/berserk": "狂暴",
  "/abilities/frenzy": "狂速",
  "/abilities/elemental_affinity": "元素增幅",
  "/abilities/spike_shell": "尖刺防护",
  "/abilities/retribution": "惩戒",
  "/abilities/vampirism": "吸血",
  "/abilities/revive": "复活",
  "/abilities/insanity": "疯狂",
  "/abilities/invincible": "无敌",
  "/abilities/speed_aura": "速度光环",
  "/abilities/guardian_aura": "守护光环",
  "/abilities/fierce_aura": "物理光环",
  "/abilities/critical_aura": "暴击光环",
  "/abilities/mystic_aura": "元素光环",
  "/abilities/promote": "晋升",
};

// 没收录的 hrid（比如新出的技能）退回可读的英文名，完整 hrid 在 title 里备查。
function prettyAbilityName(hrid) {
  if (currentLang() === "zh" && ABILITY_NAMES_CN[hrid]) return ABILITY_NAMES_CN[hrid];
  return String(hrid).replace("/abilities/", "").split("_")
    .map(w => w ? w[0].toUpperCase() + w.slice(1) : w).join(" ");
}

// 老版本存下来的角色数据没有角色级别的字段，退回到任意一套配装里找。
function characterExtras(char) {
  let guildShrine = char?.guildShrine || null;
  let abilityLevels = char?.abilityLevels || null;
  for (const lo of Object.values(char?.loadouts || {})) {
    if (guildShrine && abilityLevels) break;
    if (!guildShrine && lo?.data?.guildShrine) guildShrine = lo.data.guildShrine;
    if (!abilityLevels && lo?.data?.abilityLevels) abilityLevels = lo.data.abilityLevels;
  }
  return { guildShrine, abilityLevels };
}

function mergeTriggerMaps(existingMap, newMap) {
  if (!existingMap) return { ...newMap };
  if (!newMap) return { ...existingMap };

  const merged = { ...existingMap };
  Reflect.ownKeys(newMap).forEach(key => {
    merged[key] = newMap[key];
  });
  return merged;
}

function extractHighestItemInfo(itemMap) {
  const resultMap = new Map(); // 物品路径 -> {enhancementLevel, originalKey, itemData}

  for (const [key, itemData] of itemMap) {
    const parts = key.split('::');
    const itemPath = parts[2]; // 如 /items/swiftness_coffee

    // 从物品数据中获取 enhancementLevel，而不是从键的序号
    const enhancementLevel = itemData.enhancementLevel || 0;

    const existing = resultMap.get(itemPath);

    if (!existing || enhancementLevel > existing.enhancementLevel) {
      resultMap.set(itemPath, {
        enhancementLevel,
        originalKey: key,
        itemData
      });
    }
  }

  return resultMap;
}

// 角色拥有的全部物品（背包 + 身上），每种物品只留最高强化等级；同时有普通版和精炼版
// （<hrid>_refined）时只留精炼版。插件里没有物品数据，分不出哪些是战斗装备，所以全部
// 存下来，由配装优化 2 页面用游戏数据筛出战斗装备（饰品只留有战斗属性的）。
function collectOwnedItems(itemMap) {
  const out = {};
  for (const [hrid, info] of extractHighestItemInfo(itemMap || new Map())) {
    if (typeof hrid === "string" && hrid.startsWith("/items/")) out[hrid] = Number(info.enhancementLevel) || 0;
  }
  for (const hrid of Object.keys(out)) {
    if (out[hrid + "_refined"] !== undefined) delete out[hrid];
  }
  return out;
}

// 单个角色导出成文件，格式和页面镜像一致（{ version, characters }），配装优化 2 页面可直接导入。
function exportCharacterFile(charId, char) {
  const payload = JSON.stringify({ version: 1, kind: "mwi-characters", exportedAt: new Date().toISOString(), characters: { [charId]: char } }, null, 1);
  const name = String(char?.characterMeta?.name || charId).replace(/[^\w\-]+/g, "_");
  const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `mwi-character-${name}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function updateEquipmentWithHighestLevel(equipmentArray, highestItemMap) {
  return equipmentArray.map(equipment => {
    const itemInfo = highestItemMap.get(equipment.itemHrid);

    if (itemInfo) {
      // 如果找到匹配的物品，更新 enhancementLevel
      return {
        ...equipment,
        enhancementLevel: itemInfo.enhancementLevel
      };
    }
    // 如果没有匹配，保持原样
    return equipment;
  });
}

async function readAndSaveCurrentPageConfig() {
  const settings = await getSettings();
  if (IS_TEST && settings.BLOCK_TEST_SERVERS) return null;
  const state = readGameStateFromPage();
  console.log("Read game state:", state);
  if (!state || !state.character) return null;
  const c = state.character;
  if (settings.READ_ONLY_IRONCOW && c.gameMode !== "ironcow") return null;
  const all = await loadAllData();
  const charId = String(c.id);
  const store = all[charId] || { characterMeta: {}, loadouts: {}, triggerMap: {}, lastSavedAt: null };
  store.characterMeta = { id: c.id, name: c.name, gameMode: c.gameMode, createdAt: c.createdAt };
  // 每次读取都以游戏当前配装为准，避免已删除的配装残留在本地缓存中。
  store.loadouts = {};
  store.triggerMap = {};
  const loadouts = state.characterLoadoutDict || {};
  const highestItemMap = extractHighestItemInfo(state.characterItemMap || new Map());

  // console.log("Extracted highest item info:", highestItemMap);
  let pageTriggerMap = {};
  for (const lid of Reflect.ownKeys(loadouts)) {
    const l = loadouts[lid]; if (!l) continue;
    if (l.actionTypeHrid !== "/action_types/combat") continue;
    const parsed = convertStateToLoadoutJson(state, charId, l);
    // console.log("Parsed loadout:", parsed);
    parsed.player.equipment = updateEquipmentWithHighestLevel(parsed.player.equipment, highestItemMap);
    store.loadouts[l.id] = { id: l.id, name: l.name, data: parsed };
    pageTriggerMap = mergeTriggerMaps(pageTriggerMap, parsed.triggerMap);
  }

  store.triggerMap = pageTriggerMap;
  // 神龛和技能书是角色级别的，存一份在角色上，面板预览直接读这里。
  store.guildShrine = parseCharacterGuildBuffDict(state.characterGuildBuffDict);
  const allAbilityLevels = parseAllAbilityLevels(state.characterAbilityMap);
  if (Object.keys(allAbilityLevels).length > 0) store.abilityLevels = allAbilityLevels;
  store.ownedItems = collectOwnedItems(state.characterItemMap);
  store.lastSavedAt = new Date().toISOString();
  all[charId] = store;
  await saveAllData(all);
  await GM_setValue(KEY_LAST_ACTIVE_CHAR, charId);
  return store;
}

function convertLoadoutToImportFormat(loadoutData, characterTriggerMap) {
  const mergedTriggers = mergeTriggerMaps(characterTriggerMap, loadoutData.triggerMap);
  const out = {
    ...loadoutData,
    triggerMap: mergedTriggers
  };
  if (!out.guildShrine || !out.abilityLevels) {
    const live = readCharacterExtrasFromPage() || {};
    if (!out.guildShrine && live.guildShrine) out.guildShrine = live.guildShrine;
    if (!out.abilityLevels && live.abilityLevels) out.abilityLevels = live.abilityLevels;
  }
  return out;
}

GM_addValueChangeListener(STORAGE_KEY, () => {
  mirrorStoreToPage();
  if (IS_MILKY) schedulePartyTick();
  renderPartyBanner();
});

GM_addValueChangeListener(IMPORT_REQUEST_KEY, (_, __, newVal) => {
  if (!newVal) return;
  try {
    const req = safeJSONParse(newVal, null);
    if (!req || !req.payload) return;
    if (req.targetTabId && req.targetTabId !== TAB_INSTANCE_ID) return;
    const payload = req.payload;
    const slot = req.slot || 1;
    const input = document.querySelector(`#inputSetGroupCombatplayer${slot}`);
    if (input) {
      input.value = payload;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      setTimeout(() => $("#buttonImportSet")?.click(), 150);
    } else {
      const all = $("#inputSetGroupCombatAll");
      if (all) {
        all.value = payload;
        all.dispatchEvent(new Event("input", { bubbles: true }));
        all.dispatchEvent(new Event("change", { bubbles: true }));
        setTimeout(() => $("#buttonImportSet")?.click(), 150);
      }
    }
    if (payload && slot >= 1 && slot <= 5) {
      const charData = safeJSONParse(payload, {});
      const charName = charData.characterName || `Player ${slot}`;
      const tabLink = $(`#player${slot}-tab`);
      if (tabLink) tabLink.innerText = charName;
    }
  } catch (e) { console.error("Import listener error:", e) }
});

async function importLoadoutToSimulator(data, slotNum, characterTriggerMap) {
  try {
    const importData = convertLoadoutToImportFormat(data, characterTriggerMap);
    const payload = JSON.stringify(importData || {});
    await GM_setValue(IMPORT_REQUEST_KEY, JSON.stringify({ slot: slotNum, payload, ts: nowTs(), targetTabId: TAB_INSTANCE_ID }));
    if (IS_SIM) {
      const input = document.querySelector(`#inputSetGroupCombatplayer${slotNum}`);
      if (input) {
        input.value = payload;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        setTimeout(() => $("#buttonImportSet")?.click(), 150);
      } else {
        const allInput = $("#inputSetGroupCombatAll");
        if (allInput) {
          allInput.value = payload;
          allInput.dispatchEvent(new Event("input", { bubbles: true }));
          allInput.dispatchEvent(new Event("change", { bubbles: true }));
          setTimeout(() => $("#buttonImportSet")?.click(), 150);
        }
      }
      if (data?.characterName && slotNum >= 1 && slotNum <= 5) {
        const tabLink = $(`#player${slotNum}-tab`);
        if (tabLink) tabLink.innerText = data.characterName;
      }
    } else {
      try {
        await navigator.clipboard.writeText(payload);
        showToast(t("copied"));
      } catch {
        showToast(t("copyFail"));
      }
    }
  } catch (e) {
    console.error("Import error:", e);
    showToast(t("importFail"));
  }
}

// 模拟器页：每个序号记住上次导入的是哪个角色的哪套配装，存在模拟器域名的
// localStorage 里（只有模拟器页用得到）。
const SLOT_BINDINGS_KEY = "mwiPluginSlotBindings";

function loadSlotBindings() {
  try { return safeJSONParse(localStorage.getItem(SLOT_BINDINGS_KEY), {}) || {}; } catch { return {}; }
}

function setSlotBinding(slot, binding) {
  const bindings = loadSlotBindings();
  if (binding) bindings[slot] = binding;
  else delete bindings[slot];
  try { localStorage.setItem(SLOT_BINDINGS_KEY, JSON.stringify(bindings)); } catch { }
}

// 按 id 找；游戏里重建过的配装 id 会变，退回按同名找。
function resolveSlotBinding(all, binding) {
  const char = binding && all[binding.charId];
  if (!char?.loadouts) return null;
  const los = Object.values(char.loadouts);
  const lo = char.loadouts[binding.loadoutId] || los.find(l => l.name && l.name === binding.loadoutName);
  return lo ? { char, lo } : null;
}

function setInputValue(input, value) {
  input.value = value;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

// ---------------------------------------------------------------- 组队页：读取队友配装
// 游戏组队页每张队员卡片下面加按钮：读取配装、读取资料，两样都齐了才出现"复制"。
// 读取调用游戏自己的处理函数（和队员菜单里的"查看配装"/"资料"是同一个），游戏把回复
// 放进主组件 state 的 sharableLoadout / sharableProfile，这里轮询取回。
// 规则：配装只认 loadout_shared（context "party"，即队员当前选的组队配装）；资料只取
// 战斗等级、房屋、神龛、成就，资料里的装备/技能/消耗品/触发器一律不用（那是他此刻
// 身上的，常常是采集装）。两样都按角色 id 缓存在油猴存储里，模拟器页"载入队伍"从这里取。
const PARTY_SHARED_KEY = "mwi_party_shared_v1";
const PARTY_SNAPSHOT_KEY = "mwi_party_snapshot_v1";
const PARTY_VIEW_CONTEXT = "party";
const PARTY_REPLY_TIMEOUT_MS = 6000;
let partySharedCache = {};
let partySnapshotCache = null;

async function loadPartyCaches() {
  partySharedCache = safeJSONParse(await GM_getValue(PARTY_SHARED_KEY, "{}"), {}) || {};
  partySnapshotCache = safeJSONParse(await GM_getValue(PARTY_SNAPSHOT_KEY, "null"), null);
}

async function savePartyShared(charId, patch) {
  const all = safeJSONParse(await GM_getValue(PARTY_SHARED_KEY, "{}"), {}) || {};
  const key = String(charId);
  all[key] = Object.assign({}, all[key], patch);
  partySharedCache = all;
  await GM_setValue(PARTY_SHARED_KEY, JSON.stringify(all));
}

// 战斗用的饮料都是咖啡或茶。
const isDrinkHrid = hrid => /_(coffee|tea)$/.test(String(hrid));

// loadout_shared 顶层没有角色 id，只有各条装备/技能/消耗品上带着 characterID。
function sharedLoadoutCharId(lo) {
  const rows = [...Object.values(lo?.wearableItemMap || {}), ...(lo?.equippedAbilities || []), ...(lo?.combatConsumables || [])];
  return rows.find(r => r?.characterID)?.characterID ?? null;
}

function sharedProfileCharId(p) {
  return p?.sharableCharacter?.id ?? (p?.characterSkills || []).find(s => s?.characterID)?.characterID ?? null;
}

// 转成和自己角色配装一样的形状（convertStateToLoadoutJson 的输出）。
function parseSharedLoadout(lo) {
  if (!lo || lo.hasLoadout === false) return null;
  const equipment = Object.values(lo.wearableItemMap || {})
    .filter(i => i?.itemHrid && i.itemLocationHrid)
    .map(i => ({ itemLocationHrid: i.itemLocationHrid, itemHrid: i.itemHrid, enhancementLevel: Number(i.enhancementLevel) || 0 }));
  // slotNumber 1 是特殊技能位，对应模拟器的第 0 格。
  const abilities = Array.from({ length: 5 }, () => ({ abilityHrid: "", level: "1" }));
  const abilityLevels = {};
  for (const a of lo.equippedAbilities || []) {
    const idx = Number(a?.slotNumber) - 1;
    if (!a?.abilityHrid || idx < 0 || idx > 4) continue;
    const level = Number(a.level) || 1;
    abilities[idx] = { abilityHrid: a.abilityHrid, level: String(level) };
    abilityLevels[a.abilityHrid] = level;
  }
  const foods = [], drinks = [];
  for (const c of lo.combatConsumables || []) {
    if (c?.itemHrid) (isDrinkHrid(c.itemHrid) ? drinks : foods).push(c.itemHrid);
  }
  if (!equipment.length && !Object.keys(abilityLevels).length) return null;
  const slots3 = list => Array.from({ length: 3 }, (_, i) => ({ itemHrid: list[i] || "" }));
  return {
    equipment,
    slottedTalismans: toSlottedTalismans(lo.slottedTalismans),
    abilities,
    abilityLevels,
    food: { "/action_types/combat": slots3(foods) },
    drinks: { "/action_types/combat": slots3(drinks) },
    triggerMap: Object.assign({}, lo.abilityCombatTriggersMap || {}, lo.consumableCombatTriggersMap || {})
  };
}

function parseSharedProfile(p) {
  if (!p) return null;
  const skills = {};
  for (const s of p.characterSkills || []) if (s?.skillHrid) skills[s.skillHrid] = { level: s.level };
  const buffs = {};
  for (const [k, v] of Object.entries(p.guildBuffLevelMap || {})) buffs[k] = { level: v };
  const achievements = {};
  for (const a of p.characterAchievements || []) if (a?.achievementHrid) achievements[a.achievementHrid] = !!a.isCompleted;
  return {
    name: p.sharableCharacter?.name || "",
    levels: parseCombatLevels(skills),
    houseRooms: parseHouseRooms(p.characterHouseRoomMap || {}),
    guildShrine: parseCharacterGuildBuffDict(buffs),
    achievements
  };
}

// 队友的导入数据：配装 + 资料都在才拼得出来。guildShrine 和 abilityLevels 必须带上，
// 否则 convertLoadoutToImportFormat 会拿当前页面（自己）的值补上。
function buildPartyMemberImport(charId) {
  const entry = partySharedCache[String(charId)];
  const lo = entry?.loadout?.data, pr = entry?.profile?.data;
  if (!lo || !pr) return null;
  return {
    player: { ...pr.levels, equipment: lo.equipment },
    slottedTalismans: lo.slottedTalismans || [],
    food: lo.food,
    drinks: lo.drinks,
    abilities: lo.abilities,
    triggerMap: lo.triggerMap,
    achievements: pr.achievements,
    houseRooms: pr.houseRooms,
    guildShrine: pr.guildShrine,
    abilityLevels: lo.abilityLevels,
    characterName: pr.name || entry.name || ""
  };
}

// 读配装时记下他队伍位上的 characterLoadoutID；之后这个 id 变了，说明他换了组队配装。
function partyLoadoutStale(charId, currentLoadoutId) {
  const saved = partySharedCache[String(charId)]?.loadout?.slotLoadoutId;
  return saved != null && currentLoadoutId != null && String(saved) !== String(currentLoadoutId);
}

function partyMembersFrom(partyInfo) {
  if (!partyInfo?.partySlotMap) return [];
  return Object.values(partyInfo.partySlotMap).filter(s => s?.characterID).map(s => ({
    characterID: s.characterID,
    characterLoadoutID: s.characterLoadoutID || null,
    name: partyInfo.sharableCharacterMap?.[s.characterID]?.name || ""
  }));
}

// 一个队员的导入数据：
// 1. 插件存的这个角色的配装（和面板里的角色列表是同一份存储，本浏览器读过的自己的角色都在），
//    取队伍位选的那套；
// 2. 否则用读取的配装 + 资料，配装过期了（队伍位换了配装）就不算。
function partyMemberImport(all, member) {
  const key = String(member.characterID);
  const char = all?.[key];
  const lo = member.characterLoadoutID ? char?.loadouts?.[member.characterLoadoutID] : null;
  if (lo) return { data: convertLoadoutToImportFormat(lo.data, char.triggerMap || {}), source: "own" };
  if (partyLoadoutStale(member.characterID, member.characterLoadoutID)) return null;
  const data = buildPartyMemberImport(member.characterID);
  return data ? { data, source: "read" } : null;
}

// 游戏主组件：沿 React fiber 往上找带 handleViewLoadout 的那个，它的 state 里有
// partyInfo、sharableLoadout、sharableProfile。
function findGameNode() {
  try {
    const el = document.querySelector('[class^="GamePage"]');
    if (!el) return null;
    const fiberKey = Reflect.ownKeys(el).find(k => String(k).startsWith("__reactFiber$") || String(k).startsWith("__reactInternalInstance$"));
    let f = el[fiberKey];
    for (let i = 0; f && i < 50; i++, f = f.return) {
      const sn = f.stateNode;
      if (sn && typeof sn.handleViewLoadout === "function" && typeof sn.handleViewProfile === "function" && sn.state) return sn;
    }
  } catch { }
  return null;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function capturePartyShared(kind, raw, partyInfo) {
  if (kind === "loadout") {
    const id = sharedLoadoutCharId(raw);
    const data = parseSharedLoadout(raw);
    if (id == null || !data) return { ok: false, id };
    const slot = partyMembersFrom(partyInfo).find(m => String(m.characterID) === String(id));
    await savePartyShared(id, { name: raw.sharableCharacter?.name || "", loadout: { data, at: Date.now(), slotLoadoutId: slot?.characterLoadoutID ?? null } });
    return { ok: true, id };
  }
  const id = sharedProfileCharId(raw);
  const data = parseSharedProfile(raw);
  if (id == null || !data) return { ok: false, id };
  await savePartyShared(id, { name: data.name, profile: { data, at: Date.now() } });
  return { ok: true, id };
}

let partySeenLoadout = null, partySeenProfile = null;

// 点按钮：让游戏发请求，等 state 里出现这个人的新回复。
async function requestPartyData(kind, member) {
  const node = findGameNode();
  if (!node) { showToast(t("partyNoGame")); return false; }
  const key = kind === "loadout" ? "sharableLoadout" : "sharableProfile";
  const before = node.state[key];
  const belongs = obj => {
    const id = kind === "loadout" ? sharedLoadoutCharId(obj) : sharedProfileCharId(obj);
    return id != null ? String(id) === String(member.characterID) : obj?.sharableCharacter?.name === member.name;
  };
  // 在后台读：游戏收到回复会弹出资料/配装窗口，读取期间用样式藏起来，拿到后用游戏
  // 自己的关闭函数关掉。
  hideSharableWindow(true);
  const close = () => {
    try {
      if (kind === "loadout") node.handleCloseSharableLoadout?.();
      else node.handleCloseSharableProfile?.();
    } catch { }
    setTimeout(() => hideSharableWindow(false), 150);
  };
  try {
    if (kind === "loadout") node.handleViewLoadout(Number(member.characterID), PARTY_VIEW_CONTEXT);
    else node.handleViewProfile(member.name);
    for (let waited = 0; waited < PARTY_REPLY_TIMEOUT_MS; waited += 100) {
      await sleep(100);
      const cur = node.state?.[key];
      if (!cur || cur === before || !belongs(cur)) continue;
      if (kind === "loadout") partySeenLoadout = cur; else partySeenProfile = cur;
      const res = await capturePartyShared(kind, cur, node.state.partyInfo);
      if (!res.ok) showToast(t(kind === "loadout" ? "partyNoLoadout" : "partyReadFail", { name: member.name }));
      return res.ok;
    }
    showToast(t("partyReadFail", { name: member.name }));
    return false;
  } finally {
    close();
  }
}

const PARTY_HIDE_STYLE_ID = "mwi-party-hide-sharable";
function hideSharableWindow(on) {
  let el = document.getElementById(PARTY_HIDE_STYLE_ID);
  if (!on) { el?.remove(); return; }
  if (el) return;
  el = document.createElement("style");
  el.id = PARTY_HIDE_STYLE_ID;
  el.textContent = '[class*="SharableProfile_modalContainer__"],[class*="SharableProfile_modal__"]{display:none !important}';
  document.head.appendChild(el);
}

const hasClass = (el, re) => Array.from(el?.classList || []).some(c => re.test(c));

// 组队页的卡片容器（编辑模式不算；FindParty_ 开头的是找队伍页，不算）。
function partySlotsContainer() {
  return Array.from(document.querySelectorAll('[class*="Party_partySlots__"]'))
    .find(el => hasClass(el, /^Party_partySlots__/)) || null;
}

function partyCardsInPage() {
  const box = partySlotsContainer();
  if (!box) return [];
  // 有人的卡片外面还包着一层（空位卡片没有），所以在整个容器里找，只留最外层的那张。
  const all = Array.from(box.querySelectorAll('[class*="Party_partySlot__"]')).filter(el => hasClass(el, /^Party_partySlot__/));
  return all.filter(el => !hasClass(el, /^Party_editMode__/) && !all.some(o => o !== el && o.contains(el)));
}

function fmtAgo(ts) {
  if (!ts) return t("partyNotRead");
  return new Date(ts).toLocaleString();
}

function makePartyBtn(role) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "mwi-party-btn";
  b.dataset.role = role;
  return b;
}

// 按钮放在卡片下面：卡片容器后面加一行，每个队员一组，按卡片位置对齐。
// 卡片换行（不止一排）时改成竖排列表，每组带名字。
function decoratePartyCards(slotsAll, selfId, all) {
  const box = partySlotsContainer();
  const cards = partyCardsInPage();
  let row = document.getElementById("mwi-party-tools-row");
  if (!box || !cards.length) { row?.remove(); return; }
  if (!row || row.previousElementSibling !== box) {
    row?.remove();
    row = document.createElement("div");
    row.id = "mwi-party-tools-row";
    row.className = "mwi-ui";
    box.insertAdjacentElement("afterend", row);
  }
  const rowRect = row.getBoundingClientRect();
  const tops = new Set(cards.map(c => Math.round(c.getBoundingClientRect().top)));
  const stacked = tops.size > 1;
  row.classList.toggle("stacked", stacked);

  const wanted = new Set();
  const members = slotsAll.filter(m => m?.characterID && m.name);
  cards.forEach(card => {
    // 按卡片上显示的名字找队员（卡片顺序不一定和 partySlotMap 一致）；空位卡片没有名字，跳过。
    // 名字互相包含时取最长的那个。
    const text = card.innerText || card.textContent || "";
    const member = members.filter(m => text.includes(m.name)).sort((a, b) => b.name.length - a.name.length)[0];
    if (!member) return;
    const key = String(member.characterID);
    wanted.add(key);
    let g = row.querySelector(`.mwi-party-tools[data-char-id="${key}"]`);
    if (!g) {
      g = document.createElement("div");
      g.className = "mwi-party-tools";
      g.dataset.charId = key;
      const label = document.createElement("span");
      label.className = "mwi-party-name";
      g.append(label, makePartyBtn("loadout"), makePartyBtn("profile"), makePartyBtn("copy"));
      const note = document.createElement("span");
      note.className = "mwi-party-note";
      g.appendChild(note);
      row.appendChild(g);
    }
    if (stacked) { g.style.left = ""; g.style.width = ""; }
    else {
      const r = card.getBoundingClientRect();
      g.style.left = `${r.left - rowRect.left}px`;
      g.style.width = `${r.width}px`;
    }
    const isSelf = selfId != null && key === String(selfId);
    const entry = partySharedCache[key] || {};
    const stale = partyLoadoutStale(member.characterID, member.characterLoadoutID);
    const importable = partyMemberImport(all, member);
    const [label, loBtn, prBtn, cpBtn] = g.querySelectorAll(".mwi-party-name, .mwi-party-btn");
    const note = g.querySelector(".mwi-party-note");
    label.textContent = member.name;
    // 自己（或别的标签页里自己的角色）的数据直接从游戏 state 取，不用读；
    // 当前角色没选组队配装时提示一下。
    const ownData = importable && importable.source !== "read";
    const hideRead = isSelf || ownData;
    loBtn.style.display = hideRead ? "none" : "";
    prBtn.style.display = hideRead ? "none" : "";
    note.textContent = isSelf ? (importable ? t("partySelfLive") : t("partySelfNoLoadout")) : (ownData ? t("partyOwnLive") : "");
    note.title = ownData ? t("partyOwnTitle") : "";
    note.style.display = note.textContent ? "" : "none";
    loBtn.textContent = t("partyReadLoadout") + (entry.loadout ? (stale ? " ⚠" : " ✓") : "");
    loBtn.classList.toggle("done", !!entry.loadout && !stale);
    loBtn.classList.toggle("stale", stale);
    loBtn.title = stale ? t("partyLoadoutChanged") : fmtAgo(entry.loadout?.at);
    prBtn.textContent = t("partyReadProfile") + (entry.profile ? " ✓" : "");
    prBtn.classList.toggle("done", !!entry.profile);
    prBtn.title = fmtAgo(entry.profile?.at);
    cpBtn.textContent = t("partyCopy");
    cpBtn.classList.add("copy");
    cpBtn.style.display = importable ? "" : "none";
    loBtn.onclick = async () => {
      loBtn.disabled = true; loBtn.textContent = t("partyReading");
      try { await requestPartyData("loadout", member); } finally { loBtn.disabled = false; schedulePartyTick(); }
    };
    prBtn.onclick = async () => {
      prBtn.disabled = true; prBtn.textContent = t("partyReading");
      try { await requestPartyData("profile", member); } finally { prBtn.disabled = false; schedulePartyTick(); }
    };
    cpBtn.onclick = async () => {
      const r = partyMemberImport(await loadAllData(), member);
      if (!r) return;
      try {
        await navigator.clipboard.writeText(JSON.stringify(r.data));
        showToast(t("partyCopied", { name: member.name }));
      } catch { showToast(t("copyFail")); }
    };
  });
  row.querySelectorAll(".mwi-party-tools").forEach(g => { if (!wanted.has(g.dataset.charId)) g.remove(); });
  // 横排时组是绝对定位的，行高按最高的一组撑开。
  row.style.height = stacked ? "" : `${Math.max(0, ...Array.from(row.children).map(g => g.offsetHeight))}px`;
}

// 自己在队伍里时，保持插件的角色存储（面板里那份）是新的：队伍位选的配装变了、或者
// 那套配装在游戏里被改过（对象换了）、或者符石被洗练升级过，就重新读一遍当前角色。
let partyOwnSource = null, partyOwnTalismans = null;
async function refreshOwnCharacterForParty(st, selfMember) {
  const lid = selfMember?.characterLoadoutID;
  const l = lid ? st.characterLoadoutDict?.[lid] : null;
  if (!l || (partyOwnSource === l && partyOwnTalismans === st.characterTalismanMap)) return;
  partyOwnSource = l;
  partyOwnTalismans = st.characterTalismanMap;
  await readAndSaveCurrentPageConfig();
}

// ---------- 星球配装：每个星球、每个难度指定各铁牛角色用哪套配装，组队页核对 ----------
// { [星球 actionHrid]: { [难度 或 "all"]: { [角色 id]: 配装 id } } }
const PLANET_LOADOUTS_KEY = "mwi_planet_loadouts_v1";
const PLANET_TIERS = [0, 1, 2, 3, 4, 5];
const PLANETS = [
  ["smelly_planet", "Smelly Planet", "臭臭星球"],
  ["swamp_planet", "Swamp Planet", "沼泽星球"],
  ["aqua_planet", "Aqua Planet", "海洋星球"],
  ["jungle_planet", "Jungle Planet", "丛林星球"],
  ["gobo_planet", "Gobo Planet", "哥布林星球"],
  ["planet_of_the_eyes", "Planet Of The Eyes", "眼球星球"],
  ["sorcerers_tower", "Sorcerer's Tower", "巫师之塔"],
  ["bear_with_it", "Bear With It", "熊熊星球"],
  ["golem_cave", "Golem Cave", "魔像洞穴"],
  ["twilight_zone", "Twilight Zone", "暮光之地"],
  ["infernal_abyss", "Infernal Abyss", "地狱深渊"],
  ["dragon_planet", "Dragon Planet", "巨龙星球"]
].map(([id, en, zh]) => ({ hrid: "/actions/combat/" + id, en, zh }));

async function loadPlanetLoadouts() { return safeJSONParse(await GM_getValue(PLANET_LOADOUTS_KEY, "{}"), {}) || {}; }

// choices = { [角色 id]: 配装 id，空 = 清除 }，不提到的角色不动；choices 为 null 时删掉整条配置。
// 每次都重新读一遍再改，免得盖掉别的标签页刚存的。
async function savePlanetConfig(hrid, tier, choices) {
  const rules = await loadPlanetLoadouts();
  const byTier = (rules[hrid] ??= {});
  const byChar = choices ? { ...byTier[tier], ...choices } : {};
  for (const id of Object.keys(byChar)) if (!byChar[id]) delete byChar[id];
  if (Object.keys(byChar).length) byTier[tier] = byChar; else delete byTier[tier];
  if (!Object.keys(byTier).length) delete rules[hrid];
  await GM_setValue(PLANET_LOADOUTS_KEY, JSON.stringify(rules));
}

function planetLoadoutFor(rules, hrid, tier, charId) {
  return rules[hrid]?.[tier]?.[charId] ?? rules[hrid]?.all?.[charId] ?? null;
}

// 名字里不含设置里“屏蔽词”的配装。
function unblockedLoadouts(loadouts, settings) {
  const words = (settings.LOADOUT_BLOCK_WORDS || []).map(word => String(word).trim()).filter(Boolean);
  return Object.values(loadouts).filter(lo => !words.some(word => String(lo.name || "").includes(word)));
}

function ironcowChars(all) {
  return Object.entries(all || {}).filter(([, c]) => c?.characterMeta?.gameMode === "ironcow")
    .map(([id, c]) => ({ id, name: c.characterMeta.name || "#" + id, loadouts: c.loadouts || {} }));
}

function planetConfigTitle(planet, tier) {
  return `${planet[currentLang()]} ${tier === "all" ? t("planetAllTiers") : "T" + tier}`;
}

// 队伍当前星球的核对结果；不在星球上、或队里没有自己的铁牛角色时为 null。
function checkPlanetLoadouts(rules, all, members, hrid, tier) {
  const planet = PLANETS.find(p => p.hrid === hrid);
  if (!planet) return null;
  const bad = [], unset = [];
  let checked = 0;
  const chars = ironcowChars(all);
  for (const m of members) {
    const char = chars.find(c => c.id === String(m.characterID));
    if (!char) continue;
    checked++;
    const name = m.name || char.name;
    const wantId = planetLoadoutFor(rules, hrid, tier, char.id);
    if (!wantId) { unset.push(name); continue; }
    const want = char.loadouts[wantId]?.name;
    if (want == null) bad.push(t("planetGone", { name }));
    else if (!m.characterLoadoutID) bad.push(t("planetNone", { name, want }));
    else if (String(m.characterLoadoutID) !== wantId) {
      bad.push(t("planetWrong", { name, want, have: char.loadouts[m.characterLoadoutID]?.name || "#" + m.characterLoadoutID }));
    }
  }
  if (!checked) return null;
  // 一个都没配置时只说“未配置”，不逐个点名。
  const missing = !unset.length ? "" : unset.length === checked ? t("planetNoConfig") : t("planetUnset", { names: unset.join(", ") });
  return { title: planetConfigTitle(planet, tier), warnings: missing ? [...bad, missing] : bad };
}

// 组队卡片上方的一行：不符或没配置时红色警告，都对时绿框。内容没变就不动 DOM（DOM 变化会再触发 tick）。
function renderPlanetCheck(result, hrid, tier) {
  const box = partySlotsContainer();
  let bar = document.getElementById("mwi-planet-check");
  if (!box || !result) { bar?.remove(); return; }
  if (!bar || bar.nextElementSibling !== box) {
    bar?.remove();
    bar = document.createElement("div");
    bar.id = "mwi-planet-check";
    box.insertAdjacentElement("beforebegin", bar);
  }
  const sig = JSON.stringify([result, hrid, tier, currentLang()]);
  if (bar.dataset.sig === sig) return;
  bar.dataset.sig = sig;
  const { title, warnings } = result;
  bar.className = "mwi-ui " + (warnings.length ? "warn" : "ok");
  bar.replaceChildren();
  const add = (cls, text) => {
    const el = document.createElement("span");
    el.className = cls;
    el.textContent = text;
    bar.appendChild(el);
  };
  add("mwi-pc-title", `${warnings.length ? "⚠ " : ""}${title}`);
  warnings.forEach(text => add("mwi-pc-bad", text));
  if (!warnings.length) add("mwi-pc-ok", "✓ " + t("planetOk"));
  const edit = makePartyBtn("planet");
  edit.classList.add("mwi-planet-setup");
  edit.textContent = "⚙\uFE0E " + t("planetEdit");
  // 点的时候再读队伍：换了配装但核对结果没变时，这一行不会重画。
  edit.onclick = () => {
    const members = partyMembersFrom(findGameNode()?.state?.partyInfo);
    openPlanetModal(hrid, tier, Object.fromEntries(members.map(m => [String(m.characterID), m.characterLoadoutID])));
  };
  bar.appendChild(edit);
}

// 管理窗口：上面是新增/修改配置的表单，下面是已有配置的列表。从组队页打开时直接选好当前星球和难度，
// 并填入队员当前选择的配装（current = { [角色 id]: 配装 id }），点保存才生效。
let refreshPlanetList = null; // 窗口开着时用来重画列表

async function openPlanetModal(hrid = PLANETS[0].hrid, tier = "all", current = null) {
  const [all, settings] = await Promise.all([loadAllData(), getSettings()]);
  let rules = await loadPlanetLoadouts();
  const chars = ironcowChars(all);
  document.getElementById("mwi-planet-modal")?.remove();

  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const button = (text, onclick) => {
    const b = el("button", "mwi-party-btn", text);
    b.type = "button";
    b.onclick = onclick;
    return b;
  };
  const nameOf = (c, id) => c.loadouts[id]?.name || t("planetLoadoutGone");

  const modal = el("div", "mwi-ui");
  modal.id = "mwi-planet-modal";
  const closeModal = () => { modal.remove(); refreshPlanetList = null; };
  const head = el("div", "mwi-pl-head");
  const close = button("✕", closeModal);
  close.title = t("closePanel");
  head.append(el("b", "mwi-title", t("planetLoadouts")), close);
  modal.append(head, el("div", "mwi-small-muted", t(chars.length ? "planetHint" : "planetNoChars")));

  if (chars.length) {
    const form = el("div", "mwi-pl-form");
    const formTitle = el("b");
    const field = (label, select) => {
      const l = el("label", "", label);
      l.appendChild(select);
      return l;
    };
    const planetSelect = el("select"), tierSelect = el("select");
    for (const p of PLANETS) planetSelect.add(new Option(p[currentLang()], p.hrid));
    for (const v of ["all", ...PLANET_TIERS]) tierSelect.add(new Option(v === "all" ? t("planetAllTiers") : "T" + v, v));
    const charSelects = chars.map(() => el("select"));
    const deleteBtn = button(t("planetDelete"), () => remove(planetSelect.value, tierSelect.value));
    const newBtn = button(t("planetNew"));
    const actions = el("div", "mwi-pl-actions");
    const status = el("span", "mwi-small-muted");
    const table = el("table");

    // 已配置的（或队伍里正选着的）那套即使被屏蔽或已删除也列出来，否则一保存就丢了。
    const choose = (i, id) => {
      const select = charSelects[i];
      if (id && ![...select.options].some(o => o.value === id)) select.add(new Option(nameOf(chars[i], id), id));
      select.value = id;
    };
    // 表单显示某个星球 + 难度的配置；blank = 不带出已有内容的下一条空配置。
    const showConfig = (planetHrid, tierValue, blank = false) => {
      if (blank) {
        const free = PLANETS.find(p => !rules[p.hrid]);
        if (free) planetHrid = free.hrid;
      }
      planetSelect.value = planetHrid;
      tierSelect.value = String(tierValue);
      const own = rules[planetHrid]?.[tierValue];
      const inherited = tierSelect.value === "all" ? null : rules[planetHrid]?.all;
      formTitle.textContent = t(own ? "planetEditing" : "planetAdd");
      deleteBtn.style.display = newBtn.style.display = own ? "" : "none";
      status.textContent = "";
      chars.forEach((c, i) => {
        const select = charSelects[i], id = own?.[c.id] || "";
        select.replaceChildren(new Option(inherited?.[c.id] ? t("planetInherited", { loadout: nameOf(c, inherited[c.id]) }) : t("planetNotSet"), ""));
        for (const lo of unblockedLoadouts(c.loadouts, settings)) select.add(new Option(lo.name || "#" + lo.id, String(lo.id)));
        choose(i, id);
      });
    };

    const renderList = () => {
      table.replaceChildren();
      table.createTHead().insertRow().append(el("th", "", t("planetPlanet")), el("th", "", t("planetTier")), ...chars.map(c => el("th", "", c.name)), el("th"));
      const body = table.createTBody();
      for (const p of PLANETS) for (const v of ["all", ...PLANET_TIERS]) {
        const config = rules[p.hrid]?.[v];
        if (!config) continue;
        const row = body.insertRow();
        if (p.hrid === planetSelect.value && String(v) === tierSelect.value) row.className = "current";
        row.append(el("td", "", p[currentLang()]), el("td", "", v === "all" ? t("planetAllTiers") : "T" + v));
        for (const c of chars) {
          const id = config[c.id];
          row.append(el("td", id && !c.loadouts[id] ? "gone" : "", id ? nameOf(c, id) : "—"));
        }
        const cell = row.insertCell();
        cell.append(button(t("planetEditBtn"), () => { show(p.hrid, v); modal.scrollTop = 0; }), " ", button(t("planetDelete"), () => remove(p.hrid, v)));
      }
      if (!body.rows.length) {
        const cell = body.insertRow().insertCell();
        cell.colSpan = chars.length + 3;
        cell.textContent = t("planetEmpty");
      }
    };
    const show = (...args) => { showConfig(...args); renderList(); };
    const reload = async () => { rules = await loadPlanetLoadouts(); renderList(); };
    const remove = async (planetHrid, tierValue) => {
      await savePlanetConfig(planetHrid, tierValue, null);
      await reload();
      if (planetHrid === planetSelect.value && String(tierValue) === tierSelect.value) show(planetHrid, tierValue);
      if (IS_MILKY) schedulePartyTick();
    };
    const save = button(t("planetSave"), async () => {
      const choices = Object.fromEntries(chars.map((c, i) => [c.id, charSelects[i].value]));
      if (!Object.values(choices).some(Boolean)) { status.textContent = t("planetPickOne"); return; }
      const planet = PLANETS.find(p => p.hrid === planetSelect.value), tierValue = tierSelect.value;
      await savePlanetConfig(planet.hrid, tierValue, choices);
      await reload();
      show(planet.hrid, tierValue);
      status.textContent = t("planetSaved", { title: planetConfigTitle(planet, tierValue) });
      if (IS_MILKY) schedulePartyTick();
    });
    newBtn.onclick = () => show(PLANETS[0].hrid, "all", true);
    planetSelect.onchange = tierSelect.onchange = () => show(planetSelect.value, tierSelect.value);

    actions.append(save, deleteBtn, newBtn, status);
    form.append(formTitle, field(t("planetPlanet"), planetSelect), field(t("planetTier"), tierSelect),
      ...chars.map((c, i) => field(c.name, charSelects[i])), actions);
    modal.append(form, table);
    show(hrid, tier);
    // 没选组队配装、或选的那套还没读到的角色，保留已有配置。
    const fill = chars.map(c => c.loadouts[current?.[c.id]] ? String(current[c.id]) : "");
    fill.forEach((id, i) => { if (id) choose(i, id); });
    if (fill.some(Boolean)) status.textContent = t("planetFilled");
    refreshPlanetList = reload;
  }
  // 游戏的快捷键别响应窗口里的按键。
  modal.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Escape") closeModal(); });
  document.body.appendChild(modal);
}

GM_addValueChangeListener(PLANET_LOADOUTS_KEY, () => {
  refreshPlanetList?.();
  if (IS_MILKY) schedulePartyTick();
  renderPlanetPresets();
});

let partyTickTimer = null, partyTickRunning = false, partySnapshotSig = "";

function schedulePartyTick() {
  if (partyTickTimer) return;
  partyTickTimer = setTimeout(async () => {
    partyTickTimer = null;
    if (partyTickRunning) { schedulePartyTick(); return; }
    partyTickRunning = true;
    try { await partyTick(); } catch (e) { console.error("Party tick error:", e); }
    partyTickRunning = false;
  }, 400);
}

async function partyTick() {
  const node = findGameNode();
  const st = node?.state;
  if (!st) return;
  const members = partyMembersFrom(st.partyInfo);
  const slotsAll = Object.values(st.partyInfo?.partySlotMap || {}).map(s => s?.characterID ? members.find(m => m.characterID === s.characterID) : null);
  const selfId = st.character?.id ?? null;
  const visible = partyCardsInPage().length > 0;
  const selfMember = members.find(m => String(m.characterID) === String(selfId));
  if (selfMember) await refreshOwnCharacterForParty(st, selfMember);

  // 用户自己点游戏里的"资料"也顺手缓存。配装只在组队页开着、且是队员时才收：
  // 公会试炼的"查看配装"回的是试炼配装，不是组队配装。
  if (st.sharableProfile && st.sharableProfile !== partySeenProfile) {
    partySeenProfile = st.sharableProfile;
    await capturePartyShared("profile", st.sharableProfile, st.partyInfo);
  }
  if (st.sharableLoadout && st.sharableLoadout !== partySeenLoadout) {
    partySeenLoadout = st.sharableLoadout;
    const id = sharedLoadoutCharId(st.sharableLoadout);
    if (visible && members.some(m => String(m.characterID) === String(id))) {
      await capturePartyShared("loadout", st.sharableLoadout, st.partyInfo);
    }
  }

  // 队伍快照给模拟器页用。退队后保留上一次的，方便接着模拟。
  if (members.length) {
    const snap = { selfId, members, actionHrid: st.partyInfo?.party?.actionHrid || "", difficultyTier: st.partyInfo?.party?.difficultyTier ?? 0 };
    const sig = JSON.stringify(snap);
    if (sig !== partySnapshotSig) {
      partySnapshotSig = sig;
      partySnapshotCache = { ...snap, at: Date.now() };
      await GM_setValue(PARTY_SNAPSHOT_KEY, JSON.stringify(partySnapshotCache));
    }
  }

  if (visible) {
    const all = await loadAllData();
    decoratePartyCards(slotsAll, selfId, all);
    const hrid = st.partyInfo?.party?.actionHrid || "", tier = st.partyInfo?.party?.difficultyTier ?? 0;
    renderPlanetCheck(checkPlanetLoadouts(await loadPlanetLoadouts(), all, members, hrid, tier), hrid, tier);
  } else {
    document.getElementById("mwi-party-tools-row")?.remove();
    document.getElementById("mwi-planet-check")?.remove();
  }
}

function startPartyWatcher() {
  const obs = new MutationObserver(() => schedulePartyTick());
  obs.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", () => schedulePartyTick());
  schedulePartyTick();
}

// 模拟器页：按队伍顺序填模拟器的 1..5 号玩家，一次导入。缺数据的队员跳过并提示。
// 和插件面板的序号绑定无关，不读也不改绑定。
// 默认载入游戏里的队伍；也可以传一支按星球配装拼出来的（ownOnly：只用插件保存的那套配装）。
async function loadPartyIntoSimulator(snap = partySnapshotCache) {
  if (!IS_SIM || !snap?.members?.length) { showToast(t("partyNone")); return 0; }
  const all = await loadAllData();
  const picked = {};
  const missing = [];
  snap.members.slice(0, 5).forEach((m, i) => {
    const r = partyMemberImport(all, m);
    if (r && (!snap.ownOnly || r.source === "own")) {
      // 队伍的战斗区域写进每个人的数据（模拟器切换玩家页时按各自的 zone 设置区域）；
      // 模拟时长不带，用模拟器页上的。
      const data = { ...r.data };
      delete data.simulationTime;
      // 地下城不在区域列表里，写进 zone 会把区域下拉框弄空，只在普通区域时写。
      if (snap.actionHrid && simHasOption("selectZone", snap.actionHrid)) data.zone = snap.actionHrid; else delete data.zone;
      picked[i + 1] = { data, name: m.name };
    }
    else missing.push(m.name || "#" + m.characterID);
  });
  if (!Object.keys(picked).length) { showToast(t("partyMissing", { names: missing.join(", ") })); return 0; }
  for (let slot = 1; slot <= 5; slot++) {
    const input = document.querySelector(`#inputSetGroupCombatplayer${slot}`);
    const hit = picked[slot];
    if (!input) continue;
    setInputValue(input, hit ? JSON.stringify(hit.data) : "");
    const tabLink = $(`#player${slot}-tab`);
    if (tabLink && hit?.name) tabLink.innerText = hit.name;
  }
  const allInput = $("#inputSetGroupCombatAll");
  if (allInput) setInputValue(allInput, "");
  const groupTab = $("#group-combat-tab");
  if (groupTab && !groupTab.classList.contains("active")) groupTab.click();
  setTimeout(() => {
    $("#buttonImportSet")?.click();
    applyPartyZoneToSimulator(snap);
    // 切换地下城模式会勾上（或清空）全部玩家，最后只勾载入了的那几个。
    document.querySelectorAll(".player-checkbox").forEach(box => {
      box.checked = !!picked[Number(box.id.replace("player", ""))];
    });
  }, 150);
  const n = Object.keys(picked).length;
  showToast(missing.length ? t("partyLoaded", { n }) + " · " + t("partyMissing", { names: missing.join(", ") }) : t("partyLoaded", { n }));
  return n;
}

function simHasOption(id, value) {
  const sel = document.getElementById(id);
  return !!sel && value != null && Array.from(sel.options).some(o => o.value === String(value) && !o.disabled);
}

// 队伍的区域和难度。地下城：打开"模拟地下城"再选它；普通区域：关掉再选区域。
// 难度最后设：地下城模式会禁用 T3 以上。两边都没有这个区域就什么都不改。
function applyPartyZoneToSimulator(snap) {
  const hrid = snap?.actionHrid;
  const set = (id, value) => {
    const sel = document.getElementById(id);
    sel.value = String(value);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const setToggle = (id, on) => {
    const toggle = document.getElementById(id);
    if (toggle && toggle.checked !== on) { toggle.checked = on; toggle.dispatchEvent(new Event("change", { bubbles: true })); }
  };
  // “更多”里的批量模式（所有区域、迷宫等）开着时选的区域不起作用，所以都关掉。
  // 不能用 click()：页面会拦住“关掉最后一个”的点击。
  const dungeonMode = on => {
    ["simAllZoneToggle", "simAllSoloToggle", "simLabyrinthToggle", "simAllLabyrinthsToggle"].forEach(id => setToggle(id, false));
    setToggle("simDungeonToggle", on);
  };
  if (simHasOption("selectDungeon", hrid)) { dungeonMode(true); set("selectDungeon", hrid); }
  else if (simHasOption("selectZone", hrid)) { dungeonMode(false); set("selectZone", hrid); }
  else return;
  if (simHasOption("selectDifficulty", snap.difficultyTier)) set("selectDifficulty", snap.difficultyTier);
}

// 一个队员现在的状态：ready / noLoadout / stale / noProfile。
function partyMemberState(all, member, selfId) {
  if (partyMemberImport(all, member)) return "ready";
  const entry = partySharedCache[String(member.characterID)];
  if (!entry?.loadout) return "noLoadout";
  if (partyLoadoutStale(member.characterID, member.characterLoadoutID)) return "stale";
  if (!entry.profile) return "noProfile";
  return "noLoadout";
}

const PARTY_STATE_TEXT = { ready: "partyStateReady", noLoadout: "partyStateNoLoadout", noProfile: "partyStateNoProfile", stale: "partyStateStale" };

// 模拟器主页里放两条横幅（队伍、星球配装）的容器，在玩家页签上面：它们载入的是整支队伍。
// 找不到页签那排就放页面最上面。
function simTopBars() {
  let box = document.getElementById("mwi-top-bars");
  if (!box) {
    box = document.createElement("div");
    box.id = "mwi-top-bars";
    const tabs = document.getElementById("topBar") || document.getElementById("playerTab");
    if (tabs) tabs.before(box);
    else document.body.prepend(box);
  }
  return box;
}

// 模拟器主页顶部的黄色横幅：队伍成员和各自的数据状态，点按钮载入整支队伍。
// 有队伍快照就一直显示，没有关闭按钮。
let partyBannerSeq = 0;
async function renderPartyBanner() {
  if (!IS_SIM_MAIN_PAGE || !document.body) return;
  const seq = ++partyBannerSeq;
  const snap = partySnapshotCache;
  let banner = document.getElementById("mwi-party-banner");
  if (!snap?.members?.length) { banner?.remove(); return; }
  const all = await loadAllData();
  if (seq !== partyBannerSeq) return;
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "mwi-party-banner";
    banner.className = "mwi-ui";
    simTopBars().prepend(banner);
  }
  const rows = snap.members.slice(0, 5).map(m => ({ m, state: partyMemberState(all, m, snap.selfId) }));
  const ready = rows.filter(r => r.state === "ready").length;
  banner.innerHTML = "";
  const label = document.createElement("span");
  label.className = "mwi-pb-label";
  label.textContent = t("partyLabel");
  banner.appendChild(label);
  for (const r of rows) {
    const chip = document.createElement("span");
    chip.className = "mwi-pb-member " + (r.state === "ready" ? "ok" : "miss");
    chip.textContent = `${r.m.name || "#" + r.m.characterID} ${r.state === "ready" ? "✓" : "✗"} ${t(PARTY_STATE_TEXT[r.state])}`;
    banner.appendChild(chip);
  }
  const load = document.createElement("button");
  load.type = "button";
  load.className = "mwi-pb-load";
  load.textContent = `${t("partyLoad")} (${ready}/${rows.length})`;
  load.disabled = ready === 0;
  load.onclick = async () => {
    await loadPartyIntoSimulator();
    renderPartyBanner();
  };
  banner.appendChild(load);
  if (ready < rows.length) {
    const hint = document.createElement("span");
    hint.className = "mwi-pb-hint";
    hint.textContent = t("partyBannerHint");
    banner.appendChild(hint);
  }
}

// 模拟器主页：每个配置过的星球一组难度按钮，点一下就载入队伍、星球和难度。
// 有“所有难度”的配置时六个难度都列出来，否则只列单独配置过的。
let planetPresetsSeq = 0;
async function renderPlanetPresets() {
  if (!IS_SIM_MAIN_PAGE || !document.body) return;
  const seq = ++planetPresetsSeq;
  const [all, rules] = await Promise.all([loadAllData(), loadPlanetLoadouts()]);
  if (seq !== planetPresetsSeq) return;
  const chars = ironcowChars(all);
  let bar = document.getElementById("mwi-planet-presets");
  if (!chars.length) { bar?.remove(); return; }
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "mwi-planet-presets";
    bar.className = "mwi-ui";
    simTopBars().append(bar);
  }
  const label = document.createElement("b");
  label.textContent = t("planetLoadouts");
  bar.replaceChildren(label);
  for (const planet of PLANETS) {
    const config = rules[planet.hrid];
    if (!config) continue;
    const group = document.createElement("span");
    group.className = "mwi-pp-planet";
    group.append(planet[currentLang()]);
    for (const tier of PLANET_TIERS) {
      if (!config.all && !config[tier]) continue;
      const members = chars.map(c => ({ characterID: c.id, name: c.name, characterLoadoutID: planetLoadoutFor(rules, planet.hrid, tier, c.id) }));
      const b = makePartyBtn("preset");
      b.textContent = "T" + tier;
      b.title = [t("planetLoadTitle"), ...members.map((m, i) => `${m.name}: ${m.characterLoadoutID ? chars[i].loadouts[m.characterLoadoutID]?.name || t("planetLoadoutGone") : t("planetNotSet")}`)].join("\n");
      b.onclick = () => loadPartyIntoSimulator({ members, actionHrid: planet.hrid, difficultyTier: tier, ownOnly: true });
      group.appendChild(b);
    }
    bar.appendChild(group);
  }
  const edit = makePartyBtn("planet");
  edit.classList.add("mwi-planet-setup");
  edit.textContent = "⚙\uFE0E " + t("planetEdit");
  edit.onclick = () => openPlanetModal();
  bar.appendChild(edit);
}

GM_addValueChangeListener(STORAGE_KEY, () => renderPlanetPresets());
GM_addValueChangeListener(PARTY_SHARED_KEY, async () => {
  await loadPartyCaches();
  if (IS_MILKY) schedulePartyTick();
  window.__mwi_panel?.refresh?.();
  renderPartyBanner();
});
GM_addValueChangeListener(PARTY_SNAPSHOT_KEY, async () => {
  await loadPartyCaches();
  window.__mwi_panel?.refresh?.();
  renderPartyBanner();
});

function waitForGameReady(timeoutMs = 8000, interval = 300) {
  return new Promise((resolve) => {
    const start = Date.now();
    const tick = async () => {
      const st = readGameStateFromPage();
      if (st && st.character && (st.characterLoadoutDict || st.characterLoadoutDict === undefined)) { resolve(st); return; }
      if (Date.now() - start > timeoutMs) { resolve(null); return; }
      setTimeout(tick, interval);
    };
    tick();
  });
}

function constrainBtnToScreen(btn) {
  const btnRect = btn.getBoundingClientRect();
  const btnWidth = btnRect.width || 40;
  const btnHeight = btnRect.height || 40;
  const minOffset = 8;
  let newLeft = parseFloat(btn.style.left) || 0;
  let newTop = parseFloat(btn.style.top) || 0;
  newLeft = Math.max(minOffset, Math.min(newLeft, window.innerWidth - btnWidth - minOffset));
  newTop = Math.max(minOffset, Math.min(newTop, window.innerHeight - btnHeight - minOffset));
  btn.style.left = `${newLeft}px`;
  btn.style.top = `${newTop}px`;
}

function positionPanelNearButton(btn, panel) {
  if (IS_MILKY) {
    if (!panel.dataset.mwiPositioned) {
      const panelW = 360 * currentScale;
      const panelH = Math.min(560 * currentScale, window.innerHeight - 16);
      panel.style.left = `${Math.round((window.innerWidth - panelW) / 2)}px`;
      panel.style.top = `${Math.round((window.innerHeight - panelH) / 2)}px`;
      panel.dataset.mwiPositioned = "true";
    }
    return;
  }
  const btnRect = btn.getBoundingClientRect();
  panel.style.display = panel.style.display === "flex" ? "flex" : "none";
  const panelW = 360 * currentScale;
  const panelH = 360 * currentScale;
  const minOffset = 8;
  let left, top;
  const rightSpace = window.innerWidth - btnRect.right;
  const leftSpace = btnRect.left;

  if (panelPositionLock.horizontal === "right") {
    if (rightSpace >= panelW + minOffset) {
      left = btnRect.right + minOffset;
    } else {
      panelPositionLock.horizontal = "left";
      left = Math.max(minOffset, btnRect.left - panelW - minOffset);
    }
  } else {
    if (leftSpace >= panelW + minOffset) {
      left = Math.max(minOffset, btnRect.left - panelW - minOffset);
    } else {
      panelPositionLock.horizontal = "right";
      left = btnRect.right + minOffset;
    }
  }

  const btnCenterY = btnRect.top + btnRect.height / 2;
  const bottomSpace = window.innerHeight - btnRect.bottom;
  const topSpace = btnRect.top;

  if (panelPositionLock.vertical === "bottom") {
    if (bottomSpace >= panelH + minOffset) {
      top = btnRect.top;
    } else {
      panelPositionLock.vertical = "top";
      top = btnRect.bottom - panelH;
    }
  } else {
    if (topSpace >= panelH + minOffset) {
      top = btnRect.bottom - panelH;
    } else {
      panelPositionLock.vertical = "bottom";
      top = btnRect.top;
    }
  }

  left = Math.max(minOffset, Math.min(left, window.innerWidth - panelW - minOffset));
  top = Math.max(minOffset, Math.min(top, window.innerHeight - panelH - minOffset));
  panel.style.left = `${Math.round(left)}px`;
  panel.style.top = `${Math.round(top)}px`;
}

// 悬浮按钮的图标：盾牌上交叉双剑。脚本头里的 @icon 是同一张图，改的时候一起改。
const PLUGIN_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><defs><linearGradient id="mwiBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b2a78"/><stop offset="1" stop-color="#0f8f8a"/></linearGradient><linearGradient id="mwiSh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f63"/><stop offset="1" stop-color="#14344f"/></linearGradient><g id="mwiSw"><path d="M24 3l3 4v23h-6V7z" fill="#f4f8ff"/><path d="M24 3l3 4v23h-3z" fill="#a9bddb"/><path d="M17 30h14v3.4H17z" fill="#ffc94d"/><path d="M22.4 33.4h3.2V40h-3.2z" fill="#a8672a"/><circle cx="24" cy="41.5" r="2.4" fill="#ffc94d"/></g></defs><rect width="48" height="48" rx="12" fill="url(#mwiBg)"/><path d="M24 7l14 4.5V23c0 9-6 15-14 18.5C16 38 10 32 10 23V11.5z" fill="url(#mwiSh)" stroke="#ffc94d" stroke-width="2" stroke-linejoin="round"/><use href="#mwiSw" transform="rotate(45 24 24)"/><use href="#mwiSw" transform="rotate(-45 24 24)"/></svg>`;

async function createFloatingUI() {
  if ($("#mwi-floating-btn")) return;
  const settings = await getSettings();
  window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, settings);
  const btn = document.createElement("div");
  btn.id = "mwi-floating-btn";
  btn.className = "mwi-ui";
  btn.innerHTML = PLUGIN_ICON;
  btn.dataset.mwiI18nTitle = "floatingBtnTitle";
  document.body.appendChild(btn);
  const panel = document.createElement("div");
  panel.id = "mwi-panel";
  panel.className = "mwi-ui";
  panel.innerHTML = `
    <div id="mwi-panel-drag-handle" style="display:flex;justify-content:space-between;align-items:center">
      <div style="display:flex;align-items:center;gap:8px;min-width:0">
        <div id="s_mwi_settings_btn" class="mwi-ui" data-mwi-i18n-title="settings">⚙️</div>
        <h4 class="mwi-title" style="margin:0;" data-mwi-i18n="panelTitle"></h4>
      </div>
      <div style="display:flex;align-items:center;gap:8px">
        <button id="mwi-planet-open" class="mwi-party-btn" type="button" data-mwi-i18n="planetLoadouts"></button>
        <button id="mwi-panel-close" class="mwi-item-btn mwi-btn-text" data-mwi-i18n-title="closePanel">✕</button>
      </div>
    </div>
    <div id="mwi-select-label"><div class="mwi-section-label mwi-small-muted" data-mwi-i18n="slot"></div></div>
    <div class="mwi-row" id="mwi-slot-row"></div>
    <div id="mwi-slot-binding" class="mwi-small-muted">
      <span id="mwi-slot-binding-text"></span>
      <span id="mwi-slot-unbind" data-mwi-i18n="unbind"></span>
      <span id="mwi-slot-unbind-all" data-mwi-i18n="unbindAll"></span>
    </div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
      <div class="mwi-section-label mwi-small-muted" data-mwi-i18n="character"></div>
      <div id="mwi-role-last-saved" class="mwi-section-label mwi-small-muted"></div>
      <button id="mwi-refresh-btn" class="mwi-item-btn mwi-btn-text" data-mwi-i18n-title="refresh"><span class="mwi-refresh-icon">⟳</span></button>
    </div>
    <div class="mwi-row" id="mwi-char-row"></div>
    <div><div class="mwi-section-label mwi-small-muted" data-mwi-i18n="loadouts"></div></div>
    <div class="mwi-row" id="mwi-load-row"></div>
    <details id="mwi-char-detail">
      <summary id="mwi-char-detail-summary"></summary>
      <div id="mwi-char-detail-body"></div>
    </details>
  `;
  document.body.appendChild(panel);

  // 游戏页和模拟器页都用同一个可拖动的悬浮按钮作为入口。
  const settingsModal = buildSettingsModal();
  document.body.appendChild(settingsModal.modal);
  applyStaticTexts();
  const root = document.documentElement;
  const currentSite = IS_SIM ? "sim" : "game";
  const UI_POS_LAST_CURRENT = IS_SIM ? UI_POS_LAST_SIM : UI_POS_LAST_GAME;
  currentScale = IS_SIM ? window.__mwi_settings_cache.SIM_SCALE : window.__mwi_settings_cache.MWI_SCALE;

  function applyGameTheme(theme) {
    root.classList.remove("mwi-theme-dark", "mwi-theme-light");
    if (theme === "dark") root.classList.add("mwi-theme-dark");
    else if (theme === "light") root.classList.add("mwi-theme-light");
  }

  function applySimTheme(theme) {
    root.classList.remove("mwi-theme-dark", "mwi-theme-light");
    if (theme === "dark") root.classList.add("mwi-theme-dark");
    else if (theme === "light") root.classList.add("mwi-theme-light");
    else {
      const chk = $("#darkModeToggle");
      if (chk) root.classList.add(chk.checked ? "mwi-theme-dark" : "mwi-theme-light");
    }
  }

  function applyScalesAndTheme() {
    const s = window.__mwi_settings_cache;
    currentScale = IS_SIM ? s.SIM_SCALE : s.MWI_SCALE;
    if (IS_MILKY) {
      panel.style.transform = `scale(${currentScale})`;
      panel.style.transformOrigin = "top left";
      btn.style.transform = `scale(${currentScale})`;
      btn.style.transformOrigin = "top left";
      const modal = $("#mwi-settings-modal");
      if (modal) modal.style.transform = `scale(${currentScale})`;
      applyGameTheme(s.GAME_THEME);
    } else {
      root.classList.add("mwi-sim-scale");
      panel.style.transform = `scale(${currentScale})`;
      panel.style.transformOrigin = "top left";
      btn.style.transform = `scale(${currentScale})`;
      btn.style.transformOrigin = "top left";
      const modal = $("#mwi-settings-modal");
      if (modal) modal.style.transform = `scale(${currentScale})`;
      applySimTheme(s.SIM_THEME);
    }
    panel.style.fontSize = "14px";
    const modal = $("#mwi-settings-modal");
    if (modal) {
      modal.classList.toggle("dark", IS_SIM ? s.SIM_THEME === "dark" : s.GAME_THEME === "dark");
    }
    positionPanelNearButton(btn, panel);
  }

  applyScalesAndTheme();

  if (IS_SIM) {
    const chk = $("#darkModeToggle");
    if (chk) root.classList.remove("mwi-theme-dark", "mwi-theme-light"), root.classList.add(chk.checked ? "mwi-theme-dark" : "mwi-theme-light");
    const obs = new MutationObserver(() => {
      if (window.__mwi_settings_cache.SIM_THEME === "follow") {
        const c = $("#darkModeToggle");
        if (c) {
          root.classList.remove("mwi-theme-dark", "mwi-theme-light");
          root.classList.add(c.checked ? "mwi-theme-dark" : "mwi-theme-light");
        }
      }
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  const uiKey = IS_SIM ? UI_POS_SIM : UI_POS_GAME;

  async function loadAndApplySavedBtnPos() {
    if (IS_MILKY) {
      const pos = safeJSONParse(await GM_getValue(UI_POS_PANEL_GAME, null), null);
      const panelW = 360 * currentScale;
      const panelH = Math.min(560 * currentScale, window.innerHeight - 16);
      const isOnScreen = pos && Number.isFinite(pos.left) && Number.isFinite(pos.top)
        && pos.left >= 8 && pos.top >= 8
        && pos.left <= window.innerWidth - panelW - 8
        && pos.top <= window.innerHeight - panelH - 8;
      if (isOnScreen) {
        panel.style.left = `${pos.left}px`;
        panel.style.top = `${pos.top}px`;
      } else {
        panel.style.left = `${Math.round((window.innerWidth - panelW) / 2)}px`;
        panel.style.top = `${Math.round((window.innerHeight - panelH) / 2)}px`;
        await GM_setValue(UI_POS_PANEL_GAME, JSON.stringify({ left: parseFloat(panel.style.left), top: parseFloat(panel.style.top) }));
      }
      panel.dataset.mwiPositioned = "true";
      // 游戏页的面板位置独立保存，悬浮按钮的位置照常往下读。
    }
    const pos = safeJSONParse(await GM_getValue(uiKey, null), null);
    const last = safeJSONParse(await GM_getValue(UI_POS_LAST_CURRENT, null), null);
    if (last && last.ts && (!pos || last.ts >= (pos.ts || 0))) {
      btn.style.left = last.left;
      btn.style.top = last.top;
      await GM_setValue(uiKey, JSON.stringify(last));
    } else if (pos && pos.left && pos.top) {
      btn.style.left = pos.left;
      btn.style.top = pos.top;
    } else {
      btn.style.left = "12px";
      btn.style.top = "25%";
    }
    constrainBtnToScreen(btn);
    positionPanelNearButton(btn, panel);
  }

  await loadAndApplySavedBtnPos();

  if (IS_MILKY) {
    const dragHandle = $("#mwi-panel-drag-handle");
    let panelDragging = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;

    dragHandle.addEventListener("pointerdown", event => {
      if (event.button !== 0 || event.target.closest("button, #s_mwi_settings_btn")) return;
      panelDragging = true;
      startX = event.clientX; startY = event.clientY;
      startLeft = parseFloat(panel.style.left) || 0;
      startTop = parseFloat(panel.style.top) || 0;
      dragHandle.setPointerCapture?.(event.pointerId);
      panel.style.transition = "none";
    });
    document.addEventListener("pointermove", event => {
      if (!panelDragging) return;
      panel.style.left = `${startLeft + event.clientX - startX}px`;
      panel.style.top = `${startTop + event.clientY - startY}px`;
    });
    document.addEventListener("pointerup", async event => {
      if (!panelDragging) return;
      panelDragging = false;
      dragHandle.releasePointerCapture?.(event.pointerId);
      panel.style.transition = "";
      const rect = panel.getBoundingClientRect();
      const isOnScreen = rect.left >= 8 && rect.top >= 8 && rect.right <= window.innerWidth - 8 && rect.bottom <= window.innerHeight - 8;
      if (!isOnScreen) {
        delete panel.dataset.mwiPositioned;
        positionPanelNearButton(btn, panel);
      }
      await GM_setValue(UI_POS_PANEL_GAME, JSON.stringify({ left: parseFloat(panel.style.left), top: parseFloat(panel.style.top) }));
    });
  }

  let dragging = false, startX = 0, startY = 0, startLeft = 0, startTop = 0, moved = false;
  const DRAG_THRESHOLD = 6;

  btn.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    dragging = true; moved = false;
    startX = e.clientX; startY = e.clientY;
    startLeft = btn.offsetLeft; startTop = btn.offsetTop;
    btn.setPointerCapture && btn.setPointerCapture(e.pointerId);
    btn.style.transition = "none";
  });

  document.addEventListener("pointermove", e => {
    if (!dragging) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) moved = true;
    let newLeft = startLeft + dx;
    let newTop = startTop + dy;
    btn.style.left = `${newLeft}px`;
    btn.style.top = `${newTop}px`;
    constrainBtnToScreen(btn);
    positionPanelNearButton(btn, panel);
  });

  document.addEventListener("pointerup", async e => {
    if (!dragging) return;
    dragging = false;
    btn.style.transition = "all .18s ease";
    btn.releasePointerCapture && btn.releasePointerCapture(e.pointerId);
    constrainBtnToScreen(btn);
    const payload = { left: btn.style.left, top: btn.style.top, ts: nowTs() };
    await GM_setValue(uiKey, JSON.stringify(payload));
    await GM_setValue(UI_POS_LAST_CURRENT, JSON.stringify(payload));
  });

  GM_addValueChangeListener(UI_POS_LAST_CURRENT, async (_, __, newVal) => {
    try {
      const p = safeJSONParse(newVal, null);
      if (!p) return;
      btn.style.left = p.left;
      btn.style.top = p.top;
      constrainBtnToScreen(btn);
      await GM_setValue(uiKey, JSON.stringify(p));
      positionPanelNearButton(btn, panel);
    } catch { }
  });

  const slotRow = $("#mwi-slot-row"), selectLabel = $("#mwi-select-label"), charRow = $("#mwi-char-row"), loadRow = $("#mwi-load-row");
  const roleLastSavedEl = $("#mwi-role-last-saved"), refreshBtn = $("#mwi-refresh-btn"), panelCloseBtn = $("#mwi-panel-close");
  const charDetailSummary = $("#mwi-char-detail-summary");
  const charDetailBody = $("#mwi-char-detail-body");
  const slotBindingRow = $("#mwi-slot-binding"), slotBindingTextEl = $("#mwi-slot-binding-text"), slotUnbindBtn = $("#mwi-slot-unbind"), slotUnbindAllBtn = $("#mwi-slot-unbind-all");
  let selectedSlot = 1;
  let selectedCharacterId = null;

  slotUnbindBtn?.addEventListener("click", () => {
    setSlotBinding(selectedSlot, null);
    renderSlots();
  });

  slotUnbindAllBtn?.addEventListener("click", () => {
    try { localStorage.removeItem(SLOT_BINDINGS_KEY); } catch { }
    renderSlots();
    showToast(t("bindingsCleared"));
  });

  $("#mwi-planet-open").addEventListener("click", () => openPlanetModal());

  panelCloseBtn.addEventListener("click", async () => {
    panel.style.display = "none";
    if (IS_SIM) await GM_setValue(KEY_SIM_PANEL_OPEN, "closed");
  });

  // 各个 render 都是异步的，切语言、改设置时会被好几个监听器同时触发。每次调用拿一个
  // 序号，await 回来后只有最新的那次才动 DOM；清空也放在 await 之后，否则几次调用
  // 会各自往同一个容器里追加一遍。
  const renderSeq = {};
  function beginRender(name) {
    const id = (renderSeq[name] = (renderSeq[name] || 0) + 1);
    return () => renderSeq[name] === id;
  }

  function slotBindingText(all, slot, binding) {
    if (!binding) return t("slotNotBound", { slot });
    const hit = resolveSlotBinding(all, binding);
    if (!hit) return t("slotBindingMissing", { slot });
    return t("slotBoundTo", { slot, char: hit.char.characterMeta?.name || binding.charName || "#" + binding.charId, loadout: hit.lo.name || binding.loadoutName || "#" + hit.lo.id });
  }

  async function renderSlots() {
    if (!slotRow) return;
    const isCurrent = beginRender("slots");
    const bindings = IS_SIM ? loadSlotBindings() : {};
    const all = IS_SIM ? await loadAllData() : {};
    if (!isCurrent()) return;
    slotRow.innerHTML = "";
    for (let i = 1; i <= 5; i++) {
      const b = document.createElement("div");
      b.className = "mwi-slot-btn mwi-ui mwi-btn-text";
      b.innerText = String(i);
      if (i === selectedSlot) b.classList.add("selected");
      if (bindings[i]) {
        b.classList.add("mwi-bound");
        b.title = slotBindingText(all, i, bindings[i]);
      }
      b.onclick = async () => {
        selectedSlot = i;
        $$(".mwi-slot-btn").forEach(x => x.classList.remove("selected"));
        b.classList.add("selected");
        renderSlotBinding();
        // 序号有绑定就跳到绑定的角色，配装列表里会高亮绑定的那套。
        const binding = IS_SIM ? loadSlotBindings()[i] : null;
        const hit = binding && resolveSlotBinding(await loadAllData(), binding);
        if (hit && selectedSlot === i && selectedCharacterId !== String(binding.charId)) {
          selectedCharacterId = String(binding.charId);
          await renderCharacters();
        }
        renderLoadouts();
      };
      slotRow.appendChild(b);
    }
    renderSlotBinding();
  }

  async function renderSlotBinding() {
    if (!slotBindingRow) return;
    if (!IS_SIM) { slotBindingRow.style.display = "none"; return; }
    const isCurrent = beginRender("slotBinding");
    const bindings = loadSlotBindings();
    const binding = bindings[selectedSlot];
    const all = await loadAllData();
    if (!isCurrent()) return;
    slotBindingTextEl.innerText = slotBindingText(all, selectedSlot, binding);
    slotBindingTextEl.title = slotBindingTextEl.innerText;
    slotUnbindBtn.style.display = binding ? "" : "none";
    slotUnbindAllBtn.style.display = Object.keys(bindings).length ? "" : "none";
  }

  async function updateRoleLastSavedDisplay() {
    const all = await loadAllData();
    if (!selectedCharacterId || !all[selectedCharacterId]) {
      roleLastSavedEl.innerText = t("notSelected");
      return;
    }
    const ts = all[selectedCharacterId].lastSavedAt;
    roleLastSavedEl.innerText = ts ? t("lastSynced", { time: new Date(ts).toLocaleString(currentLang() === "zh" ? "zh-CN" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) }) : t("notRead");
    roleLastSavedEl.title = ts ? new Date(ts).toLocaleString() : "";
  }

  function detailGroup(title, rows, emptyText) {
    const group = document.createElement("div");
    group.className = "mwi-detail-group";
    const label = document.createElement("div");
    label.className = "mwi-section-label mwi-small-muted";
    label.innerText = title;
    group.appendChild(label);

    if (!rows.length) {
      const empty = document.createElement("div");
      empty.className = "mwi-small-muted";
      empty.innerText = emptyText;
      group.appendChild(empty);
      return group;
    }

    const grid = document.createElement("div");
    grid.className = "mwi-detail-grid";
    for (const [name, level, hint] of rows) {
      const nameEl = document.createElement("div");
      nameEl.innerText = name;
      if (hint) nameEl.title = hint;
      const levelEl = document.createElement("div");
      levelEl.className = "mwi-detail-lv";
      levelEl.innerText = "Lv " + level;
      grid.appendChild(nameEl);
      grid.appendChild(levelEl);
    }
    group.appendChild(grid);
    return group;
  }

  // 选中角色后的只读预览：神龛等级 + 已学的全部技能等级。默认折叠，
  // 展开状态不随重渲染变化，所以切角色时内容会就地更新。
  async function renderCharacterDetails() {
    const isCurrent = beginRender("charDetails");
    if (!selectedCharacterId) {
      charDetailBody.innerHTML = "";
      charDetailSummary.innerText = t("charDetail");
      charDetailBody.innerHTML = `<div class="mwi-section-label mwi-small-muted">${t("pickCharacter")}</div>`;
      return;
    }

    const all = await loadAllData();
    if (!isCurrent()) return;
    charDetailBody.innerHTML = "";
    const char = all[selectedCharacterId];
    if (!char) {
      charDetailSummary.innerText = t("charDetail");
      charDetailBody.innerHTML = `<div class="mwi-section-label mwi-small-muted">${t("noCharData")}</div>`;
      return;
    }

    const { guildShrine, abilityLevels } = characterExtras(char);

    const shrineKeys = COMBAT_SHRINES
      .concat(Object.keys(guildShrine || {}).filter(k => !COMBAT_SHRINES.includes(k)))
      .filter(k => guildShrine && k in guildShrine);
    const shrineRows = shrineKeys.map(k => [shrineLabel(k), Number(guildShrine[k]) || 0, "/shrines/" + k]);

    const abilityRows = Object.entries(abilityLevels || {})
      .map(([hrid, level]) => [prettyAbilityName(hrid), Number(level) || 0, hrid])
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

    charDetailSummary.innerText = t("charDetailCount", { shrines: shrineRows.length, abilities: abilityRows.length, items: Object.keys(char.ownedItems || {}).length });
    const exportBtn = document.createElement("button");
    exportBtn.className = "mwi-item-btn mwi-btn-text";
    exportBtn.style.marginBottom = "6px";
    exportBtn.innerText = t("exportChar");
    exportBtn.title = t("exportCharTitle");
    const exportId = selectedCharacterId;
    exportBtn.onclick = () => {
      exportCharacterFile(exportId, char);
      showToast(t("exportedChar", { name: char.characterMeta?.name || exportId }));
    };
    charDetailBody.appendChild(exportBtn);
    charDetailBody.appendChild(detailGroup(t("shrines"), shrineRows, t("noShrineData")));
    charDetailBody.appendChild(detailGroup(t("abilityLevels"), abilityRows, t("noAbilityData")));
  }

  async function renderCharacters() {
    const isCurrent = beginRender("characters");
    const all = await loadAllData();
    if (!isCurrent()) return;
    mirrorStoreToPage();
    const ids = Reflect.ownKeys(all);
    if (ids.length === 0) {
      charRow.innerHTML = `<div class="mwi-section-label mwi-small-muted">${t("noCharacters")}</div>`;
      roleLastSavedEl.innerText = t("notSelected");
      renderCharacterDetails();
      return;
    }
    if (!selectedCharacterId || !all[selectedCharacterId]) {
      if (IS_MILKY) {
        const st = readGameStateFromPage();
        if (st && st.character) selectedCharacterId = String(st.character.id);
        else selectedCharacterId = ids[0];
      } else {
        const last = await GM_getValue(KEY_LAST_ACTIVE_CHAR, null);
        if (!isCurrent()) return;
        if (last && all[last]) selectedCharacterId = last;
        else selectedCharacterId = ids[0];
      }
    }
    charRow.innerHTML = "";
    for (const id of ids) {
      const meta = all[id].characterMeta || {};
      const name = meta.name || ("#" + id);
      const wrap = document.createElement("div");
      wrap.className = "mwi-char-item";
      const b = document.createElement("div");
      b.className = "mwi-item-btn mwi-ui mwi-btn-text";
      if (id === selectedCharacterId) b.classList.add("selected");
      b.innerHTML = `<div style="font-weight:600">${name}</div>`;
      b.onclick = () => {
        selectedCharacterId = id;
        $$(".mwi-item-btn").forEach(x => {
          if (x.parentElement?.querySelector(".mwi-delete-btn")) x.classList.remove("selected");
        });
        b.classList.add("selected");
        renderLoadouts();
        renderCharacterDetails();
        updateRoleLastSavedDisplay();
      };
      const del = document.createElement("div");
      del.className = "mwi-delete-btn mwi-btn-text";
      del.innerText = "✕";
      del.onclick = async e => {
        e.stopPropagation();
        if (confirm(t("confirmDelete", { name }))) {
          const all2 = await loadAllData();
          delete all2[id];
          await saveAllData(all2);
          if (id === selectedCharacterId) selectedCharacterId = null;
          renderCharacters();
          renderLoadouts();
          updateRoleLastSavedDisplay();
        }
      };
      wrap.appendChild(b); wrap.appendChild(del); charRow.appendChild(wrap);
    }
    renderCharacterDetails();
    updateRoleLastSavedDisplay();
  }

  async function renderLoadouts() {
    const isCurrent = beginRender("loadouts");
    if (!selectedCharacterId) {
      loadRow.innerHTML = `<div class="mwi-section-label mwi-small-muted">${t("pickCharacter")}</div>`;
      return;
    }
    const all = await loadAllData();
    const settings = await getSettings();
    if (!isCurrent()) return;
    loadRow.innerHTML = "";
    const char = all[selectedCharacterId];
    if (!char || !char.loadouts || Reflect.ownKeys(char.loadouts).length === 0) {
      loadRow.innerHTML = `<div class="mwi-section-label mwi-small-muted">${t("noLoadouts")}</div>`;
      return;
    }
    const characterTriggerMap = char.triggerMap || {};
    const slotBinding = IS_SIM ? loadSlotBindings()[selectedSlot] : null;
    const boundLoadout = slotBinding && String(slotBinding.charId) === String(selectedCharacterId)
      ? resolveSlotBinding(all, slotBinding)?.lo : null;
    const visibleLoadouts = unblockedLoadouts(char.loadouts, settings);
    if (visibleLoadouts.length === 0) {
      loadRow.innerHTML = `<div class="mwi-section-label mwi-small-muted">${t("allBlocked")}</div>`;
      return;
    }
    for (const lo of visibleLoadouts) {
      const b = document.createElement("div");
      b.className = "mwi-item-btn mwi-ui mwi-btn-text";
      b.innerText = b.title = lo.name || ("#" + lo.id);
      if (lo === boundLoadout) b.classList.add("selected");
      b.onclick = async () => {
        if (!selectedCharacterId || !selectedSlot) return;
        const charData = all[selectedCharacterId];
        const loadoutData = lo.data;
        if (IS_MILKY) {
          try {
            const mergedData = convertLoadoutToImportFormat(loadoutData, characterTriggerMap);
            const payload = JSON.stringify(mergedData || {});
            await navigator.clipboard.writeText(payload);
            showToast(t("copiedLoadout", { char: charData.characterMeta.name || t("unknownChar"), loadout: lo.name || t("unknownLoadout") }));
          } catch {
            showToast(t("copyFail"));
          }
        } else {
          await importLoadoutToSimulator(loadoutData, selectedSlot, characterTriggerMap);
          setSlotBinding(selectedSlot, { charId: selectedCharacterId, loadoutId: lo.id, charName: charData.characterMeta?.name || "", loadoutName: lo.name || "" });
          renderSlots();
          renderLoadouts();
          showToast(t("importedToSlot", { slot: selectedSlot }));
          return;
        }
        b.classList.add("selected");
        setTimeout(() => b.classList.remove("selected"), 700);
      };
      loadRow.appendChild(b);
    }
  }

  refreshBtn.addEventListener("click", async () => {
    refreshBtn.classList.add("mwi-refreshing");
    refreshBtn.disabled = true;
    try {
      const currentSelectedCharId = selectedCharacterId;
      await readAndSaveCurrentPageConfig();
      await renderCharacters();
      await renderLoadouts();
      if (currentSelectedCharId) {
        const all = await loadAllData();
        if (all[currentSelectedCharId]) {
          selectedCharacterId = currentSelectedCharId;
          $$(".mwi-item-btn").forEach(x => {
            if (x.parentElement?.querySelector(".mwi-delete-btn")) x.classList.remove("selected");
          });
          const charBtns = $$(".mwi-item-btn");
          charBtns.forEach(btn => {
            const charNameEl = btn.querySelector("div");
            if (!charNameEl) return;
            const charName = charNameEl.innerText;
            const targetChar = all[currentSelectedCharId]?.characterMeta?.name;
            if (charName === targetChar) btn.classList.add("selected");
          });
        }
      }
      $$(".mwi-slot-btn").forEach(x => x.classList.remove("selected"));
      $(`.mwi-slot-btn:nth-child(${selectedSlot})`).classList.add("selected");
      showToast(t("refreshOk"));
    } catch (e) {
      console.error("Refresh error:", e);
      showToast(t("refreshFail"));
    }
    refreshBtn.disabled = false;
    refreshBtn.classList.remove("mwi-refreshing");
  });

  function refreshPanelUI() {
    renderPartyBanner();
    renderSlots();
    renderCharacters();
    renderLoadouts();
  }

  if (IS_MILKY) {
    if (selectLabel) selectLabel.style.display = "none";
    if (slotRow) slotRow.style.display = "none";
  }

  if (IS_SIM) {
    if (refreshBtn) refreshBtn.style.display = "none";
    root.classList.add("mwi-sim-scale");
  }

  const firstOpen = await GM_getValue(KEY_FIRST_OPEN, null);
  const simPanelState = await GM_getValue(KEY_SIM_PANEL_OPEN, "closed");

  if (!firstOpen && IS_SIM) {
    panel.style.display = "flex";
    await GM_setValue(KEY_FIRST_OPEN, true);
  }
  else {
    if (IS_SIM) panel.style.display = simPanelState === "open" ? "flex" : "none";
    else panel.style.display = "none";
  }

  if (panel.style.display === "flex") {
    setTimeout(() => {
      renderCharacters();
      renderLoadouts();
      updateRoleLastSavedDisplay();
      positionPanelNearButton(btn, panel);
    }, 20);
  }

  setTimeout(() => {
    refreshPanelUI();
    positionPanelNearButton(btn, panel);
  }, 200);

  btn.addEventListener("click", async e => {
    if (moved) { moved = false; return; }
    if (panel.style.display === "flex") {
      panel.style.display = "none";
      if (IS_SIM) await GM_setValue(KEY_SIM_PANEL_OPEN, "closed");
    }
    else {
      panel.style.display = "flex";
      if (IS_MILKY) {
        const st = readGameStateFromPage();
        if (st && st.character) selectedCharacterId = String(st.character.id);
        // 每次打开都按游戏当前状态重新读一遍，面板里的配装不会是旧的。
        try { await readAndSaveCurrentPageConfig(); } catch (err) { console.error("Auto refresh error:", err); }
      }
      else {
        const last = await GM_getValue(KEY_LAST_ACTIVE_CHAR, null);
        if (last) {
          const all = await loadAllData();
          if (all[last]) selectedCharacterId = last;
        }
      }
      refreshPanelUI();
      positionPanelNearButton(btn, panel);
      if (IS_SIM) {
        await GM_setValue(KEY_SIM_PANEL_OPEN, "open");
      }
    }
  });

  const settingsBtn = $("#s_mwi_settings_btn");
  let settingsModalOpen = false;

  settingsBtn.addEventListener("click", async () => {
    const modal = $("#mwi-settings-modal");
    if (settingsModalOpen) {
      modal.style.display = "none";
      settingsModalOpen = false;
    } else {
      await syncSettingsToModal();
      modal.classList.toggle("dark", IS_SIM ? window.__mwi_settings_cache.SIM_THEME === "dark" : window.__mwi_settings_cache.GAME_THEME === "dark");
      modal.style.display = "block";
      settingsModalOpen = true;
    }
  });

  const closeBtn = document.createElement("div");
  closeBtn.id = "s_mwi_settings_close";
  closeBtn.innerText = "✕";
  closeBtn.style.position = "absolute";
  closeBtn.style.right = "8px";
  closeBtn.style.top = "8px";
  closeBtn.style.cursor = "pointer";
  closeBtn.style.fontSize = "14px";
  closeBtn.style.zIndex = "2147483651";
  closeBtn.addEventListener("click", () => {
    const modal = $("#mwi-settings-modal");
    modal.style.display = "none";
    settingsModalOpen = false;
  });
  settingsModal.modal.appendChild(closeBtn);

  GM_addValueChangeListener(KEY_SETTINGS, async (name, oldVal, newVal) => {
    try {
      const s = safeJSONParse(newVal, null);
      if (!s) return;
      window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, s);
      applyScalesAndTheme();
      applyLanguage();
      await syncSettingsToModal();
    } catch (e) { console.error("Settings sync error:", e) }
  });

  GM_addValueChangeListener(KEY_SETTINGS + "_ts", async () => {
    try {
      const fresh = await getSettings();
      window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, fresh);
      applyScalesAndTheme();
      applyLanguage();
      await syncSettingsToModal();
    } catch (e) { console.error("Settings ts sync error:", e) }
  });

  window.__mwi_panel = { refresh: refreshPanelUI, setSelectedSlot: (n) => { selectedSlot = n; refreshPanelUI(); } };
}

function buildSettingsModal() {
  const modal = document.createElement("div");
  modal.id = "mwi-settings-modal";
  modal.className = "mwi-ui";
  modal.innerHTML = `
    <h3 class="mwi-title" data-mwi-i18n="settingsTitle"></h3>
    <div id="mwi-settings-list"></div>
  `;
  const list = modal.querySelector("#mwi-settings-list");
  const settingsControls = {
    chkReadOnly: null,
    chkBlockTest: null,
    chkAutoRead: null,
    simScaleInput: null,
    simScaleLabel: null,
    mwiScaleInput: null,
    mwiScaleLabel: null,
    simThemeSelect: null,
    gameThemeSelect: null,
    blockWordsInput: null,
    languageSelect: null
  };

  (async () => {
    const s = await getSettings();
    window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, s);

    function row(labelKey, controlEl) {
      const r = document.createElement("div");
      r.className = "mwi-settings-row";
      const lab = document.createElement("label");
      lab.dataset.mwiI18n = labelKey;
      const wrap = document.createElement("div");
      wrap.className = "mwi-settings-controls";
      wrap.appendChild(controlEl);
      r.appendChild(lab);
      r.appendChild(wrap);
      return r;
    }

    const languageSelect = document.createElement("select");
    languageSelect.className = "mwi-btn-text";
    [["en", "English"], ["zh", "中文"]].forEach(([v, label]) => {
      const o = document.createElement("option");
      o.value = v;
      o.innerText = label;
      languageSelect.appendChild(o);
    });
    languageSelect.value = I18N[s.LANGUAGE] ? s.LANGUAGE : DEFAULT_SETTINGS.LANGUAGE;
    languageSelect.onchange = async () => {
      window.__mwi_settings_cache.LANGUAGE = languageSelect.value;
      applyLanguage();
      await saveSettings(window.__mwi_settings_cache);
    };
    settingsControls.languageSelect = languageSelect;
    list.appendChild(row("setLanguage", languageSelect));

    const chkReadOnly = document.createElement("input");
    chkReadOnly.type = "checkbox";
    chkReadOnly.checked = s.READ_ONLY_IRONCOW;
    chkReadOnly.onchange = async () => {
      window.__mwi_settings_cache.READ_ONLY_IRONCOW = chkReadOnly.checked;
      await saveSettings(window.__mwi_settings_cache);
    };
    settingsControls.chkReadOnly = chkReadOnly;
    list.appendChild(row("setReadOnlyIroncow", chkReadOnly));

    const chkBlockTest = document.createElement("input");
    chkBlockTest.type = "checkbox";
    chkBlockTest.checked = !!s.BLOCK_TEST_SERVERS;
    chkBlockTest.onchange = async () => {
      window.__mwi_settings_cache.BLOCK_TEST_SERVERS = chkBlockTest.checked;
      await saveSettings(window.__mwi_settings_cache);
    };
    settingsControls.chkBlockTest = chkBlockTest;
    list.appendChild(row("setBlockTest", chkBlockTest));

    const chkAutoRead = document.createElement("input");
    chkAutoRead.type = "checkbox";
    chkAutoRead.checked = !!s.ENABLE_AUTO_READ_ON_ENTER;
    chkAutoRead.onchange = async () => {
      window.__mwi_settings_cache.ENABLE_AUTO_READ_ON_ENTER = chkAutoRead.checked;
      await saveSettings(window.__mwi_settings_cache);
    };
    settingsControls.chkAutoRead = chkAutoRead;
    list.appendChild(row("setAutoRead", chkAutoRead));

    const blockWordsWrap = document.createElement("div");
    const blockWordsInput = document.createElement("textarea");
    blockWordsInput.id = "mwi-block-words";
    blockWordsInput.dataset.mwiI18nPlaceholder = "blockWordsPlaceholder";
    blockWordsInput.value = (s.LOADOUT_BLOCK_WORDS || []).join("\n");
    const saveBlockWords = document.createElement("button");
    saveBlockWords.type = "button";
    saveBlockWords.className = "mwi-item-btn mwi-btn-text";
    saveBlockWords.style.cssText = "min-width:70px;height:28px;margin-top:6px";
    saveBlockWords.dataset.mwiI18n = "saveBlockWords";
    saveBlockWords.onclick = async () => {
      const words = blockWordsInput.value.split(/\r?\n|,/).map(word => word.trim()).filter(Boolean);
      window.__mwi_settings_cache.LOADOUT_BLOCK_WORDS = [...new Set(words)];
      blockWordsInput.value = window.__mwi_settings_cache.LOADOUT_BLOCK_WORDS.join("\n");
      await saveSettings(window.__mwi_settings_cache);
      window.__mwi_panel?.refresh?.();
    };
    blockWordsWrap.append(blockWordsInput, saveBlockWords);
    settingsControls.blockWordsInput = blockWordsInput;
    list.appendChild(row("setBlockWords", blockWordsWrap));

    if (IS_SIM) {
      const simScaleInput = document.createElement("input");
      simScaleInput.type = "range";
      simScaleInput.min = "0.5";
      simScaleInput.max = "2";
      simScaleInput.step = "0.1";
      simScaleInput.value = s.SIM_SCALE || 1.0;
      const simScaleLabel = document.createElement("div");
      simScaleLabel.innerText = simScaleInput.value + "×";
      simScaleLabel.className = "mwi-btn-text";

      simScaleInput.oninput = async () => {
        const newScale = Number(simScaleInput.value);
        simScaleLabel.innerText = newScale + "×";

        window.__mwi_settings_cache.SIM_SCALE = newScale;
        document.querySelector("#mwi-panel")?.style.setProperty("transform", `scale(${newScale})`);
        document.querySelector("#mwi-floating-btn")?.style.setProperty("transform", `scale(${newScale})`);
        const modal = $("#mwi-settings-modal");
        modal?.style.setProperty("transform", `scale(${newScale})`);

        currentScale = newScale;
        const btn = document.querySelector("#mwi-floating-btn");
        const panel = document.querySelector("#mwi-panel");
        if (btn && panel) positionPanelNearButton(btn, panel);

        await saveSettings(window.__mwi_settings_cache);
        showToast(t("scaleSaved", { scale: newScale }));
      };

      settingsControls.simScaleInput = simScaleInput;
      settingsControls.simScaleLabel = simScaleLabel;
      const simWrap = document.createElement("div");
      simWrap.appendChild(simScaleInput);
      simWrap.appendChild(simScaleLabel);
      list.appendChild(row("setSimScale", simWrap));
    } else {
      const mwiScaleInput = document.createElement("input");
      mwiScaleInput.type = "range";
      mwiScaleInput.min = "0.5";
      mwiScaleInput.max = "2";
      mwiScaleInput.step = "0.1";
      mwiScaleInput.value = s.MWI_SCALE || 1.0;
      const mwiScaleLabel = document.createElement("div");
      mwiScaleLabel.innerText = mwiScaleInput.value + "×";
      mwiScaleLabel.className = "mwi-btn-text";

      mwiScaleInput.oninput = async () => {
        const newScale = Number(mwiScaleInput.value);
        mwiScaleLabel.innerText = newScale + "×";

        window.__mwi_settings_cache.MWI_SCALE = newScale;
        document.querySelector("#mwi-panel")?.style.setProperty("transform", `scale(${newScale})`);
        document.querySelector("#mwi-floating-btn")?.style.setProperty("transform", `scale(${newScale})`);
        const modal = $("#mwi-settings-modal");
        modal?.style.setProperty("transform", `scale(${newScale})`);

        currentScale = newScale;
        const btn = document.querySelector("#mwi-floating-btn");
        const panel = document.querySelector("#mwi-panel");
        if (btn && panel) positionPanelNearButton(btn, panel);

        await saveSettings(window.__mwi_settings_cache);
        showToast(t("scaleSaved", { scale: newScale }));
      };

      settingsControls.mwiScaleInput = mwiScaleInput;
      settingsControls.mwiScaleLabel = mwiScaleLabel;
      const mwiWrap = document.createElement("div");
      mwiWrap.appendChild(mwiScaleInput);
      mwiWrap.appendChild(mwiScaleLabel);
      list.appendChild(row("setMwiScale", mwiWrap));
    }

    if (IS_SIM) {
      const simThemeSelect = document.createElement("select");
      simThemeSelect.className = "mwi-btn-text";
      [["follow", "themeFollow"], ["dark", "themeDark"], ["light", "themeLight"]].forEach(([v, key]) => {
        const o = document.createElement("option");
        o.value = v;
        o.dataset.mwiI18n = key;
        simThemeSelect.appendChild(o);
      });
      simThemeSelect.value = s.SIM_THEME || "follow";
      simThemeSelect.onchange = async () => {
        window.__mwi_settings_cache.SIM_THEME = simThemeSelect.value;
        if (simThemeSelect.value === "dark") document.documentElement.classList.add("mwi-theme-dark"), document.documentElement.classList.remove("mwi-theme-light");
        else if (simThemeSelect.value === "light") document.documentElement.classList.add("mwi-theme-light"), document.documentElement.classList.remove("mwi-theme-dark");
        else {
          const chk = $("#darkModeToggle");
          if (chk) document.documentElement.classList.remove("mwi-theme-dark", "mwi-theme-light"), document.documentElement.classList.add(chk.checked ? "mwi-theme-dark" : "mwi-theme-light");
        }
        await saveSettings(window.__mwi_settings_cache);
      };
      settingsControls.simThemeSelect = simThemeSelect;
      list.appendChild(row("setSimTheme", simThemeSelect));
    } else {
      const gameThemeSelect = document.createElement("select");
      gameThemeSelect.className = "mwi-btn-text";
      [["dark", "themeDark"], ["light", "themeLight"]].forEach(([v, key]) => {
        const o = document.createElement("option");
        o.value = v;
        o.dataset.mwiI18n = key;
        gameThemeSelect.appendChild(o);
      });
      gameThemeSelect.value = s.GAME_THEME || "dark";
      gameThemeSelect.onchange = async () => {
        window.__mwi_settings_cache.GAME_THEME = gameThemeSelect.value;
        if (gameThemeSelect.value === "dark") document.documentElement.classList.add("mwi-theme-dark"), document.documentElement.classList.remove("mwi-theme-light");
        else document.documentElement.classList.add("mwi-theme-light"), document.documentElement.classList.remove("mwi-theme-dark");
        await saveSettings(window.__mwi_settings_cache);
      };
      settingsControls.gameThemeSelect = gameThemeSelect;
      list.appendChild(row("setGameTheme", gameThemeSelect));
    }
    applyStaticTexts(modal);
  })();

  window.syncSettingsToModal = async function () {
    try {
      const freshSettings = await getSettings();
      window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, freshSettings);

      if (settingsControls.chkReadOnly) settingsControls.chkReadOnly.checked = freshSettings.READ_ONLY_IRONCOW;
      if (settingsControls.chkBlockTest) settingsControls.chkBlockTest.checked = !!freshSettings.BLOCK_TEST_SERVERS;
      if (settingsControls.chkAutoRead) settingsControls.chkAutoRead.checked = !!freshSettings.ENABLE_AUTO_READ_ON_ENTER;

      if (IS_SIM && settingsControls.simScaleInput) {
        const savedScale = freshSettings.SIM_SCALE || 1.0;
        settingsControls.simScaleInput.value = savedScale;
        if (settingsControls.simScaleLabel) settingsControls.simScaleLabel.innerText = savedScale + "×";
        currentScale = savedScale;
      }

      if (IS_MILKY && settingsControls.mwiScaleInput) {
        const savedScale = freshSettings.MWI_SCALE || 1.0;
        settingsControls.mwiScaleInput.value = savedScale;
        if (settingsControls.mwiScaleLabel) settingsControls.mwiScaleLabel.innerText = savedScale + "×";
        currentScale = savedScale;
      }

      if (IS_SIM && settingsControls.simThemeSelect) settingsControls.simThemeSelect.value = freshSettings.SIM_THEME || "follow";
      if (IS_MILKY && settingsControls.gameThemeSelect) settingsControls.gameThemeSelect.value = freshSettings.GAME_THEME || "dark";
      if (settingsControls.languageSelect) settingsControls.languageSelect.value = I18N[freshSettings.LANGUAGE] ? freshSettings.LANGUAGE : DEFAULT_SETTINGS.LANGUAGE;
      if (settingsControls.blockWordsInput) settingsControls.blockWordsInput.value = (freshSettings.LOADOUT_BLOCK_WORDS || []).join("\n");

      const btn = document.querySelector("#mwi-floating-btn");
      const panel = document.querySelector("#mwi-panel");
      if (btn && panel) positionPanelNearButton(btn, panel);
    } catch (e) { console.error("Sync settings to modal error:", e) }
  };

  return { modal };
}

async function main() {
  try {
    // 先镜像再建面板：模拟器上的页面（比如 optimization.html）一加载就会读这个键，
    // 等面板首次渲染（约 800ms 后）再写就太晚了。
    await mirrorStoreToPage();
    if (IS_SIM && !IS_SIM_MAIN_PAGE) return;
    await loadPartyCaches();
    renderPartyBanner();
    const s = await getSettings();
    window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, s);
    await createFloatingUI();
    renderPlanetPresets();
    if (IS_MILKY) startPartyWatcher();

    currentScale = IS_SIM ? s.SIM_SCALE : s.MWI_SCALE;

    if (IS_MILKY && window.__mwi_settings_cache.ENABLE_AUTO_READ_ON_ENTER) {
      const flag = await GM_getValue("mwi_auto_read_once", null);
      if (!flag) {
        await GM_setValue("mwi_auto_read_once", true);
        const st = await waitForGameReady(9000, 300);
        if (st) {
          await readAndSaveCurrentPageConfig();
          window.__mwi_panel?.refresh?.();
        }
      }
    }

    if (IS_SIM) {
      const panel = document.querySelector("#mwi-panel");
      if (panel) panel.style.transform = `scale(${currentScale})`;
      const modal = $("#mwi-settings-modal");
      if (modal) modal.style.transform = `scale(${currentScale})`;
      if (window.__mwi_settings_cache.SIM_THEME === "follow") {
        const chk = $("#darkModeToggle");
        if (chk) {
          document.documentElement.classList.remove("mwi-theme-dark", "mwi-theme-light");
          document.documentElement.classList.add(chk.checked ? "mwi-theme-dark" : "mwi-theme-light");
        }
      } else if (window.__mwi_settings_cache.SIM_THEME === "dark") {
        document.documentElement.classList.remove("mwi-theme-light");
        document.documentElement.classList.add("mwi-theme-dark");
      } else {
        document.documentElement.classList.remove("mwi-theme-dark");
        document.documentElement.classList.add("mwi-theme-light");
      }
    } else {
      const panel = document.querySelector("#mwi-panel");
      if (panel) panel.style.transform = `scale(${currentScale})`;
      const modal = $("#mwi-settings-modal");
      if (modal) modal.style.transform = `scale(${currentScale})`;
      if (window.__mwi_settings_cache.GAME_THEME === "dark") {
        document.documentElement.classList.remove("mwi-theme-light");
        document.documentElement.classList.add("mwi-theme-dark");
      } else {
        document.documentElement.classList.remove("mwi-theme-dark");
        document.documentElement.classList.add("mwi-theme-light");
      }
    }

    GM_addValueChangeListener(KEY_SETTINGS + "_ts", async () => {
      try {
        const fresh = await getSettings();
        window.__mwi_settings_cache = Object.assign({}, DEFAULT_SETTINGS, fresh);
        currentScale = IS_SIM ? fresh.SIM_SCALE : fresh.MWI_SCALE;

        const modal = $("#mwi-settings-modal");
        if (modal) {
          modal.classList.toggle("dark", IS_SIM ? window.__mwi_settings_cache.SIM_THEME === "dark" : window.__mwi_settings_cache.GAME_THEME === "dark");
          modal.style.transform = `scale(${currentScale})`;
        }

        const panel = $("#mwi-panel"), btn = $("#mwi-floating-btn");
        if (panel && btn) {
          if (IS_MILKY) {
            panel.style.transform = `scale(${currentScale})`;
            btn.style.transform = `scale(${currentScale})`;
            if (window.__mwi_settings_cache.GAME_THEME === "dark") {
              document.documentElement.classList.remove("mwi-theme-light");
              document.documentElement.classList.add("mwi-theme-dark");
            } else {
              document.documentElement.classList.remove("mwi-theme-dark");
              document.documentElement.classList.add("mwi-theme-light");
            }
          } else {
            panel.style.transform = `scale(${currentScale})`;
            btn.style.transform = `scale(${currentScale})`;
            if (window.__mwi_settings_cache.SIM_THEME === "dark") {
              document.documentElement.classList.remove("mwi-theme-light");
              document.documentElement.classList.add("mwi-theme-dark");
            } else if (window.__mwi_settings_cache.SIM_THEME === "light") {
              document.documentElement.classList.remove("mwi-theme-dark");
              document.documentElement.classList.add("mwi-theme-light");
            } else {
              const chk = $("#darkModeToggle");
              if (chk) {
                document.documentElement.classList.remove("mwi-theme-dark", "mwi-theme-light");
                document.documentElement.classList.add(chk.checked ? "mwi-theme-dark" : "mwi-theme-light");
              }
            }
          }
        }

        const btnEl = document.querySelector("#mwi-floating-btn");
        const panelEl = document.querySelector("#mwi-panel");
        if (btnEl && panelEl) positionPanelNearButton(btnEl, panelEl);
      } catch (e) { console.error("Settings ts sync main error:", e) }
    });

    try {
      if (IS_MILKY) {
        const st = await waitForGameReady(9000, 300);
        if (st) {
          await readAndSaveCurrentPageConfig();
          window.__mwi_panel?.refresh?.();
        }
      } else {
        const st = readGameStateFromPage();
        if (st && st.character) {
          await readAndSaveCurrentPageConfig();
          window.__mwi_panel?.refresh?.();
        }
      }
    } catch (e) { console.error("Initial load error:", e) }

    setTimeout(() => {
      window.__mwi_panel?.refresh?.();
      const btn = document.querySelector("#mwi-floating-btn");
      const panel = document.querySelector("#mwi-panel");
      if (btn && panel) positionPanelNearButton(btn, panel);
    }, 800);
  } catch (e) { console.error("Main init error:", e) }
}

main();