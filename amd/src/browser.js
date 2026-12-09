// This file is part of Moodle - https://moodle.org/
// Moodle is free software under the GNU GPL v3 or later.

/**
 * Standalone chooser entry point and initialization.
 * @module repository_multipicker/browser
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Selectors from 'repository_multipicker/local/selectors';
import {createActions} from 'repository_multipicker/local/actions';
import {register} from 'repository_multipicker/local/listeners';
import {mount} from 'repository_multipicker/local/native';
/** @param {string} scope Session scope. */
export const init = (scope) => {
    const root = document.querySelector(Selectors.root);
    if (!root || root.dataset.scope !== scope || root.dataset.ready) {
        return;
    }
    root.dataset.ready = 'true';
    mount(root);
    const actions = createActions(root);
    register(root, actions);
    actions.load();
};
