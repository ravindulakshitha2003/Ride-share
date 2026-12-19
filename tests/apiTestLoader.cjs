const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const babel = require('@babel/core');

// Run the real mobile API modules in Node with only native session storage mocked.
function loadApi({ token = null, hostname = '127.0.0.1' } = {}) {
  const root = path.resolve(__dirname, '..');
  const cache = new Map();
  let currentToken = token;

  function load(name) {
    const file = path.resolve(root, name);
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const code = babel.transformSync(fs.readFileSync(file, 'utf8'), {
      babelrc: false, configFile: false, plugins: ['@babel/plugin-transform-modules-commonjs'],
    }).code;
    const nativeRequire = createRequire(file);

    function resolve(id) {
      if (id === 'expo-secure-store') return { getItemAsync: async () => currentToken };
      if (id === 'expo-constants') return { expoConfig: { hostUri: hostname + ':8081' } };
      if (id === 'react-native') return { Platform: { OS: 'android' } };
      if (id.startsWith('.')) {
        const target = path.resolve(path.dirname(file), id + (path.extname(id) ? '' : '.js'));
        return load(target);
      }
      return nativeRequire(id);
    }
    new Function('require', 'module', 'exports', code)(resolve, module, module.exports);
    return module.exports;
  }

  return { load, setToken: (value) => { currentToken = value; } };
}

module.exports = { loadApi };
