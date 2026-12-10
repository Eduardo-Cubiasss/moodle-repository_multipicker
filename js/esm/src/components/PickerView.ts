/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Render browser and review state in the native file picker.
 * @module repository_multipicker/components/PickerView
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Selectors from '../lib/selectors';

/** The nodes of one page of a list, and of one step of the tree and of a search; the server pages by the same size. */
export const PAGE_SIZE = 30;

export interface PickerViewState {
    selected: Set<string>;
    excluded: Set<string>;
    parents: Map<string, string>;
    folderCounts: Record<string, number>;
    reviewChecks: Map<string, boolean>;
    reviewPaths: Map<string, string>;
    count: number;
    importable: number;
    review: boolean;
    busy: boolean;
    listing: boolean;
    query: string;
    page: number;
    total: number;
}

/**
 * A string of the shell with its one placeholder filled in.
 * @param root The embedded picker root.
 * @param key Data attribute of the shell that holds the string.
 * @param value Value of the placeholder.
 * @returns Text.
 */
export const text = (root: HTMLElement, key: string, value: string | number): string =>
    root.dataset[key]!.replace('{$a}', String(value));

/**
 * Whether a view pages: the cards and the list are paged; the tree and a search go on with Show more, as the branches of the
 * tree do.
 * @param root The embedded picker root.
 * @param query Current search.
 * @param layout View to ask about, the current one by default.
 * @returns Whether the view pages.
 */
export const paged = (root: HTMLElement, query: string, layout = root.dataset.layout): boolean => layout !== 'tree' && !query;

/**
 * @param total Nodes in the directory.
 * @returns Pages of the directory, at least one.
 */
export const pageCount = (total: number): number => Math.max(1, Math.ceil(total / PAGE_SIZE));

/**
 * The range of the nodes on show.
 * @param root The embedded picker root.
 * @param key Data attribute of the shell that holds the string.
 * @param page Zero-based page.
 * @param total Nodes in the directory.
 * @returns Text.
 */
export const range = (root: HTMLElement, key: string, page: number, total: number): string => root.dataset[key]!
    .replace('{from}', String(page * PAGE_SIZE + 1)).replace('{to}', String(Math.min(total, (page + 1) * PAGE_SIZE)))
    .replace('{total}', String(total));

/**
 * Update only the mounted picker controls; requests and selection rules stay in the engine.
 * @param root The embedded picker root.
 * @param state Current selection and review state.
 */
export const renderPicker = (root: HTMLElement, state: PickerViewState): void => {
    const {selected, excluded, parents, folderCounts, reviewChecks, reviewPaths, count, importable, review, busy, listing,
        query, page, total} = state;
    const element = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    const label = (kind: string, value: number) => {
        if (value === 1) {
            return root.dataset[kind + 'one']!;
        }
        return value ? text(root, kind + 'many', value) : root.dataset[kind + 'none']!;
    };
    // Text is written only when it changes, so a control that has the focus is not read again for nothing.
    const write = (selector: string, value: string) => {
        const target = element(selector);
        if (target.textContent !== value) {
            target.textContent = value;
        }
    };
    const isSelected = (source: string) => {
        for (let depth = 0; source && depth < 100; depth++) {
            if (excluded.has(source)) {
                return false;
            }
            if (selected.has(source)) {
                return true;
            }
            source = parents.get(source) || '';
        }
        return false;
    };
    const reviewedState = (check: HTMLInputElement) => {
        if (reviewChecks.has(check.value)) {
            return reviewChecks.get(check.value);
        }
        const path = check.closest<HTMLElement>(Selectors.reviewNode)!.dataset.path || '/';
        let checked = false;
        let length = -1;
        reviewChecks.forEach((value, key) => {
            if (key.startsWith('folder:') && path.startsWith(key.slice(7)) && key.length > length) {
                checked = value;
                length = key.length;
            }
        });
        return checked;
    };
    // The pager of a list is only the range and the two arrows, and only when the list has more than one page. It is hidden
    // while a list loads.
    const drawPager = () => {
        const pager = element(Selectors.pagination);
        pager.hidden = review || listing || !paged(root, query) || pageCount(total) < 2;
        if (pager.hidden) {
            return;
        }
        write(Selectors.range, range(root, 'range', page, total));
        element<HTMLButtonElement>(Selectors.previous).disabled = busy || page === 0;
        element<HTMLButtonElement>(Selectors.next).disabled = busy || page >= pageCount(total) - 1;
    };
    root.querySelectorAll<HTMLInputElement>(Selectors.check).forEach(check => {
        check.checked = isSelected(check.value);
        check.indeterminate = false;
        check.disabled = busy;
    });
    // Derive visible directory state without fetching unopened descendants.
    [...root.querySelectorAll<HTMLElement>(Selectors.node)].reverse().forEach(node => {
        const children = node.querySelector<HTMLElement>(Selectors.children);
        const check = node.querySelector<HTMLInputElement>(Selectors.check);
        if (!children || !check) {
            return;
        }
        const files = [...children.querySelectorAll<HTMLInputElement>(Selectors.check)];
        const any = files.some(file => file.checked || file.indeterminate);
        const all = files.length > 0 && files.every(file => file.checked && !file.indeterminate);
        check.indeterminate = children.dataset.complete === 'true'
            ? any && !all : !check.checked && (folderCounts[check.value] || 0) > 0;
        if (children.dataset.complete === 'true') {
            check.checked = all;
        }
    });
    // The cards draw their state from one attribute: chosen, partly chosen, or nothing.
    root.querySelectorAll<HTMLInputElement>(Selectors.check).forEach(check => {
        const card = check.closest<HTMLElement>(Selectors.card)!;
        if (check.indeterminate) {
            card.dataset.selected = 'mixed';
        } else if (check.checked) {
            card.dataset.selected = 'true';
        } else {
            delete card.dataset.selected;
        }
    });
    root.dataset.step = review ? 'review' : 'choose';
    write(Selectors.title, root.dataset[review ? 'reviewtitle' : 'choosetitle']!);
    write(Selectors.count, String(count));
    element(Selectors.selectionBar).classList.toggle('table-toolbar-selection', count > 0);
    element(Selectors.clear).classList.toggle('invisible', !selected.size && !excluded.size);
    write(Selectors.review, label('review', count));
    element<HTMLButtonElement>(Selectors.review).disabled = !count || busy;
    element<HTMLButtonElement>(Selectors.review).hidden = review;
    write(Selectors.import, label('import', importable));
    element<HTMLButtonElement>(Selectors.import).hidden = !review;
    // Files with missing content are reviewed but skipped, so they alone cannot be imported.
    element<HTMLButtonElement>(Selectors.import).disabled = busy || !importable;
    element<HTMLButtonElement>(Selectors.reviewBack).hidden = !review;
    element<HTMLButtonElement>(Selectors.reviewBack).disabled = busy;
    element(Selectors.selectionActions).hidden = review;
    element(Selectors.filters).hidden = review;
    element(Selectors.locationBar).hidden = review;
    drawPager();
    root.querySelectorAll<HTMLButtonElement>(Selectors.more).forEach(more => {
        more.disabled = busy;
    });
    element<HTMLButtonElement>(Selectors.selectall).disabled = busy;
    element<HTMLButtonElement>(Selectors.clear).disabled = busy;
    element(Selectors.clearSearch).hidden = !query;
    element(Selectors.reviewActions).hidden = !review;
    element<HTMLButtonElement>(Selectors.remove).disabled = busy || ![...reviewChecks.values()].some(Boolean);
    root.querySelectorAll<HTMLInputElement>(Selectors.copyMode + ',' + Selectors.preserve).forEach(control => {
        control.disabled = busy;
    });
    root.querySelectorAll<HTMLInputElement>(Selectors.reviewCheck).forEach(check => {
        const path = check.closest<HTMLElement>(Selectors.reviewNode)!.dataset.path || '/';
        reviewPaths.set(check.value, path);
        check.checked = !!reviewedState(check);
        check.indeterminate = false;
        if (check.matches(Selectors.reviewGroup)) {
            reviewChecks.forEach((value, key) => {
                if (key !== check.value && (reviewPaths.get(key) || key.slice(7)).startsWith(path)
                        && value !== check.checked) {
                    check.indeterminate = true;
                }
            });
        }
    });
    // A folder with chosen files carries their number on the corner of its icon; its title and screen readers say what it is.
    root.querySelectorAll<HTMLElement>(Selectors.folderCount).forEach(badge => {
        const files = folderCounts[badge.dataset.multipickerFolderCount!] || 0;
        const description = text(root, 'folderselection', files);
        badge.querySelector(Selectors.folderTotal)!.textContent = String(files);
        badge.querySelector(Selectors.folderLabel)!.textContent = description;
        badge.title = description;
        badge.hidden = !files;
    });
};
