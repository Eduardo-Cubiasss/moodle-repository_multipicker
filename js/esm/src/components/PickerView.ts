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
    /** The files each unchecked or checked again row of the review holds, to say what Import brings in. */
    reviewFiles: Map<string, number>;
    /** The methods chosen in the review and not yet sent, by review rule: copy, reference, or retained. */
    reviewTypes: Map<string, string>;
    /** The import method of the selection, and the sources imported with the other one. */
    copymode: string;
    switched: Set<string>;
    /** The aliases of the whole review. */
    reviewAliases: number;
    /** Whether the owning control accepts aliases, so each row offers its method. */
    references: boolean;
    count: number;
    importable: number;
    review: boolean;
    busy: boolean;
    /** Whether a change of the selection is being counted. */
    counting: boolean;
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
 * A number of things in words: none, one or many, from the strings of the shell.
 * @param root The embedded picker root.
 * @param kind Data attributes of the shell that hold the strings, without "none", "one" or "many".
 * @param value Number.
 * @returns Text.
 */
export const label = (root: HTMLElement, kind: string, value: number): string => {
    if (value === 1) {
        return root.dataset[kind + 'one']!;
    }
    return value ? text(root, kind + 'many', value) : root.dataset[kind + 'none']!;
};

/**
 * Write the files inside the folders on show that are counted; a folder not counted keeps no number.
 * @param root The embedded picker root.
 * @param container Nodes to write.
 * @param totals Files inside the folders counted, by encoded source.
 */
export const renderFileTotals = (root: HTMLElement, container: HTMLElement, totals: Map<string, number>): void => {
    container.querySelectorAll<HTMLElement>(Selectors.files).forEach(files => {
        const total = totals.get(files.dataset.multipickerFiles!);
        const value = total === undefined ? '' : label(root, 'filecount', total);
        if (files.textContent !== value) {
            files.textContent = value;
        }
    });
};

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
/**
 * The value of the most specific review rule of a map that covers a row: its own, or that of the deepest folder above it.
 * @param rules Review rules and their values.
 * @param key File node, or "folder:" and a destination folder.
 * @param path Destination folder of the row.
 * @returns The value, if a rule covers the row.
 */
export const ruleFor = <T>(rules: Map<string, T>, key: string, path: string): T | undefined => {
    if (rules.has(key)) {
        return rules.get(key);
    }
    let value: T | undefined;
    let length = -1;
    rules.forEach((rule, other) => {
        if (other.startsWith('folder:') && path.startsWith(other.slice(7)) && other.length > length) {
            value = rule;
            length = other.length;
        }
    });
    return value;
};

/** What the import method of a file of the review comes from: the methods chosen in it and those it was reviewed with. */
export type MethodState = Pick<PickerViewState, 'reviewTypes' | 'copymode' | 'switched'>;

/**
 * The import method of a file of the review: the one chosen for it, or the one it was reviewed with.
 * @param state The methods of the review.
 * @param key File node.
 * @param path Destination folder of the row.
 * @returns copy or reference.
 */
const methodOf = ({reviewTypes, copymode, switched}: MethodState, key: string, path: string): string => {
    const rule = ruleFor(reviewTypes, key, path);
    if (rule && rule !== 'retained') {
        return rule;
    }
    return (copymode === 'reference') !== switched.has(key) ? 'reference' : 'copy';
};

/**
 * The files of a row of the review that can be imported.
 * @param node Review row.
 * @returns Files.
 */
const importableIn = (node: HTMLElement): number => Number(node.dataset.files || 0) - Number(node.dataset.missing || 0);

/**
 * The methods of files not on show: the one chosen for them or above them, or those they were reviewed with.
 * @param rule The method chosen for them or above them.
 * @param files Files not on show.
 * @param aliases Those of them reviewed as aliases.
 * @returns copy, reference, both or none.
 */
const unseenMethods = (rule: string | undefined, files: number, aliases: number): string[] => {
    if (files <= 0) {
        return [];
    }
    if (rule && rule !== 'retained') {
        return [rule];
    }
    return [...(aliases > 0 ? ['reference'] : []), ...(files - aliases > 0 ? ['copy'] : [])];
};

/**
 * The import methods of the files of a level of the review, checked or not: those of its rows on show and, from the files and
 * aliases the server counted in it, those of the rows not yet listed.
 * @param state The methods of the review.
 * @param container The level: the results, or what a folder holds.
 * @param rule The method chosen for the level or above it.
 * @param files The files of the level that can be imported.
 * @param aliases Those of them reviewed as aliases.
 * @param known The methods of the rows already worked out.
 * @returns copy, reference, both or none.
 */
export const methodsIn = (state: MethodState, container: HTMLElement, rule: string | undefined, files: number, aliases: number,
        known: Map<HTMLElement, Set<string>>): Set<string> => {
    const methods = new Set<string>();
    let listed = 0;
    let listedAliases = 0;
    container.querySelectorAll<HTMLElement>(':scope > ul > ' + Selectors.reviewNode).forEach(node => {
        listed += importableIn(node);
        listedAliases += Number(node.dataset.references || 0);
        rowMethods(state, node, known).forEach(method => methods.add(method));
    });
    if (container.querySelector(':scope > ' + Selectors.reviewPage)) {
        unseenMethods(rule, files - listed, aliases - listedAliases).forEach(method => methods.add(method));
    }
    return methods;
};

/**
 * The import methods of the files of a row of the review, checked or not: a file has its own; a folder has those of the rows it
 * shows and, for a folder not open, those of its files.
 * @param state The methods of the review.
 * @param node Review row.
 * @param known The methods of the rows already worked out.
 * @returns copy, reference, both or none.
 */
export const rowMethods = (state: MethodState, node: HTMLElement, known: Map<HTMLElement, Set<string>>): Set<string> => {
    if (!known.has(node)) {
        const key = node.querySelector<HTMLInputElement>(`:scope > ${Selectors.reviewRow} ${Selectors.reviewCheck}`)!.value;
        const path = node.dataset.path || '/';
        const files = importableIn(node);
        const aliases = Number(node.dataset.references || 0);
        const children = node.querySelector<HTMLElement>(':scope > ' + Selectors.reviewChildren);
        let methods: Set<string>;
        if (files <= 0) {
            methods = new Set();
        } else if (!children) {
            methods = new Set([methodOf(state, key, path)]);
        } else if (children.dataset.loaded) {
            methods = methodsIn(state, children, ruleFor(state.reviewTypes, key, path), files, aliases, known);
        } else {
            methods = new Set(unseenMethods(ruleFor(state.reviewTypes, key, path), files, aliases));
        }
        known.set(node, methods);
    }
    return known.get(node)!;
};

export const renderPicker = (root: HTMLElement, state: PickerViewState): void => {
    const {selected, excluded, parents, folderCounts, reviewChecks, reviewPaths, reviewFiles, reviewTypes, reviewAliases,
        references, count, importable, review, busy, counting, listing, query, page, total} = state;
    const element = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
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
    // A file the file manager already holds stays chosen and out of reach.
    root.querySelectorAll<HTMLInputElement>(Selectors.check).forEach(check => {
        const imported = check.matches(Selectors.imported);
        check.checked = imported || isSelected(check.value);
        check.indeterminate = false;
        check.disabled = imported || busy;
    });
    // Derive visible directory state without fetching unopened descendants.
    [...root.querySelectorAll<HTMLElement>(Selectors.node)].reverse().forEach(node => {
        const children = node.querySelector<HTMLElement>(Selectors.children);
        const check = node.querySelector<HTMLInputElement>(Selectors.check);
        if (!children || !check) {
            return;
        }
        const files = [...children.querySelectorAll<HTMLInputElement>(Selectors.check)]
            .filter(file => !file.matches(Selectors.imported));
        const any = files.some(file => file.checked || file.indeterminate);
        const all = files.length > 0 && files.every(file => file.checked && !file.indeterminate);
        // A folder whose files are not all on show is partly chosen when one on show differs from it, or, when it is not
        // chosen, when the count finds chosen files in it.
        const partial = check.checked ? files.some(file => !file.checked || file.indeterminate)
            : any || (folderCounts[check.value] || 0) > 0;
        check.indeterminate = children.dataset.complete === 'true' ? any && !all : partial;
        if (children.dataset.complete === 'true') {
            check.checked = all;
        }
    });
    // The cards draw their state from one attribute: chosen, partly chosen, or nothing.
    root.querySelectorAll<HTMLInputElement>(Selectors.check).forEach(check => {
        const card = check.closest<HTMLElement>(Selectors.card)!;
        if (check.indeterminate) {
            card.dataset.selected = 'mixed';
        } else if (check.checked && !check.matches(Selectors.imported)) {
            card.dataset.selected = 'true';
        } else {
            delete card.dataset.selected;
        }
    });
    root.dataset.step = review ? 'review' : 'choose';
    write(Selectors.title, root.dataset[review ? 'reviewtitle' : 'choosetitle']!);
    write(Selectors.count, String(count));
    // While a change is counted, the count on show is not final yet.
    if (counting) {
        element(Selectors.selectionStatus).setAttribute('aria-busy', 'true');
    } else {
        element(Selectors.selectionStatus).removeAttribute('aria-busy');
    }
    element(Selectors.selectionBar).classList.toggle('table-toolbar-selection', count > 0 || (counting && selected.size > 0));
    write(Selectors.review, label(root, 'review', count));
    // A selection is reviewed once it is counted.
    element<HTMLButtonElement>(Selectors.review).disabled = !count || busy || counting;
    element<HTMLButtonElement>(Selectors.review).hidden = review;
    // The files Import brings in: those of the review less those of the unchecked rows. Each row carries the files it holds,
    // so a change of the checks asks the server nothing. A row checked again inside an unchecked folder brings its files
    // back; the nearest unchecked or checked folder above a row says what it changes.
    let importing = importable;
    reviewChecks.forEach((left, key) => {
        const path = reviewPaths.get(key) ?? key.slice(7);
        let above = false;
        let length = -1;
        reviewChecks.forEach((value, other) => {
            if (other !== key && other.startsWith('folder:') && path.startsWith(other.slice(7)) && other.length > length) {
                above = value;
                length = other.length;
            }
        });
        if (left !== above) {
            importing += (left ? -1 : 1) * (reviewFiles.get(key) || 0);
        }
    });
    importing = Math.max(0, importing);
    write(Selectors.importLabel, label(root, 'import', importing));
    element<HTMLButtonElement>(Selectors.import).hidden = !review;
    // Files with missing content are reviewed but skipped, so they alone cannot be imported; nor can a review whose rows are
    // all unchecked.
    element<HTMLButtonElement>(Selectors.import).disabled = busy || !importing;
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
    // Clearing the selection is always on show, and can be used while something is chosen.
    element<HTMLButtonElement>(Selectors.clear).disabled = busy || (!selected.size && !excluded.size);
    element(Selectors.clearSearch).hidden = !query;
    element(Selectors.reviewActions).hidden = !review;
    root.querySelectorAll<HTMLInputElement>(Selectors.copyMode + ',' + Selectors.preserve).forEach(control => {
        control.disabled = busy;
    });
    root.querySelectorAll<HTMLInputElement>(Selectors.reviewCheck).forEach(check => {
        const path = check.closest<HTMLElement>(Selectors.reviewNode)!.dataset.path || '/';
        reviewPaths.set(check.value, path);
        // A row is checked while it stays in the import. A partly checked folder is unchecked underneath, so selecting it
        // brings back everything it holds.
        const left = !!reviewedState(check);
        check.checked = !left;
        check.indeterminate = false;
        if (check.matches(Selectors.reviewGroup)) {
            reviewChecks.forEach((value, key) => {
                if (key !== check.value && (reviewPaths.get(key) || key.slice(7)).startsWith(path) && value !== left) {
                    check.indeterminate = true;
                    check.checked = false;
                }
            });
        }
    });
    // A folder whose rows are all on show is checked when all of them are, and partly checked when only some are, so a folder
    // never looks left out while what it holds is.
    [...root.querySelectorAll<HTMLInputElement>(Selectors.reviewCheck + Selectors.reviewGroup)].reverse().forEach(check => {
        const children = check.closest<HTMLElement>(Selectors.reviewNode)!
            .querySelector<HTMLElement>(':scope > ' + Selectors.reviewChildren);
        if (!children?.dataset.loaded || children.querySelector(Selectors.reviewPage)) {
            return;
        }
        const rows = [...children.querySelectorAll<HTMLInputElement>(Selectors.reviewCheck)];
        if (rows.length) {
            const all = rows.every(row => row.checked && !row.indeterminate);
            check.checked = all;
            check.indeterminate = !all && rows.some(row => row.checked || row.indeterminate);
        }
    });
    // Each row shows the import method of its files, checked or not, on the button that changes it, or on its label where
    // aliases are not offered; a folder with files of each names both, and a row with no file to import names none. The method
    // of the options is that of every file of the review when they share one.
    const known = new Map<HTMLElement, Set<string>>();
    root.querySelectorAll<HTMLElement>(Selectors.reviewNode).forEach(node => {
        const methods = rowMethods(state, node, known);
        const row = node.querySelector<HTMLElement>(':scope > ' + Selectors.reviewRow)!;
        const button = row.querySelector<HTMLButtonElement>(Selectors.rowMethod)!;
        button.hidden = !references || !methods.size;
        button.disabled = busy;
        button.querySelectorAll<HTMLElement>(Selectors.shows).forEach(word => {
            word.hidden = !methods.has(word.dataset.multipickerShows!);
        });
        row.querySelectorAll<HTMLElement>(Selectors.method).forEach(chip => {
            chip.hidden = references || !methods.has(chip.dataset.multipickerMethod!);
        });
    });
    if (review) {
        const methods = methodsIn(state, element(Selectors.results), reviewTypes.get('folder:/'), importable, reviewAliases, known);
        root.querySelectorAll<HTMLInputElement>(Selectors.copyMode).forEach(radio => {
            radio.checked = methods.size === 1 && methods.has(radio.value);
        });
    }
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
