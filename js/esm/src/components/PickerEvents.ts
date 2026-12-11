/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Delegated chooser listeners, independent of layout and result refreshes.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import type {createActions} from '../engine/actions';
import Selectors from '../lib/selectors';

/** A search waits for the typing to pause this long, as the search pattern of the design system does. */
const SEARCH_DELAY = 300;

/**
 * Register listeners for one embedded chooser.
 * @param {HTMLElement} root Chooser root.
 * @param {Object} actions Scoped actions.
 */
export const register = (root: HTMLElement, actions: ReturnType<typeof createActions>): void => {
    let timer: ReturnType<typeof setTimeout>;
    root.addEventListener('input', event => {
        const target = event.target;
        if (target instanceof HTMLInputElement && target.matches(Selectors.query)) {
            clearTimeout(timer);
            const value = target.value;
            timer = setTimeout(() => actions.search(value), SEARCH_DELAY);
        }
    });
    // The options are applied as they change; nothing is submitted.
    root.addEventListener('submit', event => event.preventDefault());
    root.addEventListener('change', event => {
        const target = event.target;
        if (!(target instanceof Element)) {
            return;
        }
        const check = target.closest<HTMLInputElement>(Selectors.check);
        if (check) {
            actions.toggle(check);
        }
        const reviewed = target.closest<HTMLInputElement>(Selectors.reviewCheck);
        if (reviewed) {
            actions.reviewCheck(reviewed);
        }
        if (target.matches(Selectors.copyMode)) {
            actions.retype((target as HTMLInputElement).value);
        }
        if (target.matches(Selectors.preserve)) {
            actions.options();
        }
    });
    // The arrows move between the views of the segmented control; Enter and Space choose one.
    root.addEventListener('keydown', event => {
        const current = event.target instanceof Element ? event.target.closest<HTMLButtonElement>(Selectors.layout) : null;
        if (!current || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
            return;
        }
        const buttons = [...root.querySelectorAll<HTMLButtonElement>(Selectors.layout)];
        const index = buttons.indexOf(current);
        const step = ['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1;
        let next = (index + step + buttons.length) % buttons.length;
        if (event.key === 'Home') {
            next = 0;
        } else if (event.key === 'End') {
            next = buttons.length - 1;
        }
        event.preventDefault();
        buttons[next].focus();
    });
    // What a click does, by the control it reaches. The first control that matches acts, so a button inside a row wins over
    // the row around it.
    const clicks: Array<[string, (control: HTMLElement) => unknown]> = [
        [Selectors.reviewPage, control => actions.reviewPage(control)],
        [Selectors.reviewToggle, control => actions.reviewToggle(control as HTMLButtonElement)],
        [Selectors.open, control => actions.open(control as HTMLButtonElement)],
        [Selectors.treePage, control => actions.treePage(control as HTMLButtonElement)],
        [Selectors.layout, control => actions.layout(control.dataset.multipickerLayout!)],
        [Selectors.crumb, control => actions.crumb(control.dataset.multipickerCrumb!)],
        [Selectors.retry, () => actions.retry()],
        [Selectors.reviewSelectAll, () => actions.reviewSelectAll()],
        [Selectors.reviewBack, () => actions.reviewBack()],
        [Selectors.clear, () => actions.clear()],
        [Selectors.clearSearch, () => {
            clearTimeout(timer);
            actions.clearSearch();
        }],
        [Selectors.selectall, () => actions.selectAll()],
        [Selectors.more, control => actions.more(control as HTMLButtonElement)],
        [Selectors.previous, () => actions.paginate(-1)],
        [Selectors.next, () => actions.paginate(1)],
        [Selectors.review, () => actions.review()],
        [Selectors.import, () => actions.import()],
    ];
    root.addEventListener('click', event => {
        const target = event.target;
        if (!(target instanceof Element)) {
            return;
        }
        const action = clicks.find(([selector]) => target.closest(selector));
        if (action) {
            action[1](target.closest<HTMLElement>(action[0])!);
        }
    });
    root.addEventListener('click', event => {
        const target = event.target;
        if (!(target instanceof Element)) {
            return;
        }
        // A method that is already chosen is chosen again for the rows checked since, which a change does not say.
        if (target.matches(Selectors.copyMode)) {
            actions.retype((target as HTMLInputElement).value);
        }
        if (!target.closest('input, label, button, a')) {
            const check = target.closest(Selectors.card)?.querySelector<HTMLInputElement>(Selectors.check);
            if (check && !check.disabled) {
                check.checked = !check.checked;
                actions.toggle(check);
            }
            const reviewed = target.closest(Selectors.reviewRow)?.querySelector<HTMLInputElement>(Selectors.reviewCheck);
            if (reviewed) {
                reviewed.checked = !reviewed.checked;
                actions.reviewCheck(reviewed);
            }
        }
    });
};
