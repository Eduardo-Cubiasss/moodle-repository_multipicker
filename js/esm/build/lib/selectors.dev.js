var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Shared DOM contracts.
 * @module repository_multipicker/lib/selectors
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
const Selectors = {
  root: "[data-multipicker-root]",
  results: "[data-multipicker-results]",
  error: "[data-multipicker-error]",
  title: "[data-multipicker-title]",
  announce: "[data-multipicker-announce]",
  failure: "[data-multipicker-failure]",
  failureMessage: "[data-multipicker-failure-message]",
  retry: "[data-multipicker-retry]",
  card: "[data-multipicker-card]",
  check: "[data-multipicker-check]",
  open: "[data-multipicker-open]",
  selectall: "[data-multipicker-selectall]",
  clear: "[data-multipicker-clear]",
  review: "[data-multipicker-review]",
  "import": "[data-multipicker-import]",
  count: "[data-multipicker-count]",
  reviewBack: "[data-multipicker-reviewback]",
  location: "[data-multipicker-location]",
  locationBar: "[data-multipicker-locationbar]",
  previous: "[data-multipicker-previous]",
  next: "[data-multipicker-next]",
  range: "[data-multipicker-range]",
  more: "[data-multipicker-more]",
  selectionActions: "[data-multipicker-selection-actions]",
  selectionStatus: "[data-multipicker-selectionstatus]",
  selectionBar: '[data-multipicker-selection-actions] [data-region="selection"]',
  pagination: "[data-multipicker-pagination]",
  filters: "[data-multipicker-filters]",
  query: "[data-multipicker-query]",
  clearSearch: "[data-multipicker-clearsearch]",
  copyMode: "[data-multipicker-copymode]",
  method: "[data-multipicker-method]",
  rowMethod: "[data-multipicker-rowmethod]",
  shows: "[data-multipicker-shows]",
  importLabel: "[data-multipicker-importlabel]",
  preserve: "[data-multipicker-preserve]",
  methods: "[data-multipicker-methods]",
  options: "[data-multipicker-options]",
  layout: "[data-multipicker-layout]",
  node: "[data-multipicker-node]",
  children: "[data-multipicker-children]",
  treePage: "[data-multipicker-treepage]",
  folderCount: "[data-multipicker-folder-count]",
  folderTotal: "[data-multipicker-folder-total]",
  folderLabel: "[data-multipicker-folder-label]",
  files: "[data-multipicker-files]",
  imported: "[data-multipicker-imported]",
  spinner: "[data-multipicker-spinner]",
  idle: "[data-multipicker-idle]",
  working: "[data-multipicker-working]",
  reviewNode: "[data-multipicker-reviewnode]",
  reviewRow: "[data-multipicker-reviewrow]",
  reviewCheck: "[data-multipicker-reviewcheck]",
  reviewGroup: "[data-multipicker-reviewgroup]",
  reviewChildren: "[data-multipicker-reviewchildren]",
  reviewToggle: "[data-multipicker-reviewtoggle]",
  reviewPage: "[data-multipicker-reviewpage]",
  reviewActions: "[data-multipicker-review-actions]",
  reviewSelectAll: "[data-multipicker-reviewselectall]",
  crumb: "[data-multipicker-crumb]",
  skeleton: /* @__PURE__ */ __name((shape) => `[data-multipicker-skeleton="${shape}"]`, "skeleton"),
  unavailable: '[data-multipicker-state="unavailable"]'
};
export {
  Selectors as default
};
//# sourceMappingURL=selectors.dev.js.map
