/*
  public/js/dashboard/features/tags/dialogs/index.js

  Connects the tag dialogs.
*/

import { createTagDialog } from './tagDialog.js';
import { createBulkTagDialog } from './bulkDialog.js';

function createTagDialogHelpers(deps) {
  return { ...createTagDialog(deps), ...createBulkTagDialog(deps) };
}

export { createTagDialogHelpers };
