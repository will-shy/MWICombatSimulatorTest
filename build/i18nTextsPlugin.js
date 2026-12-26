const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');

const LANGUAGES = ['en', 'zh'];
const INIT_SCRIPT = 'js/i18nInit.js';

function flatten(texts, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(texts)) {
    if (value && typeof value === 'object') flatten(value, prefix + key + '.', out);
    else out.set(prefix + key, value);
  }
  return out;
}

// Every string in the sources that starts with a game text group counts as a key, or as the start of one:
// "combatStats.parry" keeps that text, "itemNames." + hrid keeps all item names. A group's bare name counts
// too when it ends in "Names", for gameName("itemNames", hrid).
function usedPrefixes(sources, groups) {
  const used = new Set();
  for (const source of sources) {
    for (const [, group, rest] of source.matchAll(/["'`](\w+)(\.[^"'`\\$\n]*|(?=["'`]))/g)) {
      if (groups.has(group) && (rest || group.endsWith('Names'))) used.add(group + (rest || '.'));
    }
  }
  return [...used];
}

function pick(texts, prefixes, prefix = '') {
  const out = {};
  for (const [key, value] of Object.entries(texts)) {
    const full = prefix + key;
    if (value && typeof value === 'object') {
      const inner = pick(value, prefixes, full + '.');
      if (Object.keys(inner).length) out[key] = inner;
    } else if (prefixes.some((p) => full.startsWith(p))) {
      out[key] = value;
    }
  }
  return out;
}

// Cuts js/i18n.js (all of the game's texts, both languages) into locales/<lng>/game.json with only the texts
// the pages use, and puts a hash of all texts into js/i18nInit.js for their URLs.
class I18nTextsPlugin {
  constructor({ root, pages }) {
    this.root = root;
    this.pages = pages;
  }

  apply(compiler) {
    const { Compilation, sources, WebpackError } = compiler.webpack;
    compiler.hooks.thisCompilation.tap('I18nTextsPlugin', (compilation) => {
      compilation.hooks.processAssets.tap({ name: 'I18nTextsPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_SUMMARIZE }, () => {
        const textsFile = path.join(this.root, 'js/i18n.js');
        const src = path.join(this.root, 'src');
        const files = [
          ...this.pages.map((page) => path.join(this.root, page)),
          ...fs.readdirSync(src, { recursive: true }).filter((file) => file.endsWith('.js')).map((file) => path.join(src, file)),
        ];
        compilation.fileDependencies.addAll([textsFile, ...files]);

        delete require.cache[textsFile];
        const all = require(textsFile);
        const groups = new Set(LANGUAGES.flatMap((lng) => Object.keys(all[lng].translation)));
        const prefixes = usedPrefixes(files.map((file) => fs.readFileSync(file, 'utf8')), groups);
        const texts = LANGUAGES.map((lng) => pick(all[lng].translation, prefixes));

        // Chinese has no English fallback, so a text missing there would show as its key.
        const [en, zh] = texts.map((language) => flatten(language));
        const oneSided = [...en.keys()].filter((key) => !zh.has(key)).concat([...zh.keys()].filter((key) => !en.has(key)));
        if (oneSided.length) {
          compilation.errors.push(new WebpackError(`js/i18n.js: texts in only one language: ${oneSided.join(', ')}`));
        }

        const hash = createHash('md5');
        LANGUAGES.forEach((lng, i) => {
          const json = JSON.stringify(texts[i]);
          compilation.emitAsset(`locales/${lng}/game.json`, new sources.RawSource(json));
          hash.update(json).update(compilation.getAsset(`locales/${lng}/common.json`).source.buffer());
        });
        const version = hash.digest('hex').slice(0, 10);
        compilation.updateAsset(INIT_SCRIPT, (init) => new sources.RawSource(init.source().toString().replace('__TEXTS_VERSION__', version)));
      });
    });
  }
}

module.exports = I18nTextsPlugin;
