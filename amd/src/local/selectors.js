// This file is part of Moodle - https://moodle.org/
// Moodle is free software under the GNU GPL v3 or later.
/**
 * Shared DOM contracts.
 * @module repository_multipicker/local/selectors
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
export default {
    root: '[data-multipicker-root]', results: '[data-multipicker-results]', error: '[data-multipicker-error]',
    card: '[data-multipicker-card]', check: '[data-multipicker-check]', open: '[data-multipicker-open]',
    back: '[data-multipicker-back]', selectall: '[data-multipicker-selectall]', clear: '[data-multipicker-clear]',
    review: '[data-multipicker-review]', "import": '[data-multipicker-import]', count: '[data-multipicker-count]',
    location: '[data-multipicker-location]', previous: '[data-multipicker-previous]', next: '[data-multipicker-next]',
    selectionActions: '[data-multipicker-selection-actions]', pagination: '[data-multipicker-pagination]',
    filters: '[data-multipicker-filters]', query: '[data-multipicker-query]', clearSearch: '[data-multipicker-clearsearch]',
    copyMode: '[data-multipicker-copymode]', preserve: '[data-multipicker-preserve]', reference: '[data-multipicker-reference]',
    layout: '[data-multipicker-layout]', node: '[data-multipicker-node]', children: '[data-multipicker-children]',
    treePage: '[data-multipicker-treepage]',
    reviewNode: '[data-multipicker-reviewnode]', reviewRow: '[data-multipicker-reviewrow]',
    reviewCheck: '[data-multipicker-reviewcheck]', reviewGroup: '[data-multipicker-reviewgroup]',
    reviewChildren: '[data-multipicker-reviewchildren]', reviewToggle: '[data-multipicker-reviewtoggle]',
    remove: '[data-multipicker-remove]', reviewDelete: '[data-multipicker-delete]',
    reviewPage: '[data-multipicker-reviewpage]', reviewActions: '[data-multipicker-review-actions]',
    reviewSelectAll: '[data-multipicker-reviewselectall]', reviewClear: '[data-multipicker-reviewclear]',
    loading: '[data-multipicker-loading]', crumb: '[data-multipicker-crumb]',
};
