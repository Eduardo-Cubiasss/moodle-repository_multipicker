/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Native filemanager options and embedded chooser presentation.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import type {NativeFile, NativeWindow} from '../types';

type HostObject = Element & {multipickerPresentationCleanup?: () => void};

/** How long the file picker may take to read the answer of the import once its request has ended. */
const ANSWER_DELAY = 250;

/** @returns {Object} Current owning filemanager options. */
export const options = () => (window.parent as NativeWindow).M?.core_filepicker?.active_filepicker?.options;

/**
 * Import an approved batch through the file picker, which takes it as one file and confirms it in its own dialogue. Moodle
 * would show that dialogue, named after the first file of the batch, for as long as the import takes: it is filled in and
 * confirmed as Moodle does it, without being shown.
 * @param file Native file entry of the batch.
 * @returns Settled when the import ends, as the picker closes or shows its error; null when the picker of the filemanager has
 *     no dialogue to confirm a file.
 */
export const deliver = (file: NativeFile): Promise<void> | null => {
    const parent = window.parent as Window & typeof globalThis & NativeWindow;
    const picker = parent.M?.core_filepicker?.active_filepicker;
    const dialogue = picker?.selectui;
    const select = picker?.selectnode?.getDOMNode?.();
    const confirmation = select?.querySelector<HTMLElement>('.fp-select-confirm');
    if (!dialogue || !select || !confirmation) {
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
            Reflect.deleteProperty(dialogue, 'show');
        }
    }
    // The dialogue is marked as loading until the import answers. An answer Moodle cannot read, such as the page of a fatal
    // error, leaves the mark after the error it shows, so the end of the request of the import ends the wait as well.
    return new Promise<void>(resolve => {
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
export const mount = (root: HTMLElement): void => {
    root.ownerDocument.body.classList.add('multipicker-embedded');
    const parent = window.parent as Window & typeof globalThis & NativeWindow;
    const object = window.frameElement as HostObject | null;
    const host = object?.closest<HTMLElement>('.file-picker');
    if (object && host) {
        parent.require(['repository_multipicker/local/picker_host'],
            (adapter: {mount(object: Element): void}) => adapter.mount(object));
    }
};
