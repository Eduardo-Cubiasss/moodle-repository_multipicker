var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Shared selection state, lazy directory trees and native draft imports.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import { PAGE_SIZE, pageCount, paged, range, renderFileTotals, renderPicker, rowMethods, text } from "../components/PickerView";
import Selectors from "../lib/selectors";
import { renderNodes, request } from "../services/api";
import { deliver, options } from "../services/native";
const SKELETON_DELAY = 300;
const ROUTE_PAGES = 10;
const LISTINGS = 100;
const CRUMBS = 4;
const TREE_LEVELS = 4;
const createActions = /* @__PURE__ */ __name((root) => {
  const selected = /* @__PURE__ */ new Set();
  const excluded = /* @__PURE__ */ new Set();
  const parents = /* @__PURE__ */ new Map();
  let listingSources;
  let folderCounts = {};
  const reviewChecks = /* @__PURE__ */ new Map();
  const reviewPaths = /* @__PURE__ */ new Map();
  const reviewFiles = /* @__PURE__ */ new Map();
  const switched = /* @__PURE__ */ new Set();
  let reviewAliases = 0;
  const reviewTypes = /* @__PURE__ */ new Map();
  const scope = root.dataset.scope;
  const element = /* @__PURE__ */ __name((selector) => root.querySelector(selector), "element");
  const results = element(Selectors.results);
  let path = "";
  let route = [];
  let home = null;
  let top = "";
  const listings = /* @__PURE__ */ new Map();
  let query = "";
  let page = 0;
  let pages = { previous: false, next: false };
  let total = 0;
  let listing = false;
  let count = 0;
  let importable = 0;
  let review = false;
  let busy = false;
  let pendingSearch = false;
  let approvedFile;
  let applied = { copymode: "copy", preserve: true };
  let lastLoad;
  let failures = 0;
  let skeletonAt = 0;
  let skeletonTimer;
  let saved = null;
  let tickets = 0;
  let counting = 0;
  let countTimer = 0;
  let counted = { selected: [], excluded: [], count: 0, folderCounts: {} };
  const fileTotals = /* @__PURE__ */ new Map();
  const totalsAsked = /* @__PURE__ */ new Set();
  const moreButton = /* @__PURE__ */ __name(() => {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "btn btn-sm btn-link";
    more.dataset.multipickerMore = "";
    more.textContent = root.dataset.showmore;
    return more;
  }, "moreButton");
  const showWorking = /* @__PURE__ */ __name((target, on) => {
    target.querySelectorAll(Selectors.spinner + "," + Selectors.working).forEach((node) => {
      node.hidden = !on;
    });
    target.querySelectorAll(Selectors.idle).forEach((node) => {
      node.hidden = on;
    });
  }, "showWorking");
  const announce = /* @__PURE__ */ __name((message) => {
    const region = element(Selectors.announce);
    region.textContent = "";
    window.setTimeout(() => {
      region.textContent = message;
    }, 50);
  }, "announce");
  const belongs = /* @__PURE__ */ __name((source, nodes) => {
    for (let depth = 0; source && depth < 100; depth++) {
      if (nodes.has(source)) {
        return true;
      }
      source = parents.get(source) || "";
    }
    return false;
  }, "belongs");
  const skeleton = /* @__PURE__ */ __name((shape, size) => {
    const template = element(Selectors.skeleton(shape));
    const container = document.createElement(shape === "review" ? "ul" : "div");
    container.className = shape === "review" ? "multipicker-skeleton multipicker-reviewskeleton" : "multipicker-items multipicker-skeleton";
    container.setAttribute("aria-hidden", "true");
    for (let index = 0; index < size; index++) {
      container.append(template.content.cloneNode(true));
    }
    return container;
  }, "skeleton");
  const showSkeleton = /* @__PURE__ */ __name((shape) => {
    if (saved === null) {
      saved = results.innerHTML;
    }
    const size = shape === "browse" && root.dataset.layout === "cards" ? 6 : 8;
    results.replaceChildren(skeleton(shape, size));
    skeletonAt = Date.now();
  }, "showSkeleton");
  const paint = /* @__PURE__ */ __name(async (html) => {
    window.clearTimeout(skeletonTimer);
    const wait = skeletonAt ? SKELETON_DELAY - (Date.now() - skeletonAt) : 0;
    if (wait > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, wait));
    }
    skeletonAt = 0;
    saved = null;
    results.innerHTML = html;
  }, "paint");
  const sync = /* @__PURE__ */ __name(() => renderPicker(root, {
    selected,
    excluded,
    parents,
    folderCounts,
    reviewChecks,
    reviewPaths,
    reviewFiles,
    reviewTypes,
    copymode: applied.copymode,
    switched,
    reviewAliases,
    references,
    count,
    importable,
    review,
    busy,
    counting: !!counting,
    listing,
    query,
    page,
    total
  }), "sync");
  const countFiles = /* @__PURE__ */ __name(async (container) => {
    renderFileTotals(root, container, fileTotals);
    const sources = [...new Set([...container.querySelectorAll(Selectors.files)].map((files) => files.dataset.multipickerFiles))].filter((source) => !totalsAsked.has(source));
    for (let start = 0; start < sources.length; start += PAGE_SIZE) {
      const chunk = sources.slice(start, start + PAGE_SIZE);
      chunk.forEach((source) => totalsAsked.add(source));
      try {
        const response = await request(scope, { action: "counts", sources: chunk });
        response.totals.forEach(({ source, count: count2 }) => fileTotals.set(source, count2));
      } catch {
        chunk.forEach((source) => totalsAsked.delete(source));
        return;
      }
      renderFileTotals(root, root, fileTotals);
    }
  }, "countFiles");
  const fields = /* @__PURE__ */ __name((action) => {
    const native = options();
    if (!native || native.env !== "filemanager") {
      throw new Error(root.dataset.unavailable);
    }
    return {
      action,
      sources: [...selected],
      excluded: [...excluded],
      draftid: native.itemid || 0,
      maxfiles: native.maxfiles ?? 1,
      basepath: native.savepath || "/",
      copymode: applied.copymode,
      switched: [...switched],
      preservefolders: element(Selectors.preserve).checked ? 1 : 0
    };
  }, "fields");
  const registerChildren = /* @__PURE__ */ __name((container, source) => {
    container.querySelectorAll(":scope > .multipicker-items > .multipicker-node > .card " + Selectors.check).forEach((check) => parents.set(check.value, source));
  }, "registerChildren");
  const register = /* @__PURE__ */ __name((response, container, folder) => {
    if (response.ancestry) {
      response.ancestry.forEach((link) => parents.set(link.source, link.parent));
    } else {
      registerChildren(container, folder);
    }
  }, "register");
  const locate = /* @__PURE__ */ __name((response) => {
    const location = element(Selectors.location);
    const way = response.crumbs?.length ? response.crumbs : [{ name: response.location || "", path: "" }].filter((crumb) => crumb.name);
    const crumbs = way.length > CRUMBS ? [way[0], null, ...way.slice(2 - CRUMBS)] : way;
    location.title = response.location || "";
    location.querySelector(".breadcrumb").replaceChildren(...crumbs.map((crumb, index) => {
      const item = document.createElement("li");
      item.className = "breadcrumb-item";
      if (!crumb) {
        item.classList.add("multipicker-crumbgap");
        const gap = document.createElement("span");
        gap.textContent = "\u2026";
        item.append(gap);
      } else if (index === crumbs.length - 1) {
        item.classList.add("active");
        item.setAttribute("aria-current", "location");
        const name = document.createElement("span");
        name.textContent = crumb.name;
        name.title = crumb.name;
        item.append(name);
      } else {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = crumb.name;
        button.title = crumb.name;
        button.dataset.multipickerCrumb = crumb.path;
        item.append(button);
      }
      return item;
    }));
  }, "locate");
  const listingKey = /* @__PURE__ */ __name((folder, from, terms) => JSON.stringify([terms ? "" : folder, from, terms]), "listingKey");
  const listed = /* @__PURE__ */ __name(async (source, from, terms = "", nested = false) => {
    const key = /* @__PURE__ */ __name((folder) => listingKey(folder, from, terms), "key");
    let response = listings.get(key(source));
    if (!response) {
      const fresh = { ...await request(scope, {
        action: "list",
        path: source,
        page: from,
        query: terms,
        draftid: options()?.itemid || 0,
        nested
      }), nested };
      const way = terms ? [] : fresh.crumbs || [];
      [source, way.length ? way[way.length - 1].path : source].forEach((folder) => listings.set(key(folder), fresh));
      [...listings.keys()].slice(0, Math.max(0, listings.size - LISTINGS)).forEach((old) => listings.delete(old));
      response = fresh;
    }
    return response.nested === nested ? response : { ...response, nested, html: await renderNodes(response.cards || [], terms, nested) };
  }, "listed");
  const here = /* @__PURE__ */ __name(() => route.length ? route[route.length - 1].path : path, "here");
  const wayDown = /* @__PURE__ */ __name((way, open = path) => {
    const start = way.indexOf(home ?? (open === "" ? way[way.length - 1] : ""));
    return way.slice(Math.max(0, start)).slice(-TREE_LEVELS);
  }, "wayDown");
  const treeTop = /* @__PURE__ */ __name(() => wayDown(route.map((crumb) => crumb.path))[0] ?? path, "treeTop");
  const loadMode = /* @__PURE__ */ __name((source, from) => {
    const known = listings.get(listingKey(source, from, query));
    if (!known || query || root.dataset.layout !== "tree") {
      return known ? "reload" : "fresh";
    }
    const way = (known.crumbs || []).map((crumb) => crumb.path);
    const steps = way.length ? wayDown(way, source) : [source];
    return steps.every((step) => listings.has(listingKey(step, 0, ""))) ? "reload" : "fresh";
  }, "loadMode");
  const nodeOf = /* @__PURE__ */ __name((container, source) => [...container.querySelectorAll(
    ":scope > .multipicker-items > " + Selectors.node
  )].find((node) => node.dataset.source === source), "nodeOf");
  const appendNodes = /* @__PURE__ */ __name((container, html) => {
    const holder = document.createElement("div");
    holder.innerHTML = html;
    const nodes = [...holder.querySelector(".multipicker-items")?.children || []];
    container.querySelector(":scope > .multipicker-items")?.append(...nodes);
    return nodes;
  }, "appendNodes");
  const treeMore = /* @__PURE__ */ __name((nextPage) => {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "btn btn-sm btn-link";
    more.dataset.multipickerTreepage = String(nextPage);
    more.textContent = root.dataset.showmore;
    return more;
  }, "treeMore");
  const arrive = /* @__PURE__ */ __name((response, silent) => {
    listingSources = response.sources;
    pages = { previous: !!response.previous, next: !!response.next };
    total = Math.max(0, response.total ?? 0);
    if (!query) {
      route = response.crumbs || [];
      home = home ?? (path === "" && route.length ? here() : null);
    }
    locate(response);
    const changed = review;
    review = false;
    if (changed) {
      element(Selectors.title).focus();
    }
    if (!silent) {
      announce(text(root, "shown", (response.cards || []).length));
    }
  }, "arrive");
  const listPage = /* @__PURE__ */ __name(async ({ silent = false } = {}) => {
    const requestedQuery = query;
    const response = await listed(path, page, query);
    if (requestedQuery !== query) {
      pendingSearch = true;
      return;
    }
    await paint(response.html);
    if (!paged(root, query) && response.next) {
      results.append(moreButton());
    }
    arrive(response, silent);
    top = query ? path : here();
    register(response, results, top);
    void countFiles(results);
  }, "listPage");
  const listTree = /* @__PURE__ */ __name(async ({ silent = false } = {}) => {
    const opened = await listed(path, 0);
    const way = (opened.crumbs || []).map((crumb) => crumb.path);
    const steps = way.length ? wayDown(way) : [path];
    const last = steps.length - 1;
    const at = /* @__PURE__ */ __name((index) => index === last ? path : steps[index], "at");
    const levels = await Promise.all(steps.map((_source, index) => listed(at(index), 0, "", index > 0)));
    const grow = /* @__PURE__ */ __name(async (first) => {
      const holder = document.createElement("div");
      holder.innerHTML = (await listed(at(first), 0)).html;
      let container = holder;
      let firstPage = 0;
      for (let index = first + 1; index <= steps.length; index++) {
        const above = index - 1;
        let response = levels[above];
        let shown = 0;
        let node = index <= last ? nodeOf(container, steps[index]) : void 0;
        for (let more = index <= last && !node; more && response.next && shown < ROUTE_PAGES - 1; more = !node) {
          shown++;
          response = await listed(at(above), shown, "", above > first);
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
          return { restart: index };
        }
        const children = node.querySelector(Selectors.children);
        children.innerHTML = levels[index].html;
        children.hidden = false;
        children.dataset.loaded = "true";
        node.querySelector(Selectors.open)?.setAttribute("aria-expanded", "true");
        container = children;
      }
      return { holder, firstPage, first };
    }, "grow");
    let built = await grow(0);
    while ("restart" in built) {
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
    results.querySelectorAll(Selectors.children + "[data-loaded]").forEach((children) => registerChildren(children, children.closest(Selectors.node).dataset.source));
    arrive(opened, silent);
    void countFiles(results);
    results.scrollTop = 0;
    const card = [...results.querySelectorAll(Selectors.node)].find((node) => node.dataset.source === steps[last])?.querySelector(":scope > .card");
    if (card && card.getBoundingClientRect().bottom > results.getBoundingClientRect().bottom) {
      results.scrollTop = card.getBoundingClientRect().top - results.getBoundingClientRect().top - 8;
    }
  }, "listTree");
  const list = /* @__PURE__ */ __name((settings = {}) => root.dataset.layout === "tree" && !query ? listTree(settings) : listPage(settings), "list");
  const showFailure = /* @__PURE__ */ __name((error) => {
    failures++;
    const message = error instanceof Error ? error.message : String(error);
    element(Selectors.failureMessage).textContent = failures >= 3 ? message + " " + root.dataset.reopen : message;
    results.hidden = true;
    element(Selectors.failure).hidden = false;
    element(Selectors.retry).focus();
  }, "showFailure");
  const showUnavailable = /* @__PURE__ */ __name(() => {
    saved = null;
    results.hidden = false;
    element(Selectors.failure).hidden = true;
    results.replaceChildren(element(Selectors.unavailable).content.cloneNode(true));
  }, "showUnavailable");
  const fail = /* @__PURE__ */ __name((error, load) => {
    const failure = error;
    if (failure?.errorcode === "unavailable" || failure?.message === root.dataset.unavailable) {
      showUnavailable();
    } else if (load) {
      showFailure(error);
    } else {
      element(Selectors.error).textContent = error instanceof Error ? error.message : String(error);
      element(Selectors.error).hidden = false;
    }
  }, "fail");
  const showLoading = /* @__PURE__ */ __name((mode, shape) => {
    if (mode === "quiet") {
      return;
    }
    results.setAttribute("aria-busy", "true");
    if (mode === "fresh") {
      showSkeleton(shape);
    } else {
      skeletonTimer = window.setTimeout(() => showSkeleton(shape), SKELETON_DELAY);
    }
  }, "showLoading");
  const hideLoading = /* @__PURE__ */ __name(() => {
    window.clearTimeout(skeletonTimer);
    if (saved !== null) {
      results.innerHTML = saved;
      saved = null;
    }
    skeletonAt = 0;
    results.removeAttribute("aria-busy");
  }, "hideLoading");
  const startProgress = /* @__PURE__ */ __name((progress) => progress ? window.setTimeout(() => showWorking(progress, true), SKELETON_DELAY) : 0, "startProgress");
  const stopProgress = /* @__PURE__ */ __name((progress, timer) => {
    window.clearTimeout(timer);
    if (progress) {
      showWorking(progress, false);
    }
  }, "stopProgress");
  const restoreFocus = /* @__PURE__ */ __name((focused) => {
    const lost = !document.activeElement || document.activeElement === document.body;
    const away = !!window.frameElement && window.parent.document.activeElement !== window.frameElement;
    if (lost && !away && focused instanceof HTMLElement && focused.isConnected && !focused.disabled && focused !== document.body) {
      focused.focus();
    }
  }, "restoreFocus");
  const run = /* @__PURE__ */ __name(async (operation, { load = false, mode = "quiet", shape = "browse", progress = null } = {}) => {
    if (busy) {
      return;
    }
    busy = true;
    listing = load && mode !== "quiet";
    const focused = document.activeElement;
    const progressTimer = startProgress(progress);
    element(Selectors.error).hidden = true;
    if (load) {
      lastLoad = /* @__PURE__ */ __name(() => run(operation, { load, mode, shape }), "lastLoad");
    }
    if (load || mode !== "quiet") {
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
        void run(list, { load: true, mode: "reload" });
      }
    }
  }, "run");
  const remember = /* @__PURE__ */ __name(() => {
    counted = { selected: [...selected], excluded: [...excluded], count, folderCounts };
  }, "remember");
  const restore = /* @__PURE__ */ __name(() => {
    selected.clear();
    excluded.clear();
    counted.selected.forEach((source) => selected.add(source));
    counted.excluded.forEach((source) => excluded.add(source));
    count = counted.count;
    folderCounts = counted.folderCounts;
  }, "restore");
  const recount = /* @__PURE__ */ __name(async () => {
    const ticket = ++tickets;
    const status = element(Selectors.selectionStatus);
    counting = ticket;
    element(Selectors.error).hidden = true;
    window.clearTimeout(countTimer);
    countTimer = startProgress(status);
    sync();
    try {
      const response = selected.size ? await request(scope, fields("inspect")) : { count: 0, counts: {} };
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
  }, "recount");
  const navigate = /* @__PURE__ */ __name((source) => run(async () => {
    const previousPath = path;
    path = source;
    page = 0;
    try {
      await list();
    } catch (error) {
      path = previousPath;
      throw error;
    }
  }, { load: true, mode: loadMode(source, 0) }), "navigate");
  const layout = /* @__PURE__ */ __name((view) => {
    if (!["cards", "list", "tree"].includes(view)) {
      return;
    }
    const crossing = paged(root, query) !== paged(root, query, view);
    const restart = crossing && (page > 0 || !query && top !== (view === "tree" ? treeTop() : here()));
    if (crossing && busy) {
      return;
    }
    root.dataset.layout = view;
    root.querySelectorAll(Selectors.layout).forEach((button) => {
      const active = button.dataset.multipickerLayout === view;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    if (restart) {
      page = 0;
      void run(list, { load: true, mode: loadMode(path, 0) });
      return;
    }
    if (crossing) {
      results.querySelector(":scope > " + Selectors.more)?.remove();
      if (!paged(root, query) && pages.next) {
        results.append(moreButton());
      }
    }
    sync();
  }, "layout");
  const goTo = /* @__PURE__ */ __name((target) => run(async () => {
    const previousPage = page;
    page = target;
    try {
      await list({ silent: true });
    } catch (error) {
      page = previousPage;
      throw error;
    }
    results.scrollTop = 0;
    results.focus();
    announce(range(root, "showingrange", page, total));
  }, { load: true, mode: loadMode(path, target) }), "goTo");
  const loadBranch = /* @__PURE__ */ __name(async (container, shape, before, load) => {
    const placeholder = skeleton(shape, 3);
    container.insertBefore(placeholder, before);
    container.setAttribute("aria-busy", "true");
    try {
      return await load();
    } finally {
      placeholder.remove();
      container.removeAttribute("aria-busy");
    }
  }, "loadBranch");
  const levelOf = /* @__PURE__ */ __name((node) => {
    let level = 0;
    for (let inside = node; inside; inside = inside.parentElement?.closest(Selectors.children)) {
      level++;
    }
    return level;
  }, "levelOf");
  const tree = /* @__PURE__ */ __name((button, nextPage = 0) => {
    const node = button.closest(Selectors.node);
    const source = node.dataset.source;
    if (!query && !nextPage && !node.querySelector(Selectors.children).dataset.loaded && levelOf(node) >= TREE_LEVELS) {
      return slide(node, source);
    }
    return expand(node, source, nextPage);
  }, "tree");
  const fill = /* @__PURE__ */ __name(async (node, source, nextPage) => {
    const children = node.querySelector(Selectors.children);
    children.querySelector(":scope > " + Selectors.treePage)?.remove();
    const wasHidden = children.hidden;
    children.hidden = false;
    let response;
    try {
      response = await loadBranch(children, "browse", null, () => listed(source, nextPage, "", true));
    } catch (error) {
      children.hidden = wasHidden;
      throw error;
    }
    children.insertAdjacentHTML("beforeend", response.html);
    registerChildren(children, source);
    void countFiles(children);
    if (response.next) {
      children.append(treeMore(nextPage + 1));
    }
    children.dataset.complete = String(!response.next);
    children.dataset.loaded = "true";
    return response;
  }, "fill");
  const expand = /* @__PURE__ */ __name((node, source, nextPage) => run(async () => {
    const children = node.querySelector(Selectors.children);
    if (children.dataset.loaded && !nextPage) {
      children.hidden = !children.hidden;
    } else {
      await fill(node, source, nextPage);
    }
    node.querySelector(Selectors.open)?.setAttribute("aria-expanded", String(!children.hidden));
  }, { load: true }), "expand");
  const slide = /* @__PURE__ */ __name((node, source) => run(async () => {
    const response = await fill(node, source, 0);
    node.querySelector(Selectors.open)?.setAttribute("aria-expanded", "true");
    let first = node;
    while (first.parentElement.closest(Selectors.children)) {
      first = first.parentElement.closest(Selectors.node);
    }
    const lower = first.querySelector(":scope > " + Selectors.children);
    const more = lower.querySelector(":scope > " + Selectors.treePage);
    const shown = lower.querySelectorAll(":scope > .multipicker-items > " + Selectors.node).length;
    const card = node.querySelector(":scope > .card");
    const before = card.getBoundingClientRect();
    results.replaceChildren(...lower.childNodes);
    more?.replaceWith(moreButton());
    page = more ? Number(more.dataset.multipickerTreepage) - 1 : Math.max(0, Math.ceil(shown / PAGE_SIZE) - 1);
    path = source;
    top = first.dataset.source;
    arrive(response, false);
    results.scrollTop += card.getBoundingClientRect().top - before.top;
    const after = card.getBoundingClientRect();
    const items = results.querySelector(":scope > .multipicker-items");
    if (items && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const clipped = [];
      if (results.scrollWidth <= results.clientWidth) {
        clipped.push("overflow-x");
      }
      if (results.scrollHeight <= results.clientHeight) {
        clipped.push("overflow-y");
      }
      clipped.forEach((side) => results.style.setProperty(side, "hidden"));
      const unclip = /* @__PURE__ */ __name(() => clipped.forEach((side) => results.style.removeProperty(side)), "unclip");
      const from = `translate(${before.left - after.left}px, ${before.top - after.top}px)`;
      items.animate([{ transform: from }, { transform: "none" }], { duration: 200, easing: "ease-out" }).finished.then(unclip).catch(unclip);
    }
  }, { load: true }), "slide");
  const setMethods = /* @__PURE__ */ __name((response) => {
    applied = { ...applied, copymode: response.copymode || applied.copymode };
    switched.clear();
    (response.switched || []).forEach((source) => switched.add(source));
  }, "setMethods");
  const reviewRules = /* @__PURE__ */ __name(() => {
    const typed = /* @__PURE__ */ __name((method) => [...reviewTypes].filter(([, value]) => value === method).map(([key]) => key), "typed");
    return {
      removed: [...reviewChecks].filter(([, value]) => value).map(([key]) => key),
      kept: [...reviewChecks].filter(([, value]) => !value).map(([key]) => key),
      aliased: typed("reference"),
      copied: typed("copy"),
      retained: typed("retained")
    };
  }, "reviewRules");
  const applyChecks = /* @__PURE__ */ __name(async () => {
    const rules = reviewRules();
    if (!rules.removed.length && !reviewTypes.size) {
      return null;
    }
    const response = await request(scope, { ...fields("review"), preservefolders: applied.preserve ? 1 : 0, ...rules });
    excluded.clear();
    (response.excluded || []).forEach((source) => excluded.add(source));
    setMethods(response);
    return response;
  }, "applyChecks");
  const applyReview = /* @__PURE__ */ __name((response) => {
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
    applied = { ...applied, preserve: element(Selectors.preserve).checked };
    remember();
  }, "applyReview");
  const setOptions = /* @__PURE__ */ __name(({ copymode, preserve }) => {
    root.querySelectorAll(Selectors.copyMode).forEach((radio) => {
      radio.checked = radio.value === copymode;
    });
    element(Selectors.preserve).checked = preserve;
  }, "setOptions");
  const search = /* @__PURE__ */ __name(() => {
    page = 0;
    if (busy) {
      pendingSearch = true;
    } else {
      void run(list, { load: true, mode: "reload" });
    }
  }, "search");
  const references = Math.floor((options()?.return_types || 0) / 4) % 2 === 1;
  element(Selectors.methods).hidden = !references;
  if (!references) {
    setOptions({ copymode: "copy", preserve: element(Selectors.preserve).checked });
  }
  return {
    load: /* @__PURE__ */ __name(() => run(list, { load: true, mode: "fresh" }), "load"),
    retry: /* @__PURE__ */ __name(() => lastLoad?.(), "retry"),
    toggle: /* @__PURE__ */ __name((check) => {
      const branch = /* @__PURE__ */ new Set([check.value]);
      if (check.checked) {
        selected.add(check.value);
        excluded.forEach((source) => {
          if (belongs(source, branch)) {
            excluded.delete(source);
          }
        });
      } else {
        selected.forEach((source) => {
          if (belongs(source, branch)) {
            selected.delete(source);
          }
        });
        if (belongs(check.value, selected)) {
          excluded.add(check.value);
        }
        folderCounts = Object.fromEntries(Object.entries(folderCounts).filter(([source]) => !belongs(source, branch)));
      }
      return recount();
    }, "toggle"),
    clear: /* @__PURE__ */ __name(() => {
      selected.clear();
      excluded.clear();
      switched.clear();
      folderCounts = {};
      return recount();
    }, "clear"),
    // Everything in the open folder is chosen at once, and counted like any other change. Only the sources of a search are
    // asked for first, page by page; meanwhile the button says it is working.
    selectAll: /* @__PURE__ */ __name(async () => {
      if (busy) {
        return;
      }
      let sources = !query && listingSources ? listingSources : null;
      if (!sources) {
        await run(async () => {
          const response = await request(scope, { action: "selectall", path, query, draftid: options()?.itemid || 0 });
          sources = response.sources || [];
        }, { progress: element(Selectors.selectall) });
      }
      if (!sources) {
        return;
      }
      const chosen = sources;
      if ((/* @__PURE__ */ new Set([...selected, ...chosen])).size > 500) {
        fail(new Error(root.dataset.limit), false);
        return;
      }
      chosen.forEach((source) => {
        selected.add(source);
        if (!query) {
          parents.set(source, here());
        }
      });
      excluded.clear();
      await recount();
    }, "selectAll"),
    open: /* @__PURE__ */ __name((button) => root.dataset.layout === "tree" ? tree(button) : navigate(button.dataset.multipickerOpen), "open"),
    treePage: /* @__PURE__ */ __name((button) => tree(button, Number(button.dataset.multipickerTreepage)), "treePage"),
    layout,
    search: /* @__PURE__ */ __name((value) => {
      query = value;
      search();
    }, "search"),
    clearSearch: /* @__PURE__ */ __name(() => {
      element(Selectors.query).value = "";
      query = "";
      search();
      element(Selectors.query).focus();
    }, "clearSearch"),
    // Keeping the folders changes where the files go, so the review is made again with it, and its rows keep their checks
    // and methods wherever their files go; if it cannot be used, the options the review was made with come back.
    options: /* @__PURE__ */ __name(() => run(async () => {
      const previous = applied;
      try {
        const response = await request(scope, { ...fields("review"), ...reviewRules(), relayout: true });
        await paint(response.html);
        excluded.clear();
        (response.excluded || []).forEach((source) => excluded.add(source));
        applyReview(response);
        (response.unchecked || []).forEach(({ rule, path: path2, files }) => {
          reviewChecks.set(rule, true);
          reviewPaths.set(rule, path2);
          reviewFiles.set(rule, files);
        });
      } catch (error) {
        setOptions(previous);
        throw error;
      }
    }, { mode: "reload", shape: "review" }), "options"),
    // What is unchecked leaves the selection, which goes back to the folder the user was browsing; with nothing left, the
    // selection starts again.
    reviewBack: /* @__PURE__ */ __name(() => run(async () => {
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
    }, { load: true, mode: "fresh" }), "reviewBack"),
    crumb: /* @__PURE__ */ __name((source) => navigate(source), "crumb"),
    paginate: /* @__PURE__ */ __name((offset) => {
      const target = Math.min(pageCount(total) - 1, Math.max(0, page + offset));
      return target === page ? Promise.resolve() : goTo(target);
    }, "paginate"),
    // The tree and a search go on below what is shown: the skeleton of the next nodes where they will appear.
    more: /* @__PURE__ */ __name((button) => run(async () => {
      const requested = page + 1;
      const placeholder = skeleton("browse", 3);
      results.insertBefore(placeholder, button);
      let response;
      try {
        response = await listed(top, requested, query);
      } finally {
        placeholder.remove();
      }
      const nodes = appendNodes(results, response.html);
      page = requested;
      pages = { previous: true, next: !!response.next };
      register(response, results, top);
      void countFiles(results);
      if (!response.next) {
        button.remove();
        nodes[0]?.querySelector(Selectors.check)?.focus();
      }
      announce(text(root, "shown", results.querySelectorAll(":scope > .multipicker-items > .multipicker-node").length));
    }), "more"),
    review: /* @__PURE__ */ __name(() => run(async () => {
      const response = await request(scope, fields("review"));
      await paint(response.html);
      review = true;
      applyReview(response);
      element(Selectors.title).focus();
      announce(text(root, "toimport", importable));
    }, { mode: "reload", shape: "review" }), "review"),
    reviewToggle: /* @__PURE__ */ __name((button) => run(async () => {
      const node = button.closest(Selectors.reviewNode);
      const children = node.querySelector(Selectors.reviewChildren);
      if (!children.dataset.loaded) {
        children.hidden = false;
        let response;
        try {
          response = await loadBranch(children, "review", null, () => request(scope, {
            action: "reviewchildren",
            path: node.dataset.path
          }));
        } catch (error) {
          children.hidden = true;
          throw error;
        }
        children.innerHTML = response.html || "";
        children.dataset.loaded = "true";
      } else {
        children.hidden = !children.hidden;
      }
      button.setAttribute("aria-expanded", String(!children.hidden));
    }, { load: true }), "reviewToggle"),
    reviewPage: /* @__PURE__ */ __name((button) => run(async () => {
      const response = await loadBranch(button.parentElement, "review", button, () => request(scope, {
        action: "reviewchildren",
        path: button.dataset.path,
        page: Number(button.dataset.multipickerReviewpage)
      }));
      button.insertAdjacentHTML("beforebegin", response.html || "");
      button.remove();
    }, { load: true }), "reviewPage"),
    reviewCheck: /* @__PURE__ */ __name((check) => {
      if (check.matches(Selectors.reviewGroup)) {
        const reviewed = check.closest(Selectors.reviewNode).dataset.path || "/";
        reviewChecks.forEach((_state, key) => {
          if ((reviewPaths.get(key) || key.slice(7)).startsWith(reviewed)) {
            reviewChecks.delete(key);
          }
        });
      }
      const node = check.closest(Selectors.reviewNode);
      reviewChecks.set(check.value, !check.checked);
      reviewFiles.set(check.value, Math.max(0, Number(node.dataset.files || 0) - Number(node.dataset.missing || 0)));
      sync();
    }, "reviewCheck"),
    // The method chosen in the options goes to every file of the review, checked or not, in place of those chosen for its
    // rows. Nothing is asked of the server until the review is left or imported.
    retype: /* @__PURE__ */ __name((method) => {
      reviewTypes.clear();
      reviewTypes.set("folder:/", method);
      sync();
    }, "retype"),
    // The button of a row gives the other method to its file, or to every file of its folder, checked or not, in place of
    // those chosen inside it; a folder with files of each takes copies first.
    rowMethod: /* @__PURE__ */ __name((button) => {
      if (busy || button.disabled) {
        return;
      }
      const node = button.closest(Selectors.reviewNode);
      const key = node.querySelector(`:scope > ${Selectors.reviewRow} ${Selectors.reviewCheck}`).value;
      const path2 = node.dataset.path || "/";
      const methods = rowMethods({ reviewTypes, copymode: applied.copymode, switched }, node, /* @__PURE__ */ new Map());
      if (node.dataset.kind === "folder") {
        [...reviewTypes.keys()].forEach((other) => {
          if (other !== key && (reviewPaths.get(other) ?? other.slice(7)).startsWith(path2)) {
            reviewTypes.delete(other);
          }
        });
      }
      reviewTypes.set(key, methods.size === 1 && methods.has("copy") ? "reference" : "copy");
      sync();
    }, "rowMethod"),
    // Every row is checked again, also in the folders that are not open.
    reviewSelectAll: /* @__PURE__ */ __name(() => {
      reviewChecks.clear();
      reviewFiles.clear();
      sync();
    }, "reviewSelectAll"),
    // What is unchecked leaves the selection, and the review on show is the one approved. The file picker imports it while
    // Import shows that it is working, and the chooser waits for the end: the picker closes when the import succeeds, and
    // shows its error when it fails.
    "import": /* @__PURE__ */ __name(() => run(async () => {
      const checked = await applyChecks();
      if (checked) {
        await paint(checked.html || "");
        applyReview(checked);
      }
      const response = await request(scope, fields("approve"));
      approvedFile = response.file;
      const imported = deliver(approvedFile);
      if (!imported) {
        throw new Error(root.dataset.unavailable);
      }
      await imported;
    }, { progress: element(Selectors.import) }), "import")
  };
}, "createActions");
export {
  createActions
};
//# sourceMappingURL=actions.dev.js.map
