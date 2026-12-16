/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Shared selection state, lazy directory trees and native draft imports.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import type {Crumb, NativeFile, Response, ServiceError} from '../types';
import {PAGE_SIZE, pageCount, paged, range, renderFileTotals, renderPicker, rowMethods, text} from '../components/PickerView';
import Selectors from '../lib/selectors';
import {renderNodes, request} from '../services/api';
import {deliver, options} from '../services/native';

/** A skeleton that replaces content on show appears after this delay and, once shown, stays at least as long. */
const SKELETON_DELAY = 300;

/** The pages of a folder above the open one that the tree shows, at most, to reach the next folder of the way down. */
const ROUTE_PAGES = 10;

/** The pages of folders and searches kept while the chooser is open; the oldest give way. */
const LISTINGS = 100;

/** The levels the breadcrumb shows at most: a longer way shows its first level, an ellipsis and its last two levels. */
const CRUMBS = 4;

/** The levels of folders the tree shows at most: a deeper way shows its last levels only, a window that slides down with it. */
const TREE_LEVELS = 4;

/** A page of a folder or of a search, with whether its markup is the content of a folder opened in the tree. */
type Listing = Response & {nested: boolean};

/** How a load draws itself: not at all, a skeleton at once (new content), or dimmed and a skeleton after the delay (again). */
type LoadMode = 'quiet' | 'fresh' | 'reload';

/** The shape of a skeleton: browsing nodes or review rows. */
type Shape = 'browse' | 'review';

/** A selection the server has counted. */
interface Counted {
    selected: string[];
    excluded: string[];
    count: number;
    folderCounts: Record<string, number>;
}

interface RunSettings {
    /** Whether the operation loads content, so a failure takes the place of the content. */
    load?: boolean;
    mode?: LoadMode;
    shape?: Shape;
    /** Control that started the operation; when it takes longer than the delay, it shows a spinner and says what it does. */
    progress?: HTMLElement | null;
}

/**
 * Create actions for one embedded chooser.
 * @param {HTMLElement} root Chooser root.
 * @returns {Object} Scoped actions.
 */
export const createActions = (root: HTMLElement) => {
    const selected = new Set<string>();
    const excluded = new Set<string>();
    const parents = new Map<string, string>();
    let listingSources: string[] | null | undefined;
    let folderCounts: Record<string, number> = {};
    const reviewChecks = new Map<string, boolean>();
    const reviewPaths = new Map<string, string>();
    // The files each unchecked or checked again row of the review holds, to say what Import brings in.
    const reviewFiles = new Map<string, number>();
    // The sources imported with the other method than the selection, and the aliases of the whole review.
    const switched = new Set<string>();
    let reviewAliases = 0;
    // The methods chosen in the review and not yet sent, by review rule: copy, reference, or retained for the rows that keep the
    // method they had.
    const reviewTypes = new Map<string, string>();
    const scope = root.dataset.scope!;
    const element = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    const results = element(Selectors.results);
    let path = '';
    // The way down to the open folder, as its breadcrumb names it; the folder the chooser opened in; and the folder whose
    // nodes are the first level of the results.
    let route: Crumb[] = [];
    let home: string | null = null;
    let top = '';
    const listings = new Map<string, Listing>();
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
    let approvedFile: NativeFile | undefined;
    let applied = {copymode: 'copy', preserve: true};
    let lastLoad: (() => Promise<void>) | undefined;
    let failures = 0;
    let skeletonAt = 0;
    let skeletonTimer: number | undefined;
    let saved: string | null = null;
    // The selection is counted on the server without holding the chooser: the latest change has a ticket, and the last
    // selection the server counted is kept, so a change it refuses gives way to it.
    let tickets = 0;
    let counting = 0;
    let countTimer = 0;
    let counted: Counted = {selected: [], excluded: [], count: 0, folderCounts: {}};
    // The files inside the folders on show, counted once each.
    const fileTotals = new Map<string, number>();
    const totalsAsked = new Set<string>();
    // The tree and a search go on below what is shown.
    const moreButton = () => {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'btn btn-sm btn-link';
        more.dataset.multipickerMore = '';
        more.textContent = root.dataset.showmore!;
        return more;
    };
    // A control that is working shows a small spinner and says what it is doing in place of its usual text.
    const showWorking = (target: HTMLElement, on: boolean) => {
        target.querySelectorAll<HTMLElement>(Selectors.spinner + ',' + Selectors.working).forEach(node => {
            node.hidden = !on;
        });
        target.querySelectorAll<HTMLElement>(Selectors.idle).forEach(node => {
            node.hidden = on;
        });
    };
    const announce = (message: string) => {
        const region = element(Selectors.announce);
        region.textContent = '';
        window.setTimeout(() => {
            region.textContent = message;
        }, 50);
    };
    const belongs = (source: string, nodes: Set<string>): boolean => {
        for (let depth = 0; source && depth < 100; depth++) {
            if (nodes.has(source)) {
                return true;
            }
            source = parents.get(source) || '';
        }
        return false;
    };
    // The shapes of what is loading, cloned from the templates of the shell: browsing nodes or review rows.
    const skeleton = (shape: Shape, size: number) => {
        const template = element<HTMLTemplateElement>(Selectors.skeleton(shape));
        const container = document.createElement(shape === 'review' ? 'ul' : 'div');
        container.className = shape === 'review' ? 'multipicker-skeleton multipicker-reviewskeleton'
            : 'multipicker-items multipicker-skeleton';
        container.setAttribute('aria-hidden', 'true');
        for (let index = 0; index < size; index++) {
            container.append(template.content.cloneNode(true));
        }
        return container;
    };
    const showSkeleton = (shape: Shape) => {
        if (saved === null) {
            saved = results.innerHTML;
        }
        const size = shape === 'browse' && root.dataset.layout === 'cards' ? 6 : 8;
        results.replaceChildren(skeleton(shape, size));
        skeletonAt = Date.now();
    };
    // Content replaces a skeleton only after the skeleton has been on show for the delay, so it never flashes.
    const paint = async(html: string) => {
        window.clearTimeout(skeletonTimer);
        const wait = skeletonAt ? SKELETON_DELAY - (Date.now() - skeletonAt) : 0;
        if (wait > 0) {
            await new Promise(resolve => window.setTimeout(resolve, wait));
        }
        skeletonAt = 0;
        saved = null;
        results.innerHTML = html;
    };
    const sync = () => renderPicker(root, {selected, excluded, parents, folderCounts, reviewChecks, reviewPaths, reviewFiles,
        reviewTypes, copymode: applied.copymode, switched, reviewAliases, references, count, importable, review, busy,
        counting: !!counting, listing, query, page, total});
    // Once nodes are on show, the folders whose files are counted get their number, asked a page at a time without holding the
    // chooser. A folder is asked once; one that cannot be counted keeps no number, as do all when the request fails, since the
    // numbers only describe the folders.
    const countFiles = async(container: HTMLElement) => {
        renderFileTotals(root, container, fileTotals);
        const sources = [...new Set([...container.querySelectorAll<HTMLElement>(Selectors.files)]
            .map(files => files.dataset.multipickerFiles!))].filter(source => !totalsAsked.has(source));
        for (let start = 0; start < sources.length; start += PAGE_SIZE) {
            const chunk = sources.slice(start, start + PAGE_SIZE);
            chunk.forEach(source => totalsAsked.add(source));
            try {
                const response = await request(scope, {action: 'counts', sources: chunk});
                response.totals!.forEach(({source, count}) => fileTotals.set(source, count));
            } catch {
                chunk.forEach(source => totalsAsked.delete(source));
                return;
            }
            renderFileTotals(root, root, fileTotals);
        }
    };
    const fields = (action: string) => {
        const native = options();
        if (!native || native.env !== 'filemanager') {
            throw new Error(root.dataset.unavailable);
        }
        return {action, sources: [...selected], excluded: [...excluded], draftid: native.itemid || 0,
            maxfiles: native.maxfiles ?? 1, basepath: native.savepath || '/',
            copymode: applied.copymode, switched: [...switched],
            preservefolders: element<HTMLInputElement>(Selectors.preserve).checked ? 1 : 0};
    };
    const registerChildren = (container: HTMLElement, source: string) => {
        container.querySelectorAll<HTMLInputElement>(':scope > .multipicker-items > .multipicker-node > .card ' +
            Selectors.check).forEach(check => parents.set(check.value, source));
    };
    // The nodes of a folder are in it. The files a search finds are where the server says, wherever the search was made, so
    // a file inside a chosen folder shows as chosen.
    const register = (response: Response, container: HTMLElement, folder: string) => {
        if (response.ancestry) {
            response.ancestry.forEach(link => parents.set(link.source, link.parent));
        } else {
            registerChildren(container, folder);
        }
    };
    // The way up is the breadcrumb: every folder above the open one is a button that opens it; the open folder is the
    // current item, and the full route the title of the bar. A way longer than CRUMBS levels leaves out the levels between
    // its first one and its last two, which an ellipsis stands for.
    const locate = (response: Response) => {
        const location = element(Selectors.location);
        const way = response.crumbs?.length ? response.crumbs
            : [{name: response.location || '', path: ''}].filter(crumb => crumb.name);
        const crumbs: (Crumb | null)[] = way.length > CRUMBS ? [way[0], null, ...way.slice(2 - CRUMBS)] : way;
        location.title = response.location || '';
        location.querySelector('.breadcrumb')!.replaceChildren(...crumbs.map((crumb, index) => {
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
    const listingKey = (folder: string, from: number, terms: string) => JSON.stringify([terms ? '' : folder, from, terms]);
    /**
     * One page of a folder or of a search.
     * The pages already listed are kept while the chooser is open, so going back to a folder, or opening the tree above it,
     * asks the server nothing again. A folder is kept by the path it was asked for and by the last folder of its way, which
     * name the folder the chooser opens in alike.
     * @param source Encoded folder.
     * @param from Zero-based page.
     * @param terms Search terms.
     * @param nested Whether the nodes are the content of a folder opened in the tree.
     * @returns Response, with the markup of its nodes.
     */
    const listed = async(source: string, from: number, terms = '', nested = false): Promise<Listing> => {
        const key = (folder: string) => listingKey(folder, from, terms);
        let response = listings.get(key(source));
        if (!response) {
            const fresh: Listing = {...await request(scope, {action: 'list', path: source, page: from, query: terms,
                draftid: options()?.itemid || 0, nested}), nested};
            const way = terms ? [] : fresh.crumbs || [];
            [source, way.length ? way[way.length - 1].path : source].forEach(folder => listings.set(key(folder), fresh));
            [...listings.keys()].slice(0, Math.max(0, listings.size - LISTINGS)).forEach(old => listings.delete(old));
            response = fresh;
        }
        return response.nested === nested ? response
            : {...response, nested, html: await renderNodes(response.cards || [], terms, nested)};
    };
    // The open folder, as its breadcrumb names it: the folder the chooser opens in is asked for as the empty path.
    const here = () => route.length ? route[route.length - 1].path : path;
    // The tree starts at the folder the chooser opened in when the open folder is inside it, and at the top of the way
    // otherwise, so the folders above the open one are on show. A way of more than TREE_LEVELS folders starts lower down, so
    // the tree shows the last TREE_LEVELS levels of it.
    const wayDown = (way: string[], open = path) => {
        const start = way.indexOf(home ?? (open === '' ? way[way.length - 1] : ''));
        return way.slice(Math.max(0, start)).slice(-TREE_LEVELS);
    };
    const treeTop = () => wayDown(route.map(crumb => crumb.path))[0] ?? path;
    /**
     * How a load of a folder in the view on show draws itself.
     * A load that asks the server puts the skeleton in place of the content at once. One whose pages are all kept asks it
     * nothing and draws the folder at once: it draws the skeleton only if it takes longer than the delay, as a reload does.
     * @param source Encoded folder.
     * @param from Zero-based page.
     * @returns 'fresh' or 'reload'.
     */
    const loadMode = (source: string, from: number): LoadMode => {
        const known = listings.get(listingKey(source, from, query));
        if (!known || query || root.dataset.layout !== 'tree') {
            return known ? 'reload' : 'fresh';
        }
        // The tree also shows the first page of each folder of the way down to the folder.
        const way = (known.crumbs || []).map(crumb => crumb.path);
        const steps = way.length ? wayDown(way, source) : [source];
        return steps.every(step => listings.has(listingKey(step, 0, ''))) ? 'reload' : 'fresh';
    };
    const nodeOf = (container: HTMLElement, source: string) => [...container.querySelectorAll<HTMLElement>(
        ':scope > .multipicker-items > ' + Selectors.node)].find(node => node.dataset.source === source);
    // Another page goes on below the nodes on show.
    const appendNodes = (container: HTMLElement, html: string) => {
        const holder = document.createElement('div');
        holder.innerHTML = html;
        const nodes = [...(holder.querySelector('.multipicker-items')?.children || [])];
        container.querySelector(':scope > .multipicker-items')?.append(...nodes);
        return nodes;
    };
    // A folder opened in the tree goes on with Show more from its next page.
    const treeMore = (nextPage: number) => {
        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'btn btn-sm btn-link';
        more.dataset.multipickerTreepage = String(nextPage);
        more.textContent = root.dataset.showmore!;
        return more;
    };
    // What the listing of the open folder brings besides its nodes: the way to it, the breadcrumb and the paging.
    const arrive = (response: Response, silent: boolean) => {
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
            announce(text(root, 'shown', (response.cards || []).length));
        }
    };
    const listPage = async({silent = false}: {silent?: boolean} = {}) => {
        const requestedQuery = query;
        const response = await listed(path, page, query);
        if (requestedQuery !== query) {
            pendingSearch = true;
            return;
        }
        await paint(response.html!);
        if (!paged(root, query) && response.next) {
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
     * @param settings Settings.
     * @param settings.silent Whether the number of nodes shown is not announced.
     */
    const listTree = async({silent = false}: {silent?: boolean} = {}) => {
        const opened = await listed(path, 0);
        const way = (opened.crumbs || []).map(crumb => crumb.path);
        const steps = way.length ? wayDown(way) : [path];
        const last = steps.length - 1;
        // The open folder is asked for as it was opened; the folders above it by their way.
        const at = (index: number) => index === last ? path : steps[index];
        const levels = await Promise.all(steps.map((_source, index) => listed(at(index), 0, '', index > 0)));
        type Grown = {holder: HTMLElement; firstPage: number; first: number} | {restart: number};
        const grow = async(first: number): Promise<Grown> => {
            const holder = document.createElement('div');
            holder.innerHTML = (await listed(at(first), 0)).html!;
            let container: HTMLElement = holder;
            let firstPage = 0;
            for (let index = first + 1; index <= steps.length; index++) {
                const above = index - 1;
                let response = levels[above];
                let shown = 0;
                // The folder above shows its pages up to the one with the next folder of the way.
                let node = index <= last ? nodeOf(container, steps[index]) : undefined;
                for (let more = index <= last && !node; more && response.next && shown < ROUTE_PAGES - 1; more = !node) {
                    shown++;
                    response = await listed(at(above), shown, '', above > first);
                    appendNodes(container, response.html!);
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
                const children = node.querySelector<HTMLElement>(Selectors.children)!;
                children.innerHTML = levels[index].html!;
                children.hidden = false;
                children.dataset.loaded = 'true';
                node.querySelector(Selectors.open)?.setAttribute('aria-expanded', 'true');
                container = children;
            }
            return {holder, firstPage, first};
        };
        let built = await grow(0);
        while ('restart' in built) {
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
        results.querySelectorAll<HTMLElement>(Selectors.children + '[data-loaded]').forEach(children =>
            registerChildren(children, children.closest<HTMLElement>(Selectors.node)!.dataset.source!));
        arrive(opened, silent);
        void countFiles(results);
        // The open folder comes into view when the folders above it leave it out of sight.
        results.scrollTop = 0;
        const card = [...results.querySelectorAll<HTMLElement>(Selectors.node)].find(node => node.dataset.source === steps[last])
            ?.querySelector(':scope > .card');
        if (card && card.getBoundingClientRect().bottom > results.getBoundingClientRect().bottom) {
            results.scrollTop = card.getBoundingClientRect().top - results.getBoundingClientRect().top - 8;
        }
    };
    // The tree shows the open folder inside the folders above it; the cards, the list and a search show one page.
    const list = (settings: {silent?: boolean} = {}) =>
        root.dataset.layout === 'tree' && !query ? listTree(settings) : listPage(settings);
    // A load that fails takes the place of the content, says what happened and offers to try again; from the third failure in
    // a row it also says how to start again.
    const showFailure = (error: unknown) => {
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
        results.replaceChildren(element<HTMLTemplateElement>(Selectors.unavailable).content.cloneNode(true));
    };
    // An error of an action the user took stays next to the controls, as an alert; a load that fails takes the place of its
    // content; a selection that is no longer available says so in place of the content.
    const fail = (error: unknown, load: boolean) => {
        const failure = error as ServiceError | undefined;
        if (failure?.errorcode === 'unavailable' || failure?.message === root.dataset.unavailable) {
            showUnavailable();
        } else if (load) {
            showFailure(error);
        } else {
            element(Selectors.error).textContent = error instanceof Error ? error.message : String(error);
            element(Selectors.error).hidden = false;
        }
    };
    // A load shows its skeleton at once for new content, or dims the content on show and draws the skeleton after the delay.
    const showLoading = (mode: LoadMode, shape: Shape) => {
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
    const startProgress = (progress: HTMLElement | null) =>
        progress ? window.setTimeout(() => showWorking(progress, true), SKELETON_DELAY) : 0;
    const stopProgress = (progress: HTMLElement | null, timer: number) => {
        window.clearTimeout(timer);
        if (progress) {
            showWorking(progress, false);
        }
    };
    // A control that was disabled while an operation ran lost the focus; it gets it back, so the keyboard stays there.
    // A focus that went to the page around the chooser, such as a dialogue of Moodle, stays there.
    const restoreFocus = (focused: Element | null) => {
        const lost = !document.activeElement || document.activeElement === document.body;
        const away = !!window.frameElement && window.parent.document.activeElement !== window.frameElement;
        if (lost && !away && focused instanceof HTMLElement && focused.isConnected && !(focused as HTMLButtonElement).disabled
                && focused !== document.body) {
            focused.focus();
        }
    };
    /**
     * Run one operation at a time and draw its state.
     * Loads may draw a skeleton at once (new content) or dim what is on show and draw the skeleton only when they take longer
     * than the delay (the same content again). Errors of an action the user took stay next to the controls, as an alert; a
     * load that fails takes the place of its content.
     * @param operation Operation.
     * @param settings Settings.
     * @returns Nothing.
     */
    const run = async(operation: () => Promise<void>,
            {load = false, mode = 'quiet', shape = 'browse', progress = null}: RunSettings = {}): Promise<void> => {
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
     * @returns Nothing.
     */
    const recount = async(): Promise<void> => {
        const ticket = ++tickets;
        const status = element(Selectors.selectionStatus);
        counting = ticket;
        element(Selectors.error).hidden = true;
        window.clearTimeout(countTimer);
        countTimer = startProgress(status);
        sync();
        try {
            const response: Response = selected.size ? await request(scope, fields('inspect')) : {count: 0, counts: {}};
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
    const navigate = (source: string) => run(async() => {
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
    const layout = (view: string) => {
        if (!['cards', 'list', 'tree'].includes(view)) {
            return;
        }
        // The first page of the cards and the list is the first step of the tree, so only Show more comes or goes. A list past
        // its first page starts again from it in the other way, as does one that does not start where the other way starts: the
        // tree starts above the open folder, and the cards and the list show the open folder.
        const crossing = paged(root, query) !== paged(root, query, view);
        const restart = crossing && (page > 0 || (!query && top !== (view === 'tree' ? treeTop() : here())));
        if (crossing && busy) {
            return;
        }
        root.dataset.layout = view;
        root.querySelectorAll<HTMLButtonElement>(Selectors.layout).forEach(button => {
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
            if (!paged(root, query) && pages.next) {
                results.append(moreButton());
            }
        }
        sync();
    };
    // Another page of the list: its skeleton at once unless it is kept, and the pager hidden while it loads; then the focus at
    // the top of the list and the new range announced.
    const goTo = (target: number) => run(async() => {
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
        announce(range(root, 'showingrange', page, total));
    }, {load: true, mode: loadMode(path, target)});
    // A branch that opens shows the skeleton of its children at once, where they will appear.
    const loadBranch = async(container: HTMLElement, shape: Shape, before: Element | null,
            load: () => Promise<Response>): Promise<Response> => {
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
    const levelOf = (node: HTMLElement) => {
        let level = 0;
        for (let inside: Element | null | undefined = node; inside; inside = inside.parentElement?.closest(Selectors.children)) {
            level++;
        }
        return level;
    };
    const tree = (button: HTMLElement, nextPage = 0) => {
        const node = button.closest<HTMLElement>(Selectors.node)!;
        const source = node.dataset.source!;
        // Outside a search, a folder whose content would go past the last level of the tree slides the window down one level.
        if (!query && !nextPage && !node.querySelector<HTMLElement>(Selectors.children)!.dataset.loaded
            && levelOf(node) >= TREE_LEVELS) {
            return slide(node, source);
        }
        return expand(node, source, nextPage);
    };
    // The content of a folder of the tree goes inside it from the page asked for, with Show more when it goes on.
    const fill = async(node: HTMLElement, source: string, nextPage: number): Promise<Response> => {
        const children = node.querySelector<HTMLElement>(Selectors.children)!;
        children.querySelector(':scope > ' + Selectors.treePage)?.remove();
        const wasHidden = children.hidden;
        children.hidden = false;
        let response: Response;
        try {
            response = await loadBranch(children, 'browse', null, () => listed(source, nextPage, '', true));
        } catch (error) {
            children.hidden = wasHidden;
            throw error;
        }
        children.insertAdjacentHTML('beforeend', response.html!);
        registerChildren(children, source);
        void countFiles(children);
        if (response.next) {
            children.append(treeMore(nextPage + 1));
        }
        children.dataset.complete = String(!response.next);
        children.dataset.loaded = 'true';
        return response;
    };
    const expand = (node: HTMLElement, source: string, nextPage: number) => run(async() => {
        const children = node.querySelector<HTMLElement>(Selectors.children)!;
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
     * @param node Folder node.
     * @param source Encoded folder.
     */
    const slide = (node: HTMLElement, source: string) => run(async() => {
        const response = await fill(node, source, 0);
        node.querySelector(Selectors.open)?.setAttribute('aria-expanded', 'true');
        let first = node;
        while (first.parentElement!.closest(Selectors.children)) {
            first = first.parentElement!.closest<HTMLElement>(Selectors.node)!;
        }
        const lower = first.querySelector<HTMLElement>(':scope > ' + Selectors.children)!;
        const more = lower.querySelector<HTMLElement>(':scope > ' + Selectors.treePage);
        const shown = lower.querySelectorAll(':scope > .multipicker-items > ' + Selectors.node).length;
        const card = node.querySelector<HTMLElement>(':scope > .card')!;
        const before = card.getBoundingClientRect();
        results.replaceChildren(...lower.childNodes);
        more?.replaceWith(moreButton());
        page = more ? Number(more.dataset.multipickerTreepage) - 1 : Math.max(0, Math.ceil(shown / PAGE_SIZE) - 1);
        path = source;
        top = first.dataset.source!;
        arrive(response, false);
        results.scrollTop += card.getBoundingClientRect().top - before.top;
        const after = card.getBoundingClientRect();
        const items = results.querySelector<HTMLElement>(':scope > .multipicker-items');
        if (items && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            // The tree slides from where it was. A scrollbar does not come and go for the room it takes on its way: a side that
            // does not scroll yet is clipped until it ends.
            const clipped: string[] = [];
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
    // The method of the selection and the sources that take the other one, as the server has them.
    const setMethods = (response: Response) => {
        applied = {...applied, copymode: response.copymode || applied.copymode};
        switched.clear();
        (response.switched || []).forEach(source => switched.add(source));
    };
    // The rules of the review: the rows unchecked and those checked again inside them, and the methods chosen for the rows.
    const reviewRules = () => {
        const typed = (method: string) => [...reviewTypes].filter(([, value]) => value === method).map(([key]) => key);
        return {removed: [...reviewChecks].filter(([, value]) => value).map(([key]) => key),
            kept: [...reviewChecks].filter(([, value]) => !value).map(([key]) => key),
            aliased: typed('reference'), copied: typed('copy'), retained: typed('retained')};
    };
    /**
     * Leave out of the selection what is unchecked in the review and give its files the methods chosen for them, before the
     * review is left or imported. The server works out the files of the rows with the options the review was made with.
     * @returns The review without the unchecked rows, or null when nothing changed.
     */
    const applyChecks = async(): Promise<Response | null> => {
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
    const applyReview = (response: Response) => {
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
        applied = {...applied, preserve: element<HTMLInputElement>(Selectors.preserve).checked};
        remember();
    };
    const setOptions = ({copymode, preserve}: {copymode: string; preserve: boolean}) => {
        root.querySelectorAll<HTMLInputElement>(Selectors.copyMode).forEach(radio => {
            radio.checked = radio.value === copymode;
        });
        element<HTMLInputElement>(Selectors.preserve).checked = preserve;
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
        setOptions({copymode: 'copy', preserve: element<HTMLInputElement>(Selectors.preserve).checked});
    }
    return {
        load: () => run(list, {load: true, mode: 'fresh'}),
        retry: () => lastLoad?.(),
        toggle: (check: HTMLInputElement) => {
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
        selectAll: async(): Promise<void> => {
            if (busy) {
                return;
            }
            let sources: string[] | null = !query && listingSources ? listingSources : null;
            if (!sources) {
                await run(async() => {
                    const response = await request(scope, {action: 'selectall', path, query, draftid: options()?.itemid || 0});
                    sources = response.sources || [];
                }, {progress: element(Selectors.selectall)});
            }
            if (!sources) {
                return;
            }
            const chosen: string[] = sources;
            if (new Set([...selected, ...chosen]).size > 500) {
                fail(new Error(root.dataset.limit), false);
                return;
            }
            // The sources of a search stay where their results say, not in the open folder.
            chosen.forEach(source => {
                selected.add(source);
                if (!query) {
                    parents.set(source, here());
                }
            });
            excluded.clear();
            await recount();
        },
        open: (button: HTMLButtonElement) =>
            root.dataset.layout === 'tree' ? tree(button) : navigate(button.dataset.multipickerOpen!),
        treePage: (button: HTMLButtonElement) => tree(button, Number(button.dataset.multipickerTreepage)),
        layout,
        search: (value: string) => {
            query = value;
            search();
        },
        clearSearch: () => {
            element<HTMLInputElement>(Selectors.query).value = '';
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
                await paint(response.html!);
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
        crumb: (source: string) => navigate(source),
        paginate: (offset: number) => {
            const target = Math.min(pageCount(total) - 1, Math.max(0, page + offset));
            return target === page ? Promise.resolve() : goTo(target);
        },
        // The tree and a search go on below what is shown: the skeleton of the next nodes where they will appear.
        more: (button: HTMLButtonElement) => run(async() => {
            const requested = page + 1;
            const placeholder = skeleton('browse', 3);
            results.insertBefore(placeholder, button);
            let response: Response;
            try {
                response = await listed(top, requested, query);
            } finally {
                placeholder.remove();
            }
            const nodes = appendNodes(results, response.html!);
            page = requested;
            pages = {previous: true, next: !!response.next};
            register(response, results, top);
            void countFiles(results);
            if (!response.next) {
                button.remove();
                nodes[0]?.querySelector<HTMLInputElement>(Selectors.check)?.focus();
            }
            announce(text(root, 'shown', results.querySelectorAll(':scope > .multipicker-items > .multipicker-node').length));
        }),
        review: () => run(async() => {
            const response = await request(scope, fields('review'));
            await paint(response.html!);
            review = true;
            applyReview(response);
            element(Selectors.title).focus();
            announce(text(root, 'toimport', importable));
        }, {mode: 'reload', shape: 'review'}),
        reviewToggle: (button: HTMLButtonElement) => run(async() => {
            const node = button.closest<HTMLElement>(Selectors.reviewNode)!;
            const children = node.querySelector<HTMLElement>(Selectors.reviewChildren)!;
            if (!children.dataset.loaded) {
                children.hidden = false;
                let response: Response;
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
        reviewPage: (button: HTMLElement) => run(async() => {
            const response = await loadBranch(button.parentElement!, 'review', button, () => request(scope, {
                action: 'reviewchildren', path: button.dataset.path, page: Number(button.dataset.multipickerReviewpage)}));
            button.insertAdjacentHTML('beforebegin', response.html || '');
            button.remove();
        }, {load: true}),
        reviewCheck: (check: HTMLInputElement) => {
            if (check.matches(Selectors.reviewGroup)) {
                const reviewed = check.closest<HTMLElement>(Selectors.reviewNode)!.dataset.path || '/';
                reviewChecks.forEach((_state, key) => {
                    if ((reviewPaths.get(key) || key.slice(7)).startsWith(reviewed)) {
                        reviewChecks.delete(key);
                    }
                });
            }
            // An unchecked row leaves the import; the files it holds say what Import brings in.
            const node = check.closest<HTMLElement>(Selectors.reviewNode)!;
            reviewChecks.set(check.value, !check.checked);
            reviewFiles.set(check.value, Math.max(0, Number(node.dataset.files || 0) - Number(node.dataset.missing || 0)));
            sync();
        },
        // The method chosen in the options goes to every file of the review, checked or not, in place of those chosen for its
        // rows. Nothing is asked of the server until the review is left or imported.
        retype: (method: string) => {
            reviewTypes.clear();
            reviewTypes.set('folder:/', method);
            sync();
        },
        // The button of a row gives the other method to its file, or to every file of its folder, checked or not, in place of
        // those chosen inside it; a folder with files of each takes copies first.
        rowMethod: (button: HTMLButtonElement) => {
            if (busy || button.disabled) {
                return;
            }
            const node = button.closest<HTMLElement>(Selectors.reviewNode)!;
            const key = node.querySelector<HTMLInputElement>(`:scope > ${Selectors.reviewRow} ${Selectors.reviewCheck}`)!.value;
            const path = node.dataset.path || '/';
            const methods = rowMethods({reviewTypes, copymode: applied.copymode, switched}, node, new Map());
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
            const imported = deliver(approvedFile!);
            if (!imported) {
                throw new Error(root.dataset.unavailable);
            }
            await imported;
        }, {progress: element(Selectors.import)}),
    };
};
