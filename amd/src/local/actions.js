// This file is part of Moodle - https://moodle.org/
// Moodle is free software under the GNU GPL v3 or later.

/**
 * Shared selection state, lazy directory trees and native draft imports.
 * @module repository_multipicker/local/actions
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Selectors from 'repository_multipicker/local/selectors';
import {renderNodes, request} from 'repository_multipicker/local/repository';
import {deliver, options} from 'repository_multipicker/local/native';

/** A skeleton that replaces content on show appears after this delay and, once shown, stays at least as long. */
const SKELETON_DELAY = 300;

/** The nodes of one page of a list, and of one step of the tree and of a search; the server pages by the same size. */
const PAGE_SIZE = 30;
/** The pages of a folder above the open one that the tree shows, at most, to reach the next folder of the way down. */
const ROUTE_PAGES = 10;
/** The pages of folders and searches kept while the chooser is open; the oldest give way. */
const LISTINGS = 100;
/** The levels the breadcrumb shows at most: a longer way shows its first level, an ellipsis and its last two levels. */
const CRUMBS = 4;
/** The levels of folders the tree shows at most: a deeper way shows its last levels only, a window that slides down with it. */
const TREE_LEVELS = 4;

/**
 * Create actions for one embedded chooser.
 * @param {HTMLElement} root Chooser root.
 * @returns {Object} Scoped actions.
 */
export const createActions = (root) => {
    const selected = new Set();
    const excluded = new Set();
    const parents = new Map();
    let listingSources;
    let folderCounts = {};
    const reviewChecks = new Map();
    const reviewPaths = new Map();
    // The files each unchecked or checked again row of the review holds, to say what Import brings in.
    const reviewFiles = new Map();
    // The sources imported with the other method than the selection, and the aliases of the whole review.
    const switched = new Set();
    let reviewAliases = 0;
    // The methods chosen in the review and not yet sent, by review rule: copy, reference, or retained for the rows that keep the
    // method they had.
    const reviewTypes = new Map();
    const scope = root.dataset.scope;
    const element = (selector) => root.querySelector(selector);
    const results = element(Selectors.results);
    let path = '';
    // The way down to the open folder, as its breadcrumb names it; the folder the chooser opened in; and the folder whose
    // nodes are the first level of the results.
    let route = [];
    let home = null;
    let top = '';
    const listings = new Map();
    let query = '';
    let page = 0;
    let pages = {previous: false, next: false};
    let total = 0;
    let listing = false;
    let count = 0;
    let importable = 0;
    let review = false;
    let busy = false;
    let pendingSearch = false;
    let approvedFile;
    let applied = {copymode: 'copy', preserve: true};
    let lastLoad;
    let failures = 0;
    let skeletonAt = 0;
    let skeletonTimer;
    let saved = null;
    // The selection is counted on the server without holding the chooser: the latest change has a ticket, and the last
    // selection the server counted is kept, so a change it refuses gives way to it.
    let tickets = 0;
    let counting = 0;
    let countTimer;
    let counted = {selected: [], excluded: [], count: 0, folderCounts: {}};
    // The files inside the folders on show, counted once each.
    const fileTotals = new Map();
    const totalsAsked = new Set();
    const text = (key, value) => root.dataset[key].replace('{$a}', String(value));
    const label = (kind, total) => {
        if (total === 1) {
            return root.dataset[kind + 'one'];
        }
        return total ? text(kind + 'many', total) : root.dataset[kind + 'none'];
    };
    // Text is written only when it changes, so a control that has the focus is not read again for nothing.
    const write = (selector, value) => {
        const target = element(selector);
        if (target.textContent !== value) {
            target.textContent = value;
        }
    };
    // The cards and the list are paged; the tree and a search go on with Show more, as the branches of the tree do.
    const paged = (layout = root.dataset.layout) => layout !== 'tree' && !query;
    const pageCount = () => Math.max(1, Math.ceil(total / PAGE_SIZE));
    const range = (key) => root.dataset[key].replace('{from}', String(page * PAGE_SIZE + 1))
        .replace('{to}', String(Math.min(total, (page + 1) * PAGE_SIZE))).replace('{total}', String(total));
    // The pager of a list is only the range and the two arrows, and only when the list has more than one page. It is hidden
    // while a list loads.
    const drawPager = () => {
        const pager = element(Selectors.pagination);
        pager.hidden = review || listing || !paged() || pageCount() < 2;
        if (pager.hidden) {
            return;
        }
        write(Selectors.range, range('range'));
        element(Selectors.previous).disabled = busy || page === 0;
        element(Selectors.next).disabled = busy || page >= pageCount() - 1;
    };
    // The tree and a search go on below what is shown.
    const moreButton = () => {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'btn btn-sm btn-link';
        more.dataset.multipickerMore = '';
        more.textContent = root.dataset.showmore;
        return more;
    };
    // A control that is working shows a small spinner and says what it is doing in place of its usual text.
    const showWorking = (target, on) => {
        target.querySelectorAll(Selectors.spinner + ',' + Selectors.working).forEach(node => {
            node.hidden = !on;
        });
        target.querySelectorAll(Selectors.idle).forEach(node => {
            node.hidden = on;
        });
    };
    const announce = (message) => {
        const region = element(Selectors.announce);
        region.textContent = '';
        window.setTimeout(() => {
            region.textContent = message;
        }, 50);
    };
    const belongs = (source, nodes) => {
        for (let depth = 0; source && depth < 100; depth++) {
            if (nodes.has(source)) {
                return true;
            }
            source = parents.get(source) || '';
        }
        return false;
    };
    const isSelected = (source) => {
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
    const reviewedState = (check) => {
        if (reviewChecks.has(check.value)) {
            return reviewChecks.get(check.value);
        }
        const path = check.closest(Selectors.reviewNode).dataset.path || '/';
        let state = false;
        let length = -1;
        reviewChecks.forEach((selected, key) => {
            if (key.startsWith('folder:') && path.startsWith(key.slice(7)) && key.length > length) {
                state = selected;
                length = key.length;
            }
        });
        return state;
    };
    // The value of the most specific review rule of a map that covers a row: its own, or that of the deepest folder above it.
    const ruleFor = (rules, key, path) => {
        if (rules.has(key)) {
            return rules.get(key);
        }
        let value;
        let length = -1;
        rules.forEach((rule, other) => {
            if (other.startsWith('folder:') && path.startsWith(other.slice(7)) && other.length > length) {
                value = rule;
                length = other.length;
            }
        });
        return value;
    };
    // The import method of a file of the review: the one chosen for it, or the one it was reviewed with.
    const methodOf = (key, path) => {
        const rule = ruleFor(reviewTypes, key, path);
        if (rule && rule !== 'retained') {
            return rule;
        }
        return (applied.copymode === 'reference') !== switched.has(key) ? 'reference' : 'copy';
    };
    // The shapes of what is loading, cloned from the templates of the shell: browsing nodes or review rows.
    const skeleton = (shape, total) => {
        const template = element(Selectors.skeleton(shape));
        const container = document.createElement(shape === 'review' ? 'ul' : 'div');
        container.className = shape === 'review' ? 'multipicker-skeleton multipicker-reviewskeleton'
            : 'multipicker-items multipicker-skeleton';
        container.setAttribute('aria-hidden', 'true');
        for (let index = 0; index < total; index++) {
            container.append(template.content.cloneNode(true));
        }
        return container;
    };
    const showSkeleton = (shape) => {
        if (saved === null) {
            saved = results.innerHTML;
        }
        const total = shape === 'browse' && root.dataset.layout === 'cards' ? 6 : 8;
        results.replaceChildren(skeleton(shape, total));
        skeletonAt = Date.now();
    };
    // Content replaces a skeleton only after the skeleton has been on show for the delay, so it never flashes.
    const paint = async(html) => {
        window.clearTimeout(skeletonTimer);
        const wait = skeletonAt ? SKELETON_DELAY - (Date.now() - skeletonAt) : 0;
        if (wait > 0) {
            await new Promise(resolve => window.setTimeout(resolve, wait));
        }
        skeletonAt = 0;
        saved = null;
        results.innerHTML = html;
    };
    const sync = () => {
        // A file the file manager already holds stays chosen and out of reach.
        root.querySelectorAll(Selectors.check).forEach(check => {
            const imported = check.matches(Selectors.imported);
            check.checked = imported || isSelected(check.value);
            check.indeterminate = false;
            check.disabled = imported || busy;
        });
        // Derive visible directory state without fetching unopened descendants.
        [...root.querySelectorAll(Selectors.node)].reverse().forEach(node => {
            const children = node.querySelector(Selectors.children);
            const check = node.querySelector(Selectors.check);
            if (!children || !check) {
                return;
            }
            const files = [...children.querySelectorAll(Selectors.check)].filter(file => !file.matches(Selectors.imported));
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
        root.querySelectorAll(Selectors.check).forEach(check => {
            const card = check.closest(Selectors.card);
            if (check.indeterminate) {
                card.dataset.selected = 'mixed';
            } else if (check.checked && !check.matches(Selectors.imported)) {
                card.dataset.selected = 'true';
            } else {
                delete card.dataset.selected;
            }
        });
        root.dataset.step = review ? 'review' : 'choose';
        write(Selectors.title, root.dataset[review ? 'reviewtitle' : 'choosetitle']);
        write(Selectors.count, String(count));
        // While a change is counted, the count on show is not final yet.
        if (counting) {
            element(Selectors.selectionStatus).setAttribute('aria-busy', 'true');
        } else {
            element(Selectors.selectionStatus).removeAttribute('aria-busy');
        }
        element(Selectors.selectionBar).classList.toggle('table-toolbar-selection', count > 0 || (!!counting && selected.size > 0));
        write(Selectors.review, label('review', count));
        // A selection is reviewed once it is counted.
        element(Selectors.review).disabled = !count || busy || !!counting;
        element(Selectors.review).hidden = review;
        const importing = importCount();
        write(Selectors.importLabel, label('import', importing));
        element(Selectors.import).hidden = !review;
        // Files with missing content are reviewed but skipped, so they alone cannot be imported; nor can a review whose rows
        // are all unchecked.
        element(Selectors.import).disabled = busy || !importing;
        element(Selectors.reviewBack).hidden = !review;
        element(Selectors.reviewBack).disabled = busy;
        element(Selectors.selectionActions).hidden = review;
        element(Selectors.filters).hidden = review;
        element(Selectors.locationBar).hidden = review;
        drawPager();
        root.querySelectorAll(Selectors.more).forEach(more => {
            more.disabled = busy;
        });
        element(Selectors.selectall).disabled = busy;
        // Clearing the selection is always on show, and can be used while something is chosen.
        element(Selectors.clear).disabled = busy || (!selected.size && !excluded.size);
        element(Selectors.clearSearch).hidden = !query;
        element(Selectors.reviewActions).hidden = !review;
        root.querySelectorAll(Selectors.copyMode + ',' + Selectors.preserve).forEach(control => {
            control.disabled = busy;
        });
        root.querySelectorAll(Selectors.reviewCheck).forEach(check => {
            const path = check.closest(Selectors.reviewNode).dataset.path || '/';
            reviewPaths.set(check.value, path);
            // A row is checked while it stays in the import. A partly checked folder is unchecked underneath, so selecting it
            // brings back everything it holds.
            const left = !!reviewedState(check);
            check.checked = !left;
            check.indeterminate = false;
            if (check.matches(Selectors.reviewGroup)) {
                reviewChecks.forEach((state, key) => {
                    if (key !== check.value && (reviewPaths.get(key) || key.slice(7)).startsWith(path) && state !== left) {
                        check.indeterminate = true;
                        check.checked = false;
                    }
                });
            }
        });
        // A folder whose rows are all on show is checked when all of them are, and partly checked when only some are, so a
        // folder never looks left out while what it holds is.
        [...root.querySelectorAll(Selectors.reviewCheck + Selectors.reviewGroup)].reverse().forEach(check => {
            const children = check.closest(Selectors.reviewNode).querySelector(':scope > ' + Selectors.reviewChildren);
            if (!children?.dataset.loaded || children.querySelector(Selectors.reviewPage)) {
                return;
            }
            const rows = [...children.querySelectorAll(Selectors.reviewCheck)];
            if (rows.length) {
                const all = rows.every(row => row.checked && !row.indeterminate);
                check.checked = all;
                check.indeterminate = !all && rows.some(row => row.checked || row.indeterminate);
            }
        });
        // Each row shows the import method of its files, checked or not, on the button that changes it, or on its label where
        // aliases are not offered; a folder with files of each names both, and a row with no file to import names none. The
        // method of the options is that of every file of the review when they share one.
        const known = new Map();
        root.querySelectorAll(Selectors.reviewNode).forEach(node => {
            const methods = rowMethods(node, known);
            const row = node.querySelector(':scope > ' + Selectors.reviewRow);
            const button = row.querySelector(Selectors.rowMethod);
            button.hidden = !references || !methods.size;
            button.disabled = busy;
            button.querySelectorAll(Selectors.shows).forEach(word => {
                word.hidden = !methods.has(word.dataset.multipickerShows);
            });
            row.querySelectorAll(Selectors.method).forEach(chip => {
                chip.hidden = references || !methods.has(chip.dataset.multipickerMethod);
            });
        });
        if (review) {
            const methods = methodsIn(results, reviewTypes.get('folder:/'), importable, reviewAliases, known);
            root.querySelectorAll(Selectors.copyMode).forEach(radio => {
                radio.checked = methods.size === 1 && methods.has(radio.value);
            });
        }
        // A folder with chosen files carries their number on the corner of its icon; its title and screen readers say what it is.
        root.querySelectorAll(Selectors.folderCount).forEach(badge => {
            const total = folderCounts[badge.dataset.multipickerFolderCount] || 0;
            const description = text('folderselection', total);
            badge.querySelector(Selectors.folderTotal).textContent = String(total);
            badge.querySelector(Selectors.folderLabel).textContent = description;
            badge.title = description;
            badge.hidden = !total;
        });
    };
    const drawTotals = (container) => {
        container.querySelectorAll(Selectors.files).forEach(files => {
            const total = fileTotals.get(files.dataset.multipickerFiles);
            const value = total === undefined ? '' : label('filecount', total);
            if (files.textContent !== value) {
                files.textContent = value;
            }
        });
    };
    // Once nodes are on show, the folders whose files are counted get their number, asked a page at a time without holding the
    // chooser. A folder is asked once; one that cannot be counted keeps no number, as do all when the request fails, since the
    // numbers only describe the folders.
    const countFiles = async(container) => {
        drawTotals(container);
        const sources = [...new Set([...container.querySelectorAll(Selectors.files)].map(files => files.dataset.multipickerFiles))]
            .filter(source => !totalsAsked.has(source));
        for (let start = 0; start < sources.length; start += PAGE_SIZE) {
            const chunk = sources.slice(start, start + PAGE_SIZE);
            chunk.forEach(source => totalsAsked.add(source));
            try {
                const response = await request(scope, {action: 'counts', sources: chunk});
                response.totals.forEach(({source, count}) => fileTotals.set(source, count));
            } catch (error) {
                chunk.forEach(source => totalsAsked.delete(source));
                return;
            }
            drawTotals(root);
        }
    };
    const fields = (action) => {
        const native = options();
        if (!native || native.env !== 'filemanager') {
            throw new Error(root.dataset.unavailable);
        }
        return {action, sources: [...selected], excluded: [...excluded], draftid: native.itemid || 0,
            maxfiles: native.maxfiles ?? 1, basepath: native.savepath || '/',
            copymode: applied.copymode, switched: [...switched],
            preservefolders: element(Selectors.preserve).checked ? 1 : 0};
    };
    const registerChildren = (container, source) => {
        container.querySelectorAll(':scope > .multipicker-items > .multipicker-node > .card ' +
            Selectors.check).forEach(check => parents.set(check.value, source));
    };
    // The nodes of a folder are in it. The files a search finds are where the server says, wherever the search was made, so
    // a file inside a chosen folder shows as chosen.
    const register = (response, container, folder) => {
        if (response.ancestry) {
            response.ancestry.forEach(link => parents.set(link.source, link.parent));
        } else {
            registerChildren(container, folder);
        }
    };
    // The way up is the breadcrumb: every folder above the open one is a button that opens it; the open folder is the
    // current item, and the full route the title of the bar. A way longer than CRUMBS levels leaves out the levels between
    // its first one and its last two, which an ellipsis stands for.
    const locate = (response) => {
        const location = element(Selectors.location);
        const way = response.crumbs?.length ? response.crumbs
            : [{name: response.location || '', path: ''}].filter(crumb => crumb.name);
        const crumbs = way.length > CRUMBS ? [way[0], null, ...way.slice(2 - CRUMBS)] : way;
        location.title = response.location || '';
        location.querySelector('.breadcrumb').replaceChildren(...crumbs.map((crumb, index) => {
            const item = document.createElement('li');
            item.className = 'breadcrumb-item';
            if (!crumb) {
                item.classList.add('multipicker-crumbgap');
                const gap = document.createElement('span');
                gap.textContent = '\u2026';
                item.append(gap);
            } else if (index === crumbs.length - 1) {
                item.classList.add('active');
                item.setAttribute('aria-current', 'location');
                const name = document.createElement('span');
                name.textContent = crumb.name;
                name.title = crumb.name;
                item.append(name);
            } else {
                const button = document.createElement('button');
                button.type = 'button';
                button.textContent = crumb.name;
                button.title = crumb.name;
                button.dataset.multipickerCrumb = crumb.path;
                item.append(button);
            }
            return item;
        }));
    };
    // A page of a folder, or of a search whatever its folder, as the pages already listed are kept.
    const listingKey = (folder, from, terms) => JSON.stringify([terms ? '' : folder, from, terms]);
    /**
     * One page of a folder or of a search.
     * The pages already listed are kept while the chooser is open, so going back to a folder, or opening the tree above it,
     * asks the server nothing again. A folder is kept by the path it was asked for and by the last folder of its way, which
     * name the folder the chooser opens in alike.
     * @param {string} source Encoded folder.
     * @param {number} from Zero-based page.
     * @param {string} terms Search terms.
     * @param {boolean} nested Whether the nodes are the content of a folder opened in the tree.
     * @returns {Promise<Object>} Response, with the markup of its nodes.
     */
    const listed = async(source, from, terms = '', nested = false) => {
        const key = (folder) => listingKey(folder, from, terms);
        let response = listings.get(key(source));
        if (!response) {
            response = {...await request(scope, {action: 'list', path: source, page: from, query: terms,
                draftid: options()?.itemid || 0, nested}), nested};
            const way = terms ? [] : response.crumbs || [];
            [source, way.length ? way[way.length - 1].path : source].forEach(folder => listings.set(key(folder), response));
            [...listings.keys()].slice(0, Math.max(0, listings.size - LISTINGS)).forEach(old => listings.delete(old));
        }
        return response.nested === nested ? response
            : {...response, nested, html: await renderNodes(response.cards || [], terms, nested)};
    };
    // The open folder, as its breadcrumb names it: the folder the chooser opens in is asked for as the empty path.
    const here = () => route.length ? route[route.length - 1].path : path;
    // The tree starts at the folder the chooser opened in when the open folder is inside it, and at the top of the way
    // otherwise, so the folders above the open one are on show. A way of more than TREE_LEVELS folders starts lower down, so
    // the tree shows the last TREE_LEVELS levels of it.
    const wayDown = (way, open = path) => {
        const start = way.indexOf(home ?? (open === '' ? way[way.length - 1] : null));
        return way.slice(Math.max(0, start)).slice(-TREE_LEVELS);
    };
    const treeTop = () => wayDown(route.map(crumb => crumb.path))[0] ?? path;
    /**
     * How a load of a folder in the view on show draws itself.
     * A load that asks the server puts the skeleton in place of the content at once. One whose pages are all kept asks it
     * nothing and draws the folder at once: it draws the skeleton only if it takes longer than the delay, as a reload does.
     * @param {string} source Encoded folder.
     * @param {number} from Zero-based page.
     * @returns {string} 'fresh' or 'reload'.
     */
    const loadMode = (source, from) => {
        const known = listings.get(listingKey(source, from, query));
        if (!known || query || root.dataset.layout !== 'tree') {
            return known ? 'reload' : 'fresh';
        }
        // The tree also shows the first page of each folder of the way down to the folder.
        const way = (known.crumbs || []).map(crumb => crumb.path);
        const steps = way.length ? wayDown(way, source) : [source];
        return steps.every(step => listings.has(listingKey(step, 0, ''))) ? 'reload' : 'fresh';
    };
    const nodeOf = (container, source) => [...container.querySelectorAll(':scope > .multipicker-items > ' + Selectors.node)]
        .find(node => node.dataset.source === source);
    // Another page goes on below the nodes on show.
    const appendNodes = (container, html) => {
        const holder = document.createElement('div');
        holder.innerHTML = html;
        const nodes = [...(holder.querySelector('.multipicker-items')?.children || [])];
        container.querySelector(':scope > .multipicker-items')?.append(...nodes);
        return nodes;
    };
    // A folder opened in the tree goes on with Show more from its next page.
    const treeMore = (nextPage) => {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'btn btn-sm btn-link';
        more.dataset.multipickerTreepage = String(nextPage);
        more.textContent = root.dataset.showmore;
        return more;
    };
    // What the listing of the open folder brings besides its nodes: the way to it, the breadcrumb and the paging.
    const arrive = (response, silent) => {
        listingSources = response.sources;
        pages = {previous: !!response.previous, next: !!response.next};
        total = Math.max(0, response.total ?? 0);
        if (!query) {
            route = response.crumbs || [];
            home = home ?? (path === '' && route.length ? here() : null);
        }
        locate(response);
        const changed = review;
        review = false;
        if (changed) {
            element(Selectors.title).focus();
        }
        if (!silent) {
            announce(text('shown', (response.cards || []).length));
        }
    };
    const listPage = async({silent = false} = {}) => {
        const requestedQuery = query;
        const response = await listed(path, page, query);
        if (requestedQuery !== query) {
            pendingSearch = true;
            return;
        }
        await paint(response.html);
        if (!paged() && response.next) {
            results.append(moreButton());
        }
        arrive(response, silent);
        top = query ? path : here();
        register(response, results, top);
        void countFiles(results);
    };
    /**
     * List the open folder in the tree, inside the folders above it.
     * The tree starts where treeTop() says and opens each folder of the way down to the open folder, which shows its first
     * page. A folder of the way shows its pages up to the one with the next folder of the way and goes on with Show more, as
     * if it had been opened by hand; one that does not show it within ROUTE_PAGES pages gives way to the next folder of the
     * way as the start of the tree.
     * @param {Object} settings Settings.
     * @param {boolean} settings.silent Whether the number of nodes shown is not announced.
     * @returns {Promise<void>}
     */
    const listTree = async({silent = false} = {}) => {
        const opened = await listed(path, 0);
        const way = (opened.crumbs || []).map(crumb => crumb.path);
        const steps = way.length ? wayDown(way) : [path];
        const last = steps.length - 1;
        // The open folder is asked for as it was opened; the folders above it by their way.
        const at = (index) => index === last ? path : steps[index];
        const levels = await Promise.all(steps.map((_source, index) => listed(at(index), 0, '', index > 0)));
        const grow = async(first) => {
            const holder = document.createElement('div');
            holder.innerHTML = (await listed(at(first), 0)).html;
            let container = holder;
            let firstPage = 0;
            for (let index = first + 1; index <= steps.length; index++) {
                const above = index - 1;
                let response = levels[above];
                let shown = 0;
                // The folder above shows its pages up to the one with the next folder of the way.
                let node = index <= last ? nodeOf(container, steps[index]) : null;
                for (let more = index <= last && !node; more && response.next && shown < ROUTE_PAGES - 1; more = !node) {
                    shown++;
                    response = await listed(at(above), shown, '', above > first);
                    appendNodes(container, response.html);
                    node = nodeOf(container, steps[index]);
                }
                if (above === first) {
                    firstPage = shown;
                    if (response.next) {
                        holder.append(moreButton());
                    }
                } else {
                    container.dataset.complete = String(!response.next);
                    if (response.next) {
                        container.append(treeMore(shown + 1));
                    }
                }
                if (index > last) {
                    break;
                }
                if (!node) {
                    return {restart: index};
                }
                const children = node.querySelector(Selectors.children);
                children.innerHTML = levels[index].html;
                children.hidden = false;
                children.dataset.loaded = 'true';
                node.querySelector(Selectors.open)?.setAttribute('aria-expanded', 'true');
                container = children;
            }
            return {holder, firstPage, first};
        };
        let built = await grow(0);
        while (built.restart) {
            built = await grow(built.restart);
        }
        if (query) {
            pendingSearch = true;
            return;
        }
        await paint(built.holder.innerHTML);
        top = steps[built.first];
        page = built.firstPage;
        registerChildren(results, top);
        results.querySelectorAll(Selectors.children + '[data-loaded]').forEach(children =>
            registerChildren(children, children.closest(Selectors.node).dataset.source));
        arrive(opened, silent);
        void countFiles(results);
        // The open folder comes into view when the folders above it leave it out of sight.
        results.scrollTop = 0;
        const card = [...results.querySelectorAll(Selectors.node)].find(node => node.dataset.source === steps[last])
            ?.querySelector(':scope > .card');
        if (card && card.getBoundingClientRect().bottom > results.getBoundingClientRect().bottom) {
            results.scrollTop = card.getBoundingClientRect().top - results.getBoundingClientRect().top - 8;
        }
    };
    // The tree shows the open folder inside the folders above it; the cards, the list and a search show one page.
    const list = (settings = {}) => root.dataset.layout === 'tree' && !query ? listTree(settings) : listPage(settings);
    // A load that fails takes the place of the content, says what happened and offers to try again; from the third failure in
    // a row it also says how to start again.
    const showFailure = (error) => {
        failures++;
        const message = error instanceof Error ? error.message : String(error);
        element(Selectors.failureMessage).textContent = failures >= 3 ? message + ' ' + root.dataset.reopen : message;
        results.hidden = true;
        element(Selectors.failure).hidden = false;
        element(Selectors.retry).focus();
    };
    const showUnavailable = () => {
        saved = null;
        results.hidden = false;
        element(Selectors.failure).hidden = true;
        results.replaceChildren(element(Selectors.unavailable).content.cloneNode(true));
    };
    // An error of an action the user took stays next to the controls, as an alert; a load that fails takes the place of its
    // content; a selection that is no longer available says so in place of the content.
    const fail = (error, load) => {
        if (error?.errorcode === 'unavailable' || error?.message === root.dataset.unavailable) {
            showUnavailable();
        } else if (load) {
            showFailure(error);
        } else {
            element(Selectors.error).textContent = error instanceof Error ? error.message : String(error);
            element(Selectors.error).hidden = false;
        }
    };
    // A load shows its skeleton at once for new content, or dims the content on show and draws the skeleton after the delay.
    const showLoading = (mode, shape) => {
        if (mode === 'quiet') {
            return;
        }
        results.setAttribute('aria-busy', 'true');
        if (mode === 'fresh') {
            showSkeleton(shape);
        } else {
            skeletonTimer = window.setTimeout(() => showSkeleton(shape), SKELETON_DELAY);
        }
    };
    const hideLoading = () => {
        window.clearTimeout(skeletonTimer);
        // A skeleton that no content replaced gives the content back.
        if (saved !== null) {
            results.innerHTML = saved;
            saved = null;
        }
        skeletonAt = 0;
        results.removeAttribute('aria-busy');
    };
    // The control that started an operation shows a spinner when the operation takes longer than the delay.
    const startProgress = (progress) => progress ? window.setTimeout(() => showWorking(progress, true), SKELETON_DELAY) : 0;
    const stopProgress = (progress, timer) => {
        window.clearTimeout(timer);
        if (progress) {
            showWorking(progress, false);
        }
    };
    // A control that was disabled while an operation ran lost the focus; it gets it back, so the keyboard stays there. A focus
    // that went to the page around the chooser, such as a dialogue of Moodle, stays there.
    const restoreFocus = (focused) => {
        const lost = !document.activeElement || document.activeElement === document.body;
        const away = !!window.frameElement && window.parent.document.activeElement !== window.frameElement;
        if (lost && !away && focused?.isConnected && !focused.disabled && focused !== document.body) {
            focused.focus();
        }
    };
    /**
     * Run one operation at a time and draw its state.
     * Loads may draw a skeleton at once (new content) or dim what is on show and draw the skeleton only when they take longer
     * than the delay (the same content again). Errors of an action the user took stay next to the controls, as an alert; a
     * load that fails takes the place of its content.
     * @param {Function} operation Operation.
     * @param {Object} settings Settings.
     * @param {boolean} settings.load Whether the operation loads content, so a failure takes the place of the content.
     * @param {string} settings.mode 'quiet', 'fresh' (skeleton at once) or 'reload' (dim, then skeleton after the delay).
     * @param {string} settings.shape Shape of the skeleton: 'browse' or 'review'.
     * @param {HTMLElement} [settings.progress] Control that started the operation; when the operation takes longer than the
     *     delay, it shows a spinner and says what it is doing.
     * @returns {Promise<void>}
     */
    const run = async(operation, {load = false, mode = 'quiet', shape = 'browse', progress = null} = {}) => {
        if (busy) {
            return;
        }
        busy = true;
        listing = load && mode !== 'quiet';
        const focused = document.activeElement;
        const progressTimer = startProgress(progress);
        element(Selectors.error).hidden = true;
        if (load) {
            lastLoad = () => run(operation, {load, mode, shape});
        }
        if (load || mode !== 'quiet') {
            results.hidden = false;
            element(Selectors.failure).hidden = true;
        }
        showLoading(mode, shape);
        sync();
        try {
            await operation();
            if (load) {
                failures = 0;
            }
        } catch (error) {
            fail(error, load);
        } finally {
            hideLoading();
            busy = false;
            listing = false;
            stopProgress(progress, progressTimer);
            sync();
            restoreFocus(focused);
            if (pendingSearch) {
                pendingSearch = false;
                void run(list, {load: true, mode: 'reload'});
            }
        }
    };
    // The selection the server has counted, which a refused change goes back to.
    const remember = () => {
        counted = {selected: [...selected], excluded: [...excluded], count, folderCounts};
    };
    const restore = () => {
        selected.clear();
        excluded.clear();
        counted.selected.forEach(source => selected.add(source));
        counted.excluded.forEach(source => excluded.add(source));
        count = counted.count;
        folderCounts = counted.folderCounts;
    };
    /**
     * Count a change of the selection on the server while the chooser stays in use.
     * The cards show the change at once and the count of the selection says it is counting when that takes longer than the
     * delay. Only the answer to the latest change is kept; if the server refuses it, as one past a limit, the selection goes
     * back to the last one it counted and the error stays next to the controls.
     * @returns {Promise<void>}
     */
    const recount = async() => {
        const ticket = ++tickets;
        const status = element(Selectors.selectionStatus);
        counting = ticket;
        element(Selectors.error).hidden = true;
        window.clearTimeout(countTimer);
        countTimer = startProgress(status);
        sync();
        try {
            const response = selected.size ? await request(scope, fields('inspect')) : {count: 0, counts: {}};
            if (ticket === counting) {
                count = response.count || 0;
                folderCounts = response.counts || {};
                remember();
            }
        } catch (error) {
            if (ticket === counting) {
                restore();
                fail(error, false);
            }
        } finally {
            if (ticket === counting) {
                counting = 0;
                stopProgress(status, countTimer);
                sync();
            }
        }
    };
    const navigate = (source) => run(async() => {
        const previousPath = path;
        path = source;
        page = 0;
        try {
            await list();
        } catch (error) {
            path = previousPath;
            throw error;
        }
    }, {load: true, mode: loadMode(source, 0)});
    const layout = (view) => {
        if (!['cards', 'list', 'tree'].includes(view)) {
            return;
        }
        // The first page of the cards and the list is the first step of the tree, so only Show more comes or goes. A list past
        // its first page starts again from it in the other way, as does one that does not start where the other way starts: the
        // tree starts above the open folder, and the cards and the list show the open folder.
        const crossing = paged() !== paged(view);
        const restart = crossing && (page > 0 || (!query && top !== (view === 'tree' ? treeTop() : here())));
        if (crossing && busy) {
            return;
        }
        root.dataset.layout = view;
        root.querySelectorAll(Selectors.layout).forEach(button => {
            const active = button.dataset.multipickerLayout === view;
            button.classList.toggle('active', active);
            button.setAttribute('aria-pressed', String(active));
        });
        if (restart) {
            page = 0;
            void run(list, {load: true, mode: loadMode(path, 0)});
            return;
        }
        if (crossing) {
            results.querySelector(':scope > ' + Selectors.more)?.remove();
            if (!paged() && pages.next) {
                results.append(moreButton());
            }
        }
        sync();
    };
    // Another page of the list: its skeleton at once unless it is kept, and the pager hidden while it loads; then the focus at
    // the top of the list and the new range announced.
    const goTo = (target) => run(async() => {
        const previousPage = page;
        page = target;
        try {
            await list({silent: true});
        } catch (error) {
            page = previousPage;
            throw error;
        }
        results.scrollTop = 0;
        results.focus();
        announce(range('showingrange'));
    }, {load: true, mode: loadMode(path, target)});
    // A branch that opens shows the skeleton of its children at once, where they will appear.
    const loadBranch = async(container, shape, before, load) => {
        const placeholder = skeleton(shape, 3);
        container.insertBefore(placeholder, before);
        container.setAttribute('aria-busy', 'true');
        try {
            return await load();
        } finally {
            placeholder.remove();
            container.removeAttribute('aria-busy');
        }
    };
    // The level of the tree a node is on, from 1 for the first level.
    const levelOf = (node) => {
        let level = 0;
        for (let inside = node; inside; inside = inside.parentElement?.closest(Selectors.children)) {
            level++;
        }
        return level;
    };
    const tree = (button, nextPage = 0) => {
        const node = button.closest(Selectors.node);
        const source = node.dataset.source;
        // Outside a search, a folder whose content would go past the last level of the tree slides the window down one level.
        if (!query && !nextPage && !node.querySelector(Selectors.children).dataset.loaded && levelOf(node) >= TREE_LEVELS) {
            return slide(node, source);
        }
        return expand(node, source, nextPage);
    };
    // The content of a folder of the tree goes inside it from the page asked for, with Show more when it goes on.
    const fill = async(node, source, nextPage) => {
        const children = node.querySelector(Selectors.children);
        children.querySelector(':scope > ' + Selectors.treePage)?.remove();
        const wasHidden = children.hidden;
        children.hidden = false;
        let response;
        try {
            response = await loadBranch(children, 'browse', null, () => listed(source, nextPage, '', true));
        } catch (error) {
            children.hidden = wasHidden;
            throw error;
        }
        children.insertAdjacentHTML('beforeend', response.html);
        registerChildren(children, source);
        void countFiles(children);
        if (response.next) {
            children.append(treeMore(nextPage + 1));
        }
        children.dataset.complete = String(!response.next);
        children.dataset.loaded = 'true';
        return response;
    };
    const expand = (node, source, nextPage) => run(async() => {
        const children = node.querySelector(Selectors.children);
        if (children.dataset.loaded && !nextPage) {
            children.hidden = !children.hidden;
        } else {
            await fill(node, source, nextPage);
        }
        node.querySelector(Selectors.open)?.setAttribute('aria-expanded', String(!children.hidden));
    }, {load: true});
    /**
     * Open a folder of the last level of the tree in its place and slide the window down one level.
     * The folder opens as any other and becomes the open one; then the first level gives way to the content of its folder on
     * the way down. Nothing is drawn again: the folder keeps its place on the screen and the tree slides aside by one level.
     * @param {HTMLElement} node Folder node.
     * @param {string} source Encoded folder.
     * @returns {Promise<void>}
     */
    const slide = (node, source) => run(async() => {
        const response = await fill(node, source, 0);
        node.querySelector(Selectors.open)?.setAttribute('aria-expanded', 'true');
        let first = node;
        while (first.parentElement.closest(Selectors.children)) {
            first = first.parentElement.closest(Selectors.node);
        }
        const lower = first.querySelector(':scope > ' + Selectors.children);
        const more = lower.querySelector(':scope > ' + Selectors.treePage);
        const shown = lower.querySelectorAll(':scope > .multipicker-items > ' + Selectors.node).length;
        const card = node.querySelector(':scope > .card');
        const before = card.getBoundingClientRect();
        results.replaceChildren(...lower.childNodes);
        more?.replaceWith(moreButton());
        page = more ? Number(more.dataset.multipickerTreepage) - 1 : Math.max(0, Math.ceil(shown / PAGE_SIZE) - 1);
        path = source;
        top = first.dataset.source;
        arrive(response, false);
        results.scrollTop += card.getBoundingClientRect().top - before.top;
        const after = card.getBoundingClientRect();
        const items = results.querySelector(':scope > .multipicker-items');
        if (items && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // The tree slides from where it was. A scrollbar does not come and go for the room it takes on its way: a side that
            // does not scroll yet is clipped until it ends.
            const clipped = [];
            if (results.scrollWidth <= results.clientWidth) {
                clipped.push('overflow-x');
            }
            if (results.scrollHeight <= results.clientHeight) {
                clipped.push('overflow-y');
            }
            clipped.forEach(side => results.style.setProperty(side, 'hidden'));
            const unclip = () => clipped.forEach(side => results.style.removeProperty(side));
            const from = `translate(${before.left - after.left}px, ${before.top - after.top}px)`;
            items.animate([{transform: from}, {transform: 'none'}], {duration: 200, easing: 'ease-out'}).finished
                .then(unclip).catch(unclip);
        }
    }, {load: true});
    /**
     * The files Import brings in: those of the review less those of the unchecked rows.
     * Each row carries the files it holds, so a change of the checks asks the server nothing. A row checked again inside an
     * unchecked folder brings its files back; the nearest unchecked or checked folder above a row says what it changes.
     * @returns {number} Files to import.
     */
    const importCount = () => {
        let total = importable;
        reviewChecks.forEach((left, key) => {
            const path = reviewPaths.get(key) ?? key.slice(7);
            let above = false;
            let length = -1;
            reviewChecks.forEach((state, other) => {
                if (other !== key && other.startsWith('folder:') && path.startsWith(other.slice(7)) && other.length > length) {
                    above = state;
                    length = other.length;
                }
            });
            if (left !== above) {
                total += (left ? -1 : 1) * (reviewFiles.get(key) || 0);
            }
        });
        return Math.max(0, total);
    };
    // The files of a row of the review that can be imported.
    const importableIn = (node) => Number(node.dataset.files || 0) - Number(node.dataset.missing || 0);
    // The methods of files not on show: the one chosen for them or above them, or those they were reviewed with.
    const unseenMethods = (rule, files, aliases) => {
        if (files <= 0) {
            return [];
        }
        if (rule && rule !== 'retained') {
            return [rule];
        }
        return [...(aliases > 0 ? ['reference'] : []), ...(files - aliases > 0 ? ['copy'] : [])];
    };
    /**
     * The import methods of the files of a row of the review, checked or not: a file has its own; a folder has those of the rows
     * it shows and, for a folder not open, those of its files.
     * @param {HTMLElement} node Review row.
     * @param {Map} known The methods of the rows already worked out.
     * @returns {Set<string>} copy, reference, both or none.
     */
    const rowMethods = (node, known) => {
        if (!known.has(node)) {
            const key = node.querySelector(':scope > ' + Selectors.reviewRow + ' ' + Selectors.reviewCheck).value;
            const path = node.dataset.path || '/';
            const files = importableIn(node);
            const aliases = Number(node.dataset.references || 0);
            const children = node.querySelector(':scope > ' + Selectors.reviewChildren);
            let methods;
            if (files <= 0) {
                methods = new Set();
            } else if (!children) {
                methods = new Set([methodOf(key, path)]);
            } else if (children.dataset.loaded) {
                methods = methodsIn(children, ruleFor(reviewTypes, key, path), files, aliases, known);
            } else {
                methods = new Set(unseenMethods(ruleFor(reviewTypes, key, path), files, aliases));
            }
            known.set(node, methods);
        }
        return known.get(node);
    };
    /**
     * The import methods of the files of a level of the review, checked or not: those of its rows on show and, from the files
     * and aliases the server counted in it, those of the rows not yet listed.
     * @param {HTMLElement} container The level: the results, or what a folder holds.
     * @param {string|undefined} rule The method chosen for the level or above it.
     * @param {number} files The files of the level that can be imported.
     * @param {number} aliases Those of them reviewed as aliases.
     * @param {Map} known The methods of the rows already worked out.
     * @returns {Set<string>} copy, reference, both or none.
     */
    const methodsIn = (container, rule, files, aliases, known) => {
        const methods = new Set();
        let listed = 0;
        let listedAliases = 0;
        container.querySelectorAll(':scope > ul > ' + Selectors.reviewNode).forEach(node => {
            listed += importableIn(node);
            listedAliases += Number(node.dataset.references || 0);
            rowMethods(node, known).forEach(method => methods.add(method));
        });
        if (container.querySelector(':scope > ' + Selectors.reviewPage)) {
            unseenMethods(rule, files - listed, aliases - listedAliases).forEach(method => methods.add(method));
        }
        return methods;
    };
    // The method of the selection and the sources that take the other one, as the server has them.
    const setMethods = (response) => {
        applied = {...applied, copymode: response.copymode || applied.copymode};
        switched.clear();
        (response.switched || []).forEach(source => switched.add(source));
    };
    // The rules of the review: the rows unchecked and those checked again inside them, and the methods chosen for the rows.
    const reviewRules = () => {
        const typed = (method) => [...reviewTypes].filter(([, value]) => value === method).map(([key]) => key);
        return {removed: [...reviewChecks].filter(([, value]) => value).map(([key]) => key),
            kept: [...reviewChecks].filter(([, value]) => !value).map(([key]) => key),
            aliased: typed('reference'), copied: typed('copy'), retained: typed('retained')};
    };
    /**
     * Leave out of the selection what is unchecked in the review and give its files the methods chosen for them, before the
     * review is left or imported. The server works out the files of the rows with the options the review was made with.
     * @returns {Promise<Object|null>} The review without the unchecked rows, or null when nothing changed.
     */
    const applyChecks = async() => {
        const rules = reviewRules();
        if (!rules.removed.length && !reviewTypes.size) {
            return null;
        }
        const response = await request(scope, {...fields('review'), preservefolders: applied.preserve ? 1 : 0, ...rules});
        excluded.clear();
        (response.excluded || []).forEach(source => excluded.add(source));
        setMethods(response);
        return response;
    };
    const applyReview = (response) => {
        reviewChecks.clear();
        reviewFiles.clear();
        reviewTypes.clear();
        reviewPaths.clear();
        approvedFile = response.file;
        count = response.count || 0;
        importable = response.importable || 0;
        reviewAliases = response.review?.references || 0;
        folderCounts = response.counts || {};
        setMethods(response);
        applied = {...applied, preserve: element(Selectors.preserve).checked};
        remember();
    };
    const setOptions = ({copymode, preserve}) => {
        root.querySelectorAll(Selectors.copyMode).forEach(radio => {
            radio.checked = radio.value === copymode;
        });
        element(Selectors.preserve).checked = preserve;
    };
    const search = () => {
        page = 0;
        if (busy) {
            pendingSearch = true;
        } else {
            void run(list, {load: true, mode: 'reload'});
        }
    };
    // Like the file picker of Moodle, the alias option is offered only when the owning control accepts references and there is
    // more than one way to import; otherwise the files are copied.
    const references = Math.floor((options()?.return_types || 0) / 4) % 2 === 1;
    element(Selectors.methods).hidden = !references;
    if (!references) {
        setOptions({copymode: 'copy', preserve: element(Selectors.preserve).checked});
    }
    return {
        load: () => run(list, {load: true, mode: 'fresh'}),
        retry: () => lastLoad?.(),
        toggle: (check) => {
            const branch = new Set([check.value]);
            if (check.checked) {
                selected.add(check.value);
                excluded.forEach(source => {
                    if (belongs(source, branch)) {
                        excluded.delete(source);
                    }
                });
            } else {
                selected.forEach(source => {
                    if (belongs(source, branch)) {
                        selected.delete(source);
                    }
                });
                if (belongs(check.value, selected)) {
                    excluded.add(check.value);
                }
                // Nothing under what was left out is chosen any more: its folders lose their number and their partial state at
                // once, not when the count comes back.
                folderCounts = Object.fromEntries(Object.entries(folderCounts).filter(([source]) => !belongs(source, branch)));
            }
            return recount();
        },
        clear: () => {
            selected.clear();
            excluded.clear();
            switched.clear();
            folderCounts = {};
            return recount();
        },
        // Everything in the open folder is chosen at once, and counted like any other change. Only the sources of a search are
        // asked for first, page by page; meanwhile the button says it is working.
        selectAll: async() => {
            if (busy) {
                return;
            }
            let sources = !query && listingSources ? listingSources : null;
            if (!sources) {
                await run(async() => {
                    const response = await request(scope, {action: 'selectall', path, query, draftid: options()?.itemid || 0});
                    sources = response.sources || [];
                }, {progress: element(Selectors.selectall)});
                if (!sources) {
                    return;
                }
            }
            if (new Set([...selected, ...sources]).size > 500) {
                fail(new Error(root.dataset.limit), false);
                return;
            }
            // The sources of a search stay where their results say, not in the open folder.
            sources.forEach(source => {
                selected.add(source);
                if (!query) {
                    parents.set(source, here());
                }
            });
            excluded.clear();
            await recount();
        },
        open: (button) => root.dataset.layout === 'tree' ? tree(button) : navigate(button.dataset.multipickerOpen),
        treePage: (button) => tree(button, Number(button.dataset.multipickerTreepage)),
        layout,
        search: (value) => {
            query = value;
            search();
        },
        clearSearch: () => {
            element(Selectors.query).value = '';
            query = '';
            search();
            element(Selectors.query).focus();
        },
        // Keeping the folders changes where the files go, so the review is made again with it, and its rows keep their checks
        // and methods wherever their files go; if it cannot be used, the options the review was made with come back.
        options: () => run(async() => {
            const previous = applied;
            try {
                // The server reads the rules in the review on show and names the unchecked rows of the new one.
                const response = await request(scope, {...fields('review'), ...reviewRules(), relayout: true});
                await paint(response.html);
                // Unchecked files that would take the name of another in the new review leave the selection instead.
                excluded.clear();
                (response.excluded || []).forEach(source => excluded.add(source));
                applyReview(response);
                (response.unchecked || []).forEach(({rule, path, files}) => {
                    reviewChecks.set(rule, true);
                    reviewPaths.set(rule, path);
                    reviewFiles.set(rule, files);
                });
            } catch (error) {
                setOptions(previous);
                throw error;
            }
        }, {mode: 'reload', shape: 'review'}),
        // What is unchecked leaves the selection, which goes back to the folder the user was browsing; with nothing left, the
        // selection starts again.
        reviewBack: () => run(async() => {
            const response = await applyChecks();
            if (response) {
                applyReview(response);
                if (!count) {
                    selected.clear();
                    excluded.clear();
                    switched.clear();
                    folderCounts = {};
                    remember();
                }
            }
            await list();
        }, {load: true, mode: 'fresh'}),
        crumb: (source) => navigate(source),
        paginate: (offset) => {
            const target = Math.min(pageCount() - 1, Math.max(0, page + offset));
            return target === page ? Promise.resolve() : goTo(target);
        },
        // The tree and a search go on below what is shown: the skeleton of the next nodes where they will appear.
        more: (button) => run(async() => {
            const requested = page + 1;
            const placeholder = skeleton('browse', 3);
            results.insertBefore(placeholder, button);
            let response;
            try {
                response = await listed(top, requested, query);
            } finally {
                placeholder.remove();
            }
            const nodes = appendNodes(results, response.html);
            page = requested;
            pages = {previous: true, next: !!response.next};
            register(response, results, top);
            void countFiles(results);
            if (!response.next) {
                button.remove();
                nodes[0]?.querySelector(Selectors.check)?.focus();
            }
            announce(text('shown', results.querySelectorAll(':scope > .multipicker-items > .multipicker-node').length));
        }),
        review: () => run(async() => {
            const response = await request(scope, fields('review'));
            await paint(response.html);
            review = true;
            applyReview(response);
            element(Selectors.title).focus();
            announce(text('toimport', importable));
        }, {mode: 'reload', shape: 'review'}),
        reviewToggle: (button) => run(async() => {
            const node = button.closest(Selectors.reviewNode);
            const children = node.querySelector(Selectors.reviewChildren);
            if (!children.dataset.loaded) {
                children.hidden = false;
                let response;
                try {
                    response = await loadBranch(children, 'review', null, () => request(scope, {action: 'reviewchildren',
                        path: node.dataset.path}));
                } catch (error) {
                    children.hidden = true;
                    throw error;
                }
                children.innerHTML = response.html || '';
                children.dataset.loaded = 'true';
            } else {
                children.hidden = !children.hidden;
            }
            button.setAttribute('aria-expanded', String(!children.hidden));
        }, {load: true}),
        reviewPage: (button) => run(async() => {
            const response = await loadBranch(button.parentElement, 'review', button, () => request(scope, {
                action: 'reviewchildren', path: button.dataset.path, page: Number(button.dataset.multipickerReviewpage)}));
            button.insertAdjacentHTML('beforebegin', response.html || '');
            button.remove();
        }, {load: true}),
        reviewCheck: (check) => {
            if (check.matches(Selectors.reviewGroup)) {
                const path = check.closest(Selectors.reviewNode).dataset.path || '/';
                reviewChecks.forEach((_state, key) => {
                    if ((reviewPaths.get(key) || key.slice(7)).startsWith(path)) {
                        reviewChecks.delete(key);
                    }
                });
            }
            // An unchecked row leaves the import; the files it holds say what Import brings in.
            const node = check.closest(Selectors.reviewNode);
            reviewChecks.set(check.value, !check.checked);
            reviewFiles.set(check.value, Math.max(0, Number(node.dataset.files || 0) - Number(node.dataset.missing || 0)));
            sync();
        },
        // The method chosen in the options goes to every file of the review, checked or not, in place of those chosen for its
        // rows. Nothing is asked of the server until the review is left or imported.
        retype: (method) => {
            reviewTypes.clear();
            reviewTypes.set('folder:/', method);
            sync();
        },
        // The button of a row gives the other method to its file, or to every file of its folder, checked or not, in place of
        // those chosen inside it; a folder with files of each takes copies first.
        rowMethod: (button) => {
            if (busy || button.disabled) {
                return;
            }
            const node = button.closest(Selectors.reviewNode);
            const key = node.querySelector(':scope > ' + Selectors.reviewRow + ' ' + Selectors.reviewCheck).value;
            const path = node.dataset.path || '/';
            const methods = rowMethods(node, new Map());
            if (node.dataset.kind === 'folder') {
                [...reviewTypes.keys()].forEach(other => {
                    if (other !== key && (reviewPaths.get(other) ?? other.slice(7)).startsWith(path)) {
                        reviewTypes.delete(other);
                    }
                });
            }
            reviewTypes.set(key, methods.size === 1 && methods.has('copy') ? 'reference' : 'copy');
            sync();
        },
        // Every row is checked again, also in the folders that are not open.
        reviewSelectAll: () => {
            reviewChecks.clear();
            reviewFiles.clear();
            sync();
        },
        // What is unchecked leaves the selection, and the review on show is the one approved. The file picker imports it while
        // Import shows that it is working, and the chooser waits for the end: the picker closes when the import succeeds, and
        // shows its error when it fails.
        "import": () => run(async() => {
            const checked = await applyChecks();
            if (checked) {
                await paint(checked.html || '');
                applyReview(checked);
            }
            const response = await request(scope, fields('approve'));
            approvedFile = response.file;
            const imported = deliver(approvedFile);
            if (!imported) {
                throw new Error(root.dataset.unavailable);
            }
            await imported;
        }, {progress: element(Selectors.import)}),
    };
};
