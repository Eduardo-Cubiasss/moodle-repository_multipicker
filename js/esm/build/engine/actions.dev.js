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
import { pageCount, paged, range, renderPicker, text } from "../components/PickerView";
import Selectors from "../lib/selectors";
import { request } from "../services/api";
import { options } from "../services/native";
const SKELETON_DELAY = 300;
const createActions = /* @__PURE__ */ __name((root) => {
  const selected = /* @__PURE__ */ new Set();
  const excluded = /* @__PURE__ */ new Set();
  const parents = /* @__PURE__ */ new Map();
  let listingSources;
  let folderCounts = {};
  const reviewChecks = /* @__PURE__ */ new Map();
  const reviewPaths = /* @__PURE__ */ new Map();
  const scope = root.dataset.scope;
  const element = /* @__PURE__ */ __name((selector) => root.querySelector(selector), "element");
  const results = element(Selectors.results);
  let path = "";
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
    count,
    importable,
    review,
    busy,
    listing,
    query,
    page,
    total
  }), "sync");
  const copyMode = /* @__PURE__ */ __name(() => element(Selectors.copyModeChecked)?.value || "copy", "copyMode");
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
      copymode: copyMode(),
      preservefolders: element(Selectors.preserve).checked ? 1 : 0
    };
  }, "fields");
  const registerChildren = /* @__PURE__ */ __name((container, source) => {
    container.querySelectorAll(":scope > .multipicker-items > .multipicker-node > .card " + Selectors.check).forEach((check) => parents.set(check.value, source));
  }, "registerChildren");
  const locate = /* @__PURE__ */ __name((response) => {
    const location = element(Selectors.location);
    const crumbs = response.crumbs?.length ? response.crumbs : [{ name: response.location || "", path: "" }].filter((crumb) => crumb.name);
    location.title = response.location || "";
    location.querySelector(".breadcrumb").replaceChildren(...crumbs.map((crumb, index) => {
      const item = document.createElement("li");
      item.className = "breadcrumb-item";
      if (index === crumbs.length - 1) {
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
  const list = /* @__PURE__ */ __name(async ({ silent = false } = {}) => {
    const requestedQuery = query;
    const response = await request(scope, { action: "list", path, page, query, draftid: options()?.itemid || 0 });
    if (requestedQuery !== query) {
      pendingSearch = true;
      return;
    }
    await paint(response.html);
    if (!paged(root, query) && response.next) {
      results.append(moreButton());
    }
    listingSources = response.sources;
    registerChildren(results, path);
    pages = { previous: !!response.previous, next: !!response.next };
    total = Math.max(0, response.total ?? 0);
    locate(response);
    const changed = review;
    review = false;
    if (changed) {
      element(Selectors.title).focus();
    }
    if (!silent) {
      announce(text(root, "shown", (response.cards || []).length));
    }
  }, "list");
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
    if (lost && focused instanceof HTMLElement && focused.isConnected && !focused.disabled && focused !== document.body) {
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
  const inspect = /* @__PURE__ */ __name(async () => {
    const response = selected.size ? await request(scope, fields("inspect")) : { count: 0, counts: {} };
    count = response.count || 0;
    folderCounts = response.counts || {};
  }, "inspect");
  const changeSelection = /* @__PURE__ */ __name((mutate) => run(async () => {
    const oldSelection = [...selected];
    const oldExclusions = [...excluded];
    mutate();
    sync();
    try {
      await inspect();
    } catch (error) {
      selected.clear();
      excluded.clear();
      oldSelection.forEach((source) => selected.add(source));
      oldExclusions.forEach((source) => excluded.add(source));
      throw error;
    }
  }, { progress: element(Selectors.selectionStatus) }), "changeSelection");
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
  }, { load: true, mode: "fresh" }), "navigate");
  const layout = /* @__PURE__ */ __name((view) => {
    if (!["cards", "list", "tree"].includes(view)) {
      return;
    }
    const crossing = paged(root, query) !== paged(root, query, view);
    const restart = crossing && page > 0;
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
      void run(list, { load: true, mode: "fresh" });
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
  }, { load: true, mode: "fresh" }), "goTo");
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
  const tree = /* @__PURE__ */ __name((button, nextPage = 0) => run(async () => {
    const node = button.closest(Selectors.node);
    const children = node.querySelector(Selectors.children);
    if (children.dataset.loaded && !nextPage) {
      children.hidden = !children.hidden;
    } else {
      const source = node.dataset.source;
      node.querySelector(Selectors.treePage)?.remove();
      const wasHidden = children.hidden;
      children.hidden = false;
      let response;
      try {
        response = await loadBranch(children, "browse", null, () => request(scope, {
          action: "list",
          path: source,
          page: nextPage,
          draftid: options()?.itemid || 0,
          nested: true
        }));
      } catch (error) {
        children.hidden = wasHidden;
        throw error;
      }
      children.insertAdjacentHTML("beforeend", response.html);
      registerChildren(children, source);
      if (response.next) {
        const more = document.createElement("button");
        more.type = "button";
        more.className = "btn btn-sm btn-link";
        more.dataset.multipickerTreepage = String(nextPage + 1);
        more.textContent = root.dataset.showmore;
        children.append(more);
      }
      children.dataset.complete = String(!response.next);
      children.dataset.loaded = "true";
    }
    node.querySelector(Selectors.open)?.setAttribute("aria-expanded", String(!children.hidden));
  }, { load: true }), "tree");
  const applyReview = /* @__PURE__ */ __name((response) => {
    reviewChecks.clear();
    reviewPaths.clear();
    approvedFile = response.file;
    count = response.count || 0;
    importable = response.importable || 0;
    folderCounts = response.counts || {};
    applied = { copymode: copyMode(), preserve: element(Selectors.preserve).checked };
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
      const checked = check.checked;
      const branch = /* @__PURE__ */ new Set([check.value]);
      return changeSelection(() => {
        if (checked) {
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
        }
      });
    }, "toggle"),
    clear: /* @__PURE__ */ __name(() => changeSelection(() => {
      selected.clear();
      excluded.clear();
    }), "clear"),
    selectAll: /* @__PURE__ */ __name(() => run(async () => {
      const old = [...selected];
      const oldExcluded = [...excluded];
      try {
        const response = !query && listingSources ? { sources: listingSources } : await request(scope, { action: "selectall", path, query, draftid: options()?.itemid || 0 });
        (response.sources || []).forEach((source) => {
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
        old.forEach((source) => selected.add(source));
        oldExcluded.forEach((source) => excluded.add(source));
        throw error;
      }
    }, { progress: element(Selectors.selectall) }), "selectAll"),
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
    // The options change what the review shows, so the review is made again with them; if they cannot be used, the ones
    // the review was made with come back.
    options: /* @__PURE__ */ __name(() => run(async () => {
      const previous = applied;
      try {
        const response = await request(scope, fields("review"));
        await paint(response.html);
        applyReview(response);
      } catch (error) {
        setOptions(previous);
        throw error;
      }
    }, { mode: "reload", shape: "review" }), "options"),
    reviewBack: /* @__PURE__ */ __name(() => run(list, { load: true, mode: "fresh" }), "reviewBack"),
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
        response = await request(scope, { action: "list", path, page: requested, query, draftid: options()?.itemid || 0 });
      } finally {
        placeholder.remove();
      }
      const holder = document.createElement("div");
      holder.innerHTML = response.html;
      const nodes = [...holder.querySelector(".multipicker-items")?.children || []];
      results.querySelector(":scope > .multipicker-items")?.append(...nodes);
      page = requested;
      pages = { previous: true, next: !!response.next };
      registerChildren(results, path);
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
            path: node.dataset.path,
            aliases: copyMode() === "reference" ? 1 : 0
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
        page: Number(button.dataset.multipickerReviewpage),
        aliases: copyMode() === "reference" ? 1 : 0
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
      reviewChecks.set(check.value, check.checked);
      sync();
    }, "reviewCheck"),
    reviewSelectAll: /* @__PURE__ */ __name(() => {
      reviewChecks.clear();
      reviewChecks.set("folder:/", true);
      sync();
    }, "reviewSelectAll"),
    reviewClear: /* @__PURE__ */ __name(() => {
      reviewChecks.clear();
      sync();
    }, "reviewClear"),
    remove: /* @__PURE__ */ __name((sources = []) => run(async () => {
      const removed = sources.length ? sources : [...reviewChecks].filter(([, value]) => value).map(([key]) => key);
      const kept = sources.length ? [] : [...reviewChecks].filter(([, value]) => !value).map(([key]) => key);
      const response = await request(scope, { ...fields("review"), removed, kept });
      excluded.clear();
      (response.excluded || []).forEach((source) => excluded.add(source));
      if (response.count) {
        await paint(response.html || "");
        applyReview(response);
        announce(text(root, "toimport", importable));
        return;
      }
      reviewChecks.clear();
      reviewPaths.clear();
      count = 0;
      importable = 0;
      selected.clear();
      excluded.clear();
      folderCounts = {};
      await list();
    }, { mode: "reload", shape: "review" }), "remove"),
    "import": /* @__PURE__ */ __name(() => run(async () => {
      const response = await request(scope, fields("approve"));
      approvedFile = response.file;
      window.parent.M.core_filepicker.select_file(approvedFile);
      const confirmation = window.parent.document.querySelector(".file-picker.fp-select .fp-select-confirm");
      if (!confirmation) {
        throw new Error(root.dataset.unavailable);
      }
      confirmation.click();
    }), "import")
  };
}, "createActions");
export {
  createActions
};
//# sourceMappingURL=actions.dev.js.map
