// This file is part of Moodle - https://moodle.org/
// Moodle is free software under the GNU GPL v3 or later.

/**
 * Native filemanager options and embedded chooser presentation.
 * @module repository_multipicker/local/native
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
/** How long the file picker may take to read the answer of the import once its request has ended. */
const ANSWER_DELAY = 250;

/** @returns {Object} Current owning filemanager options. */
export const options = () => window.parent.M?.core_filepicker?.active_filepicker?.options;

/**
 * Import an approved batch through the file picker, which takes it as one file and confirms it in its own dialogue. Moodle
 * would show that dialogue, named after the first file of the batch, for as long as the import takes: it is filled in and
 * confirmed as Moodle does it, without being shown.
 * @param {Object} file Native file entry of the batch.
 * @returns {Promise<void>|null} Settled when the import ends, as the picker closes or shows its error; null when the picker of
 *     the filemanager has no dialogue to confirm a file.
 */
export const deliver = (file) => {
    const parent = window.parent;
    const picker = parent.M?.core_filepicker?.active_filepicker;
    const dialogue = picker?.selectui;
    const select = picker?.selectnode?.getDOMNode?.();
    const confirmation = select?.querySelector('.fp-select-confirm');
    if (!dialogue || !confirmation) {
        return null;
    }
    const own = Object.prototype.hasOwnProperty.call(dialogue, 'show');
    const show = dialogue.show;
    dialogue.show = () => dialogue;
    try {
        parent.M.core_filepicker.select_file(file);
    } finally {
        if (own) {
            dialogue.show = show;
        } else {
            delete dialogue.show;
        }
    }
    // The dialogue is marked as loading until the import answers. An answer Moodle cannot read, such as the page of a fatal
    // error, leaves the mark after the error it shows, so the end of the request of the import ends the wait as well.
    return new Promise(resolve => {
        let timer = 0;
        const end = () => {
            window.clearTimeout(timer);
            marked.disconnect();
            requested.disconnect();
            resolve();
        };
        const marked = new MutationObserver(() => {
            if (!select.classList.contains('loading')) {
                end();
            }
        });
        const requested = new parent.PerformanceObserver(entries => {
            if (entries.getEntries().some(entry => entry.name.includes('/repository/repository_ajax.php?action=download'))) {
                timer = window.setTimeout(end, ANSWER_DELAY);
            }
        });
        marked.observe(select, {attributes: true, attributeFilter: ['class']});
        requested.observe({type: 'resource'});
        confirmation.click();
        if (!select.classList.contains('loading')) {
            end();
        }
    });
};
/** @param {HTMLElement} root Embedded chooser. */
export const mount = (root) => {
    root.ownerDocument.body.classList.add('multipicker-embedded');
    const parent = window.parent;
    const object = window.frameElement;
    const host = object?.closest('.file-picker');
    if (host) {
        parent.require(['repository_multipicker/local/picker_host'], adapter => adapter.mount(object));
    }
};
