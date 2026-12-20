/*
  public/js/settings/features/apiKeys/index.js

  Connects the API keys list and the new key modal.
*/

import { createApiKeysList } from './list.js';
import { createApiKeyCreator } from './create.js';

function createApiKeysManager(deps) {
  const list = createApiKeysList(deps);
  const creator = createApiKeyCreator({
    ...deps,
    loadApiKeys: list.loadApiKeys
  });

  function setup() {
    if (!deps.apiKeysCard) return undefined;
    // a member's key never works on counters of others
    if (!deps.getActiveUser()?.isAdmin) {
      document
        .querySelectorAll(
          '#apiKeyScope [value="global"], #apiKeyFilter [value="global"]'
        )
        .forEach((option) => {
          option.textContent = 'All your counters';
        });
    }
    list.bind();
    creator.bind();
    return list.loadApiKeys();
  }

  return {
    setup,
    loadApiKeys: list.loadApiKeys,
    renderApiKeys: list.renderApiKeys
  };
}

export { createApiKeysManager };
