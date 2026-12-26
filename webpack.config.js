const path = require('path');
const { createHash } = require('crypto');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const I18nTextsPlugin = require('./build/i18nTextsPlugin');

// Adds ?v=<content hash> to the local scripts of every page. The host caches each file separately for a
// while, so without it a freshly deployed page can run the previous deploy's script.
class VersionScriptsPlugin {
  apply(compiler) {
    const { Compilation, sources } = compiler.webpack;
    compiler.hooks.thisCompilation.tap('VersionScriptsPlugin', (compilation) => {
      compilation.hooks.processAssets.tap({ name: 'VersionScriptsPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_REPORT }, () => {
        for (const { name, source } of compilation.getAssets().filter((asset) => asset.name.endsWith('.html'))) {
          const html = source.source().toString().replace(/(<script src=")([^":?]+\.js)(")/g, (tag, before, file, after) => {
            const script = compilation.getAsset(file);
            if (!script) return tag;
            const version = createHash('md5').update(script.source.buffer()).digest('hex').slice(0, 10);
            return `${before}${file}?v=${version}${after}`;
          });
          compilation.updateAsset(name, new sources.RawSource(html));
        }
      });
    });
  }
}

module.exports = {
  entry: {
    bundle: './src/main.js',
    optimization: './src/optimization.js',
    triggerOptimization: './src/triggerOptimization.js',
  },
  output: {
    path: path.resolve(__dirname, 'dist'),
    filename: '[name].js',
    // Workers and other chunks: the name changes with the content (see VersionScriptsPlugin).
    chunkFilename: '[name].[contenthash:10].js',
    clean: true,
  },
  mode: 'development',
  devtool: 'source-map',
  devServer: {
    static: {
      directory: path.join(__dirname, 'dist'),
    },
    compress: true,
    port: 9000,
    open: true,
    // The guild site's API sends no CORS headers, so the browser can't read it from this origin.
    // The dev server fetches it on the page's behalf: /site-api/... -> https://arsenal-trials-mwi.fly.dev/api/...
    proxy: [{
      context: ['/site-api'],
      target: 'https://arsenal-trials-mwi.fly.dev',
      changeOrigin: true,
      pathRewrite: { '^/site-api': '/api' },
    }],
  },
  plugins: [
    new VersionScriptsPlugin(),
    new I18nTextsPlugin({ root: __dirname, pages: ['index.html', 'optimization.html', 'trigger-optimization.html'] }),
    new CopyWebpackPlugin({
      patterns: [
        { from: path.resolve(__dirname, 'patchNote.json'), to: 'patchNote.json' },
        { from: path.resolve(__dirname, 'index.html'), to: 'index.html' }, // Correctly copy to dist/index.html
        // Not js/i18n.js: I18nTextsPlugin cuts the texts the pages use out of it.
        { from: path.resolve(__dirname, 'js/i18nInit.js'), to: 'js/i18nInit.js' },
        { from: path.resolve(__dirname, 'locales'), to: 'locales' },
        { from: path.resolve(__dirname, 'optimization.html'), to: 'optimization.html' },
        { from: path.resolve(__dirname, 'trigger-optimization.html'), to: 'trigger-optimization.html' },
        // Item icon sprite (symbol id = item hrid without "/items/"), used with <use href="items_sprite.svg#id">.
        { from: path.resolve(__dirname, 'assets/items_sprite.svg'), to: 'items_sprite.svg' },
        // Ability icon sprite (symbol id = ability hrid without "/abilities/"), used the same way.
        { from: path.resolve(__dirname, 'assets/abilities_sprite.svg'), to: 'abilities_sprite.svg' },
      ],
    }),
  ],
};
