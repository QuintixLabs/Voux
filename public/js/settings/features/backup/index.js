/*
  public/js/settings/features/backup/index.js

  Connects manual and automatic backups.
*/

import { createManualBackup } from './manual.js';
import { createAutoBackup } from './auto.js';

function createBackupManager(deps) {
  // one backup at a time, from either part
  const lock = { busy: false };
  const manual = createManualBackup({ ...deps, lock });
  const auto = createAutoBackup({ ...deps, lock });

  function setupBackupControls(canManageAutoBackups = false) {
    manual.bind();
    auto.setup(canManageAutoBackups);
  }

  return {
    setupBackupControls,
    applyAutoBackupForm: auto.applyAutoBackupForm,
    applyAutoBackupPath: auto.applyAutoBackupPath
  };
}

export { createBackupManager };
