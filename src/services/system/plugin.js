/*
  src/services/system/plugin.js

  Loads the optional file in VOUX_PLUGIN, which can add to Voux without
  changing it. Without one, every hook here does nothing.
*/

const path = require('path');

function loadPlugin(file = process.env.VOUX_PLUGIN) {
  const plugin = file ? require(path.resolve(file)) : {};
  return {
    // adds routes, they run before the ones from Voux
    register: plugin.register || (() => {}),
    // returns the HTML of a page, read() gives the original
    getPage: plugin.getPage || ((_filename, read) => read()),
    // null, or { status, error, message } to refuse new counters
    checkNewCounters: plugin.checkNewCounters || (() => null)
  };
}

module.exports = loadPlugin;
