/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Shared selection state, lazy directory trees and native draft imports.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import type {NativeWindow, NativeFile, Response, ServiceError} from '../types';
import {pageCount, paged, range, renderPicker, text} from '../components/PickerView';
import Selectors from '../lib/selectors';
import {request} from '../services/api';
import {options} from '../services/native';

/** A skeleton that replaces content on show appears after this delay and, once shown, stays at least as long. */
const SKELETON_DELAY = 300;

/** How a load draws itself: not at all, a skeleton at once (new content), or dimmed and a skeleton after the delay (again). */
type LoadMode = 'quiet' | 'fresh' | 'reload';

/** The shape of a skeleton: browsing nodes or review rows. */
type Shape = 'browse' | 'review';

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
    const scope = root.dataset.scope!;
    const element = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
    const results = element(Selectors.results);
    let path = '';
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
    const sync = () => renderPicker(root, {selected, excluded, parents, folderCounts, reviewChecks, reviewPaths, count,
        importable, review, busy, listing, query, page, total});
    const copyMode = () => element<HTMLInputElement>(Selectors.copyModeChecked)?.value || 'copy';
    const fields = (action: string) => {
        const native = options();
        if (!native || native.env !== 'filemanager') {
            throw new Error(root.dataset.unavailable);
        }
        return {action, sources: [...selected], excluded: [...excluded], draftid: native.itemid || 0,
            maxfiles: native.maxfiles ?? 1, basepath: native.savepath || '/',
            copymode: copyMode(),
            preservefolders: element<HTMLInputElement>(Selectors.preserve).checked ? 1 : 0};
    };
    const registerChildren = (container: HTMLElement, source: string) => {
        container.querySelectorAll<HTMLInputElement>(':scope > .multipicker-items > .multipicker-node > .card ' +
            Selectors.check).forEach(check => parents.set(check.value, source));
    };
    // The way up is the breadcrumb: every folder above the open one is a button that opens it; the open folder is the
    // current item, and the full route the title of the bar.
    const locate = (response: Response) => {
        const location = element(Selectors.location);
        const crumbs = response.crumbs?.length ? response.crumbs
            : [{name: response.location || '', path: ''}].filter(crumb => crumb.name);
        location.title = response.location || '';
        location.querySelector('.breadcrumb')!.replaceChildren(...crumbs.map((crumb, index) => {
            const item = document.createElement('li');
            item.className = 'breadcrumb-item';
            if (index === crumbs.length - 1) {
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
    const list = async({silent = false}: {silent?: boolean} = {}) => {
        const requestedQuery = query;
        const response = await request(scope, {action: 'list', path, page, query, draftid: options()?.itemid || 0});
        if (requestedQuery !== query) {
            pendingSearch = true;
            return;
        }
        await paint(response.html!);
        if (!paged(root, query) && response.next) {
            results.append(moreButton());
        }
        listingSources = response.sources;
        registerChildren(results, path);
        pages = {previous: !!response.previous, next: !!response.next};
        total = Math.max(0, response.total ?? 0);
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
    const restoreFocus = (focused: Element | null) => {
        const lost = !document.activeElement || document.activeElement === document.body;
        if (lost && focused instanceof HTMLElement && focused.isConnected && !(focused as HTMLButtonElement).disabled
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
    const inspect = async() => {
        const response = selected.size ? await request(scope, fields('inspect')) : {count: 0, counts: {}};
        count = response.count || 0;
        folderCounts = response.counts || {};
    };
    // A change of the selection is counted on the server; while it counts, the count of the selection says so.
    const changeSelection = (mutate: () => void) => run(async() => {
        const oldSelection = [...selected];
        const oldExclusions = [...excluded];
        mutate();
        sync();
        try {
            await inspect();
        } catch (error) {
            selected.clear();
            excluded.clear();
            oldSelection.forEach(source => selected.add(source));
            oldExclusions.forEach(source => excluded.add(source));
            throw error;
        }
    }, {progress: element(Selectors.selectionStatus)});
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
    }, {load: true, mode: 'fresh'});
    const layout = (view: string) => {
        if (!['cards', 'list', 'tree'].includes(view)) {
            return;
        }
        // The first page of the cards and the list is the first step of the tree, so only Show more comes or goes; a list past
        // its first page starts again from it in the other way.
        const crossing = paged(root, query) !== paged(root, query, view);
        const restart = crossing && page > 0;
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
            void run(list, {load: true, mode: 'fresh'});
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
    // Another page of the list: its skeleton at once and the pager hidden while it loads; then the focus at the top of the list
    // and the new range announced.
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
    }, {load: true, mode: 'fresh'});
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
    const tree = (button: HTMLElement, nextPage = 0) => run(async() => {
        const node = button.closest<HTMLElement>(Selectors.node)!;
        const children = node.querySelector<HTMLElement>(Selectors.children)!;
        if (children.dataset.loaded && !nextPage) {
            children.hidden = !children.hidden;
        } else {
            const source = node.dataset.source!;
            node.querySelector(Selectors.treePage)?.remove();
            const wasHidden = children.hidden;
            children.hidden = false;
            let response: Response;
            try {
                response = await loadBranch(children, 'browse', null, () => request(scope, {action: 'list', path: source,
                    page: nextPage, draftid: options()?.itemid || 0, nested: true}));
            } catch (error) {
                children.hidden = wasHidden;
                throw error;
            }
            children.insertAdjacentHTML('beforeend', response.html!);
            registerChildren(children, source);
            if (response.next) {
                const more = document.createElement('button');
                more.type = 'button';
                more.className = 'btn btn-sm btn-link';
                more.dataset.multipickerTreepage = String(nextPage + 1);
                more.textContent = root.dataset.showmore!;
                children.append(more);
            }
            children.dataset.complete = String(!response.next);
            children.dataset.loaded = 'true';
        }
        node.querySelector(Selectors.open)?.setAttribute('aria-expanded', String(!children.hidden));
    }, {load: true});
    const applyReview = (response: Response) => {
        reviewChecks.clear();
        reviewPaths.clear();
        approvedFile = response.file;
        count = response.count || 0;
        importable = response.importable || 0;
        folderCounts = response.counts || {};
        applied = {copymode: copyMode(), preserve: element<HTMLInputElement>(Selectors.preserve).checked};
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
            const checked = check.checked;
            const branch = new Set([check.value]);
            return changeSelection(() => {
                if (checked) {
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
                }
            });
        },
        clear: () => changeSelection(() => {
            selected.clear();
            excluded.clear();
        }),
        selectAll: () => run(async() => {
            const old = [...selected];
            const oldExcluded = [...excluded];
            try {
                const response = !query && listingSources ? {sources: listingSources}
                    : await request(scope, {action: 'selectall', path, query, draftid: options()?.itemid || 0});
                (response.sources || []).forEach(source => {
                    selected.add(source);
                    parents.set(source, path);
                });
                if (selected.size > 500) {
                    throw new Error(root.dataset.limit);
                }
                excluded.clear();
                await inspect();
            } catch (error) {
                selected.clear();
                excluded.clear();
                old.forEach(source => selected.add(source));
                oldExcluded.forEach(source => excluded.add(source));
                throw error;
            }
        }, {progress: element(Selectors.selectall)}),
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
        // The options change what the review shows, so the review is made again with them; if they cannot be used, the ones
        // the review was made with come back.
        options: () => run(async() => {
            const previous = applied;
            try {
                const response = await request(scope, fields('review'));
                await paint(response.html!);
                applyReview(response);
            } catch (error) {
                setOptions(previous);
                throw error;
            }
        }, {mode: 'reload', shape: 'review'}),
        reviewBack: () => run(list, {load: true, mode: 'fresh'}),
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
                response = await request(scope, {action: 'list', path, page: requested, query, draftid: options()?.itemid || 0});
            } finally {
                placeholder.remove();
            }
            const holder = document.createElement('div');
            holder.innerHTML = response.html!;
            const nodes = [...(holder.querySelector('.multipicker-items')?.children || [])];
            results.querySelector(':scope > .multipicker-items')?.append(...nodes);
            page = requested;
            pages = {previous: true, next: !!response.next};
            registerChildren(results, path);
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
                        path: node.dataset.path, aliases: copyMode() === 'reference' ? 1 : 0}));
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
                action: 'reviewchildren', path: button.dataset.path, page: Number(button.dataset.multipickerReviewpage),
                aliases: copyMode() === 'reference' ? 1 : 0}));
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
            reviewChecks.set(check.value, check.checked);
            sync();
        },
        reviewSelectAll: () => {
            // The review root prefix matches every resulting file, including unopened branches.
            reviewChecks.clear();
            reviewChecks.set('folder:/', true);
            sync();
        },
        reviewClear: () => {
            reviewChecks.clear();
            sync();
        },
        remove: (sources: string[] = []) => run(async() => {
            const removed = sources.length ? sources : [...reviewChecks].filter(([, value]) => value).map(([key]) => key);
            const kept = sources.length ? [] : [...reviewChecks].filter(([, value]) => !value).map(([key]) => key);
            const response = await request(scope, {...fields('review'), removed, kept});
            excluded.clear();
            (response.excluded || []).forEach(source => excluded.add(source));
            if (response.count) {
                await paint(response.html || '');
                applyReview(response);
                announce(text(root, 'toimport', importable));
                return;
            }
            // Nothing is left to review: start a fresh selection in the directory the user was browsing.
            reviewChecks.clear();
            reviewPaths.clear();
            count = 0;
            importable = 0;
            selected.clear();
            excluded.clear();
            folderCounts = {};
            await list();
        }, {mode: 'reload', shape: 'review'}),
        "import": () => run(async() => {
            const response = await request(scope, fields('approve'));
            approvedFile = response.file;
            (window.parent as NativeWindow).M.core_filepicker.select_file(approvedFile!);
            const confirmation = window.parent.document
                .querySelector<HTMLButtonElement>('.file-picker.fp-select .fp-select-confirm');
            if (!confirmation) {
                throw new Error(root.dataset.unavailable);
            }
            confirmation.click();
        }),
    };
};
