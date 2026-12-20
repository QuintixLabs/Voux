/*
  src/services/system/plugin.js

  Loads the file in VOUX_PLUGIN, which can add to Voux.
*/

const path = require('path');

function loadPlugin(file = process.env.VOUX_PLUGIN) {
  const plugin = file ? require(path.resolve(file)) : {};
  return {
    // adds routes, they run before the ones from Voux
    register: plugin.register || (() => {}),
    // returns the HTML of a page, read() gives the original
    getPage: plugin.getPage || ((_filename, read) => read()),
    // more API addresses a page asks for first
    getPageData: plugin.getPageData || (() => []),
    // null, or { status, error, message } to refuse new counters
    checkNewCounters: plugin.checkNewCounters || (() => null)
  };
}

module.exports = loadPlugin;
