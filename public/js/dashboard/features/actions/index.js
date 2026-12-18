/*
  public/js/dashboard/features/actions/index.js

  Connects creating and deleting counters.
*/

import { createCounterCreator } from './create.js';
import { createCounterDeleter } from './delete.js';

function createDashboardActions(deps) {
  return { ...createCounterCreator(deps), ...createCounterDeleter(deps) };
}

export { createDashboardActions };
