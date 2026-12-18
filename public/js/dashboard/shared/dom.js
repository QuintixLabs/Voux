/*
  public/js/dashboard/shared/dom.js

  DOM references used by the dashboard module.
*/

/* -------------------------------------------------------------------------- */
/* Auth + shell refs                                                          */
/* -------------------------------------------------------------------------- */
export const dashboardCard = document.querySelector('#dashboardCard');

/* -------------------------------------------------------------------------- */
/* Selection refs                                                             */
/* -------------------------------------------------------------------------- */
export const selectionToolbar = document.querySelector('#selectionToolbar');
export const selectionCountEl = document.querySelector('#selectionCount');
export const selectAllBtn = document.querySelector('#selectAll');
export const downloadSelectedBtn = document.querySelector('#downloadSelected');
export const addTagsSelectedBtn = document.querySelector('#addTagsSelected');
export const deleteSelectedBtn = document.querySelector('#deleteSelected');
export const clearSelectionBtn = document.querySelector('#clearSelection');

/* -------------------------------------------------------------------------- */
/* Counter list + paging refs                                                 */
/* -------------------------------------------------------------------------- */
export const adminControls = document.querySelector('#adminControls');
export const counterListEl = document.querySelector('#counterList');
export const moreWrap = document.querySelector('#moreWrap');
export const moreButton = document.querySelector('#moreButton');
export const moreMenu = document.querySelector('#moreMenu');
export const deleteAllBtn = document.querySelector('#deleteAll');
export const deleteFilteredBtn = document.querySelector('#deleteFiltered');
export const paginationEl = document.querySelector('#adminPagination');
export const prevPageBtn = document.querySelector('#prevPage');
export const nextPageBtn = document.querySelector('#nextPage');
export const pageInput = document.querySelector('#pageInput');
export const pageTotal = document.querySelector('#pageTotal');
export const counterTotalValue = document.querySelector('#counterTotalValue');
export const counterTotalBottom = document.querySelector(
  '#counterTotalBottom'
);
export const counterSearchInput = document.querySelector('#counterSearchInput');
export const counterSearchClear = document.querySelector('#counterSearchClear');

/* -------------------------------------------------------------------------- */
/* Create counter refs                                                        */
/* -------------------------------------------------------------------------- */
export const createForm = document.querySelector('#create-admin-form');
export const createLabelInput = document.querySelector('#adminLabel');
export const createNoteInput = document.querySelector('#adminNote');
export const createStartInput = document.querySelector('#adminStartValue');
export const createCard = document.querySelector('#createCard');
export const createModal = document.querySelector('#createModal');
export const createSubmitBtn = document.querySelector('#createSubmit');
export const adminCooldownSelect = document.querySelector(
  '#adminCooldownSelect'
);
/* -------------------------------------------------------------------------- */
/* Filter refs                                                                */
/* -------------------------------------------------------------------------- */
export const modeFilterSelect = document.querySelector('#modeFilter');
export const sortFilterSelect = document.querySelector('#sortFilter');
export const activityRangeControls = document.querySelector(
  '#activityRangeControls'
);

/* -------------------------------------------------------------------------- */
/* Tag refs                                                                   */
/* -------------------------------------------------------------------------- */
export const tagFilterControls = document.querySelector('#tagFilterControls');
export const tagFilterButton = document.querySelector('#tagFilterButton');
export const tagFilterMenu = document.querySelector('#tagFilterMenu');
export const tagFilterList = document.querySelector('#tagFilterList');
export const clearTagFilterBtn = document.querySelector('#clearTagFilter');
export const tagFilterCreateBtn = document.querySelector('#tagFilterCreate');
export const createTagPicker = document.querySelector('#createTagPicker');
export const createTagManageBtn = document.querySelector('#createTagManage');
export const tagFilterCountHint = document.querySelector('.tag-count-hint');

/* -------------------------------------------------------------------------- */
/* Edit counter refs                                                          */
/* -------------------------------------------------------------------------- */
export const editModal = document.querySelector('#editModal');
export const editForm = document.querySelector('#editForm');
export const editLabelInput = document.querySelector('#editLabel');
export const editValueInput = document.querySelector('#editValue');
export const editNoteInput = document.querySelector('#editNote');
export const editTagPicker = document.querySelector('#editTagPicker');
export const editTagCreateBtn = document.querySelector('#editTagCreate');
export const editTagDisabledHint = document.querySelector('#editTagDisabled');
export const editSaveBtn = document.querySelector('#editSave');

/* -------------------------------------------------------------------------- */
/* Misc refs                                                                  */
/* -------------------------------------------------------------------------- */
export const ownerFilterWrap = document.querySelector('#ownerFilterWrap');
export const ownerFilterToggle = document.querySelector('#ownerFilterToggle');
export const themeHelper = window.VouxTheme;
