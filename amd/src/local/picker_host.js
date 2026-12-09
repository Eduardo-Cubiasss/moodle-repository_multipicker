// This file is part of Moodle - https://moodle.org/
// Moodle is free software under the GNU GPL v3 or later.

/**
 * Parent-document lifecycle adapter for the native YUI repository host.
 * @module repository_multipicker/local/picker_host
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import {observe} from 'repository_multipicker/local/theme';

const releases = new WeakMap();

/**
 * Core centres the dialogue for its fixed native height; recentre for the taller chooser and back.
 */
const centre = () => window.M?.core_filepicker?.active_filepicker?.mainui?.centerDialogue?.();

/**
 * Release presentation when Moodle removes the embedded object or its wrapper.
 * All callbacks belong to the owning page, which survives Chrome object teardown.
 * @param {HTMLObjectElement} object Connected repository document.
 */
export const mount = object => {
    releases.get(object)?.();
    const picker = object.closest('.file-picker');
    const surface = picker?.querySelector('.fp-content');
    if (!object.isConnected || !surface) {
        return;
    }
    picker.classList.add('multipicker-native-host');
    const dialogue = picker.closest('.moodle-dialogue');
    dialogue?.classList.add('multipicker-native-dialogue');
    const repositories = picker.querySelector('.fp-repo-area');
    const active = repositories?.querySelector('.fp-repo.active');
    const reveal = () => {
        if (active && window.innerWidth < 576) {
            repositories.scrollLeft = active.offsetLeft - repositories.offsetLeft;
        }
    };
    const resize = () => {
        reveal();
        centre();
    };
    resize();
    window.addEventListener('resize', resize);
    const stopTheme = observe(object, surface);
    const release = () => {
        stopTheme();
        observer.disconnect();
        window.removeEventListener('resize', resize);
        picker.classList.remove('multipicker-native-host');
        dialogue?.classList.remove('multipicker-native-dialogue');
        releases.delete(object);
        centre();
    };
    const observer = new MutationObserver(() => {
        if (!object.isConnected) {
            release();
        }
    });
    releases.set(object, release);
    observer.observe(surface, {childList: true, subtree: true});
};
