// Sets up i18next for every page and builds the language switcher. The texts are two files per language:
// common.json (this site's own) and game.json (the game's, cut out of js/i18n.js by
// build/i18nTextsPlugin.js). Only the language in use is downloaded, the other one on switching to it.
(function () {
    const VERSION = "__TEXTS_VERSION__"; // Filled in by the build, so a deploy never meets old cached texts.
    const FILES = { translation: "game", common: "common" };
    const textsUrl = (lng, ns) => `locales/${lng}/${FILES[ns]}.json?v=${VERSION}`;

    i18next
        .use(i18nextHttpBackend)
        .use(i18nextBrowserLanguageDetector)
        .init({
            supportedLngs: ['zh', 'en'],
            // English for browsers in any other language. Chinese gets no fallback, since that would download
            // both languages; the build checks that no text exists in only one of them.
            fallbackLng: (code) => (code && code.startsWith('zh') ? [] : ['en']),
            debug: true,
            ns: Object.keys(FILES),
            defaultNS: 'translation',
            backend: {
                loadPath: ([lng], [ns]) => textsUrl(lng, ns)
            },
            interpolation: {
                escapeValue: false
            },
            detection: {
                order: ['querystring', 'localStorage', 'navigator'],
                lookupQuerystring: 'lng',
                lookupLocalStorage: 'i18nextLng',
                caches: ['localStorage']
            }
        }, function () {
            updateContent();
            if (document.readyState !== 'loading') {
                addLanguageSwitcher();
                return;
            }
            // The page's own script adds elements before DOMContentLoaded.
            document.addEventListener('DOMContentLoaded', function () {
                updateContent();
                addLanguageSwitcher();
            });
        });

    // A key without a text (a file that failed to load) leaves the element as it is.
    function updateContent() {
        if (i18next.exists('common:title')) {
            document.title = i18next.t('common:title');
        }
        document.querySelectorAll('[data-i18n]').forEach(function (element) {
            const key = element.getAttribute('data-i18n');
            if (key && i18next.exists(key)) {
                element.textContent = i18next.t(key);
            }
        });
        document.querySelectorAll('[data-i18n-placeholder]').forEach(function (element) {
            const key = element.getAttribute('data-i18n-placeholder');
            if (key && i18next.exists(key)) {
                element.placeholder = i18next.t(key);
            }
        });
    }

    // i18next never asks again for a file that failed once, so the switch downloads the texts itself.
    async function loadTexts(lng) {
        const missing = Object.keys(FILES).filter((ns) => !i18next.hasResourceBundle(lng, ns));
        const texts = await Promise.all(missing.map(async (ns) => {
            const response = await fetch(textsUrl(lng, ns), { signal: AbortSignal.timeout(30000) });
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}`);
            }
            return response.json();
        }));
        missing.forEach((ns, i) => i18next.addResourceBundle(lng, ns, texts[i]));
    }

    function addLanguageSwitcher() {
        const switcherContainer = document.createElement('div');
        switcherContainer.className = 'language-switcher';
        switcherContainer.style.cssText = 'position: fixed; top: 10px; right: 10px; z-index: 1000; text-align: right;';

        const buttons = { en: document.createElement('button'), zh: document.createElement('button') };
        buttons.en.textContent = 'EN';
        buttons.en.title = 'English';
        buttons.zh.textContent = '中文';

        const showCurrent = () => {
            for (const [lng, button] of Object.entries(buttons)) {
                const current = i18next.language === lng;
                button.className = 'btn btn-sm ' + (current ? 'btn-primary' : 'btn-outline-primary');
                button.setAttribute('aria-pressed', String(current));
            }
        };
        showCurrent();
        i18next.on('languageChanged', showCurrent);

        const failed = document.createElement('div');
        failed.className = 'alert alert-danger py-1 px-2 mt-1 mb-0 small';
        failed.setAttribute('role', 'alert');
        failed.hidden = true;

        const switchTo = async (lng) => {
            const spinner = document.createElement('span');
            spinner.className = 'spinner-border spinner-border-sm me-1';
            buttons[lng].prepend(spinner);
            Object.values(buttons).forEach((button) => { button.disabled = true; });
            failed.hidden = true;
            try {
                await loadTexts(lng);
                await i18next.changeLanguage(lng);
                updateContent();
            } catch (err) {
                console.error('Switching the language failed:', err);
                failed.textContent = i18next.t('common:languageSwitchFailed', { defaultValue: 'Could not load the language. Please try again.' });
                failed.hidden = false;
                setTimeout(() => { failed.hidden = true; }, 5000);
            } finally {
                spinner.remove();
                Object.values(buttons).forEach((button) => { button.disabled = false; });
            }
        };
        for (const [lng, button] of Object.entries(buttons)) {
            button.type = 'button';
            button.addEventListener('click', () => switchTo(lng));
        }

        // Install link for the loadout import userscript (same URL as its @downloadURL).
        const pluginLink = document.createElement('a');
        pluginLink.id = 'pluginDownload';
        pluginLink.className = 'btn btn-sm btn-outline-primary';
        pluginLink.href = 'https://raw.githubusercontent.com/will-shy/MWICombatSimulatorTest/prod/plugin/import.user.js';
        pluginLink.target = '_blank';
        pluginLink.rel = 'noopener';
        pluginLink.setAttribute('data-i18n', 'common:pluginDownload');
        pluginLink.textContent = i18next.t('common:pluginDownload', { defaultValue: 'Download plugin' });

        // A page's own settings (index.html) share the corner.
        const pageTools = document.getElementById('pageTools');
        if (pageTools) {
            pageTools.hidden = false;
            switcherContainer.append(pageTools, ' ');
        }
        // One joined control, since it is one setting with two states.
        const languageSwitch = document.createElement('span');
        languageSwitch.className = 'btn-group';
        languageSwitch.setAttribute('role', 'group');
        languageSwitch.setAttribute('aria-label', 'Language / 语言');
        languageSwitch.append(buttons.en, buttons.zh);

        switcherContainer.append(languageSwitch, ' ', pluginLink, failed);
        document.body.appendChild(switcherContainer);
    }
})();
