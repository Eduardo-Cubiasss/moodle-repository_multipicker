var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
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
import Selectors from "../lib/selectors";
const PAGE_SIZE = 30;
const text = /* @__PURE__ */ __name((root, key, value) => root.dataset[key].replace("{$a}", String(value)), "text");
const label = /* @__PURE__ */ __name((root, kind, value) => {
  if (value === 1) {
    return root.dataset[kind + "one"];
  }
  return value ? text(root, kind + "many", value) : root.dataset[kind + "none"];
}, "label");
const renderFileTotals = /* @__PURE__ */ __name((root, container, totals) => {
  container.querySelectorAll(Selectors.files).forEach((files) => {
    const total = totals.get(files.dataset.multipickerFiles);
    const value = total === void 0 ? "" : label(root, "filecount", total);
    if (files.textContent !== value) {
      files.textContent = value;
    }
  });
}, "renderFileTotals");
const paged = /* @__PURE__ */ __name((root, query, layout = root.dataset.layout) => layout !== "tree" && !query, "paged");
const pageCount = /* @__PURE__ */ __name((total) => Math.max(1, Math.ceil(total / PAGE_SIZE)), "pageCount");
const range = /* @__PURE__ */ __name((root, key, page, total) => root.dataset[key].replace("{from}", String(page * PAGE_SIZE + 1)).replace("{to}", String(Math.min(total, (page + 1) * PAGE_SIZE))).replace("{total}", String(total)), "range");
const ruleFor = /* @__PURE__ */ __name((rules, key, path) => {
  if (rules.has(key)) {
    return rules.get(key);
  }
  let value;
  let length = -1;
  rules.forEach((rule, other) => {
    if (other.startsWith("folder:") && path.startsWith(other.slice(7)) && other.length > length) {
      value = rule;
      length = other.length;
    }
  });
  return value;
}, "ruleFor");
const methodOf = /* @__PURE__ */ __name(({ reviewTypes, copymode, switched }, key, path) => {
  const rule = ruleFor(reviewTypes, key, path);
  if (rule && rule !== "retained") {
    return rule;
  }
  return copymode === "reference" !== switched.has(key) ? "reference" : "copy";
}, "methodOf");
const importableIn = /* @__PURE__ */ __name((node) => Number(node.dataset.files || 0) - Number(node.dataset.missing || 0), "importableIn");
const unseenMethods = /* @__PURE__ */ __name((rule, files, aliases) => {
  if (files <= 0) {
    return [];
  }
  if (rule && rule !== "retained") {
    return [rule];
  }
  return [...aliases > 0 ? ["reference"] : [], ...files - aliases > 0 ? ["copy"] : []];
}, "unseenMethods");
const methodsIn = /* @__PURE__ */ __name((state, container, rule, files, aliases, known) => {
  const methods = /* @__PURE__ */ new Set();
  let listed = 0;
  let listedAliases = 0;
  container.querySelectorAll(":scope > ul > " + Selectors.reviewNode).forEach((node) => {
    listed += importableIn(node);
    listedAliases += Number(node.dataset.references || 0);
    rowMethods(state, node, known).forEach((method) => methods.add(method));
  });
  if (container.querySelector(":scope > " + Selectors.reviewPage)) {
    unseenMethods(rule, files - listed, aliases - listedAliases).forEach((method) => methods.add(method));
  }
  return methods;
}, "methodsIn");
const rowMethods = /* @__PURE__ */ __name((state, node, known) => {
  if (!known.has(node)) {
    const key = node.querySelector(`:scope > ${Selectors.reviewRow} ${Selectors.reviewCheck}`).value;
    const path = node.dataset.path || "/";
    const files = importableIn(node);
    const aliases = Number(node.dataset.references || 0);
    const children = node.querySelector(":scope > " + Selectors.reviewChildren);
    let methods;
    if (files <= 0) {
      methods = /* @__PURE__ */ new Set();
    } else if (!children) {
      methods = /* @__PURE__ */ new Set([methodOf(state, key, path)]);
    } else if (children.dataset.loaded) {
      methods = methodsIn(state, children, ruleFor(state.reviewTypes, key, path), files, aliases, known);
    } else {
      methods = new Set(unseenMethods(ruleFor(state.reviewTypes, key, path), files, aliases));
    }
    known.set(node, methods);
  }
  return known.get(node);
}, "rowMethods");
const renderPicker = /* @__PURE__ */ __name((root, state) => {
  const {
    selected,
    excluded,
    parents,
    folderCounts,
    reviewChecks,
    reviewPaths,
    reviewFiles,
    reviewTypes,
    reviewAliases,
    references,
    count,
    importable,
    review,
    busy,
    counting,
    listing,
    query,
    page,
    total
  } = state;
  const element = /* @__PURE__ */ __name((selector) => root.querySelector(selector), "element");
  const write = /* @__PURE__ */ __name((selector, value) => {
    const target = element(selector);
    if (target.textContent !== value) {
      target.textContent = value;
    }
  }, "write");
  const isSelected = /* @__PURE__ */ __name((source) => {
    for (let depth = 0; source && depth < 100; depth++) {
      if (excluded.has(source)) {
        return false;
      }
      if (selected.has(source)) {
        return true;
      }
      source = parents.get(source) || "";
    }
    return false;
  }, "isSelected");
  const reviewedState = /* @__PURE__ */ __name((check) => {
    if (reviewChecks.has(check.value)) {
      return reviewChecks.get(check.value);
    }
    const path = check.closest(Selectors.reviewNode).dataset.path || "/";
    let checked = false;
    let length = -1;
    reviewChecks.forEach((value, key) => {
      if (key.startsWith("folder:") && path.startsWith(key.slice(7)) && key.length > length) {
        checked = value;
        length = key.length;
      }
    });
    return checked;
  }, "reviewedState");
  const drawPager = /* @__PURE__ */ __name(() => {
    const pager = element(Selectors.pagination);
    pager.hidden = review || listing || !paged(root, query) || pageCount(total) < 2;
    if (pager.hidden) {
      return;
    }
    write(Selectors.range, range(root, "range", page, total));
    element(Selectors.previous).disabled = busy || page === 0;
    element(Selectors.next).disabled = busy || page >= pageCount(total) - 1;
  }, "drawPager");
  root.querySelectorAll(Selectors.check).forEach((check) => {
    const imported = check.matches(Selectors.imported);
    check.checked = imported || isSelected(check.value);
    check.indeterminate = false;
    check.disabled = imported || busy;
  });
  [...root.querySelectorAll(Selectors.node)].reverse().forEach((node) => {
    const children = node.querySelector(Selectors.children);
    const check = node.querySelector(Selectors.check);
    if (!children || !check) {
      return;
    }
    const files = [...children.querySelectorAll(Selectors.check)].filter((file) => !file.matches(Selectors.imported));
    const any = files.some((file) => file.checked || file.indeterminate);
    const all = files.length > 0 && files.every((file) => file.checked && !file.indeterminate);
    const partial = check.checked ? files.some((file) => !file.checked || file.indeterminate) : any || (folderCounts[check.value] || 0) > 0;
    check.indeterminate = children.dataset.complete === "true" ? any && !all : partial;
    if (children.dataset.complete === "true") {
      check.checked = all;
    }
  });
  root.querySelectorAll(Selectors.check).forEach((check) => {
    const card = check.closest(Selectors.card);
    if (check.indeterminate) {
      card.dataset.selected = "mixed";
    } else if (check.checked && !check.matches(Selectors.imported)) {
      card.dataset.selected = "true";
    } else {
      delete card.dataset.selected;
    }
  });
  root.dataset.step = review ? "review" : "choose";
  write(Selectors.title, root.dataset[review ? "reviewtitle" : "choosetitle"]);
  write(Selectors.count, String(count));
  if (counting) {
    element(Selectors.selectionStatus).setAttribute("aria-busy", "true");
  } else {
    element(Selectors.selectionStatus).removeAttribute("aria-busy");
  }
  element(Selectors.selectionBar).classList.toggle("table-toolbar-selection", count > 0 || counting && selected.size > 0);
  write(Selectors.review, label(root, "review", count));
  element(Selectors.review).disabled = !count || busy || counting;
  element(Selectors.review).hidden = review;
  let importing = importable;
  reviewChecks.forEach((left, key) => {
    const path = reviewPaths.get(key) ?? key.slice(7);
    let above = false;
    let length = -1;
    reviewChecks.forEach((value, other) => {
      if (other !== key && other.startsWith("folder:") && path.startsWith(other.slice(7)) && other.length > length) {
        above = value;
        length = other.length;
      }
    });
    if (left !== above) {
      importing += (left ? -1 : 1) * (reviewFiles.get(key) || 0);
    }
  });
  importing = Math.max(0, importing);
  write(Selectors.importLabel, label(root, "import", importing));
  element(Selectors.import).hidden = !review;
  element(Selectors.import).disabled = busy || !importing;
  element(Selectors.reviewBack).hidden = !review;
  element(Selectors.reviewBack).disabled = busy;
  element(Selectors.selectionActions).hidden = review;
  element(Selectors.filters).hidden = review;
  element(Selectors.locationBar).hidden = review;
  drawPager();
  root.querySelectorAll(Selectors.more).forEach((more) => {
    more.disabled = busy;
  });
  element(Selectors.selectall).disabled = busy;
  element(Selectors.clear).disabled = busy || !selected.size && !excluded.size;
  element(Selectors.clearSearch).hidden = !query;
  element(Selectors.reviewActions).hidden = !review;
  root.querySelectorAll(Selectors.copyMode + "," + Selectors.preserve).forEach((control) => {
    control.disabled = busy;
  });
  root.querySelectorAll(Selectors.reviewCheck).forEach((check) => {
    const path = check.closest(Selectors.reviewNode).dataset.path || "/";
    reviewPaths.set(check.value, path);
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
  [...root.querySelectorAll(Selectors.reviewCheck + Selectors.reviewGroup)].reverse().forEach((check) => {
    const children = check.closest(Selectors.reviewNode).querySelector(":scope > " + Selectors.reviewChildren);
    if (!children?.dataset.loaded || children.querySelector(Selectors.reviewPage)) {
      return;
    }
    const rows = [...children.querySelectorAll(Selectors.reviewCheck)];
    if (rows.length) {
      const all = rows.every((row) => row.checked && !row.indeterminate);
      check.checked = all;
      check.indeterminate = !all && rows.some((row) => row.checked || row.indeterminate);
    }
  });
  const known = /* @__PURE__ */ new Map();
  root.querySelectorAll(Selectors.reviewNode).forEach((node) => {
    const methods = rowMethods(state, node, known);
    const row = node.querySelector(":scope > " + Selectors.reviewRow);
    const button = row.querySelector(Selectors.rowMethod);
    button.hidden = !references || !methods.size;
    button.disabled = busy;
    button.querySelectorAll(Selectors.shows).forEach((word) => {
      word.hidden = !methods.has(word.dataset.multipickerShows);
    });
    row.querySelectorAll(Selectors.method).forEach((chip) => {
      chip.hidden = references || !methods.has(chip.dataset.multipickerMethod);
    });
  });
  if (review) {
    const methods = methodsIn(state, element(Selectors.results), reviewTypes.get("folder:/"), importable, reviewAliases, known);
    root.querySelectorAll(Selectors.copyMode).forEach((radio) => {
      radio.checked = methods.size === 1 && methods.has(radio.value);
    });
  }
  root.querySelectorAll(Selectors.folderCount).forEach((badge) => {
    const files = folderCounts[badge.dataset.multipickerFolderCount] || 0;
    const description = text(root, "folderselection", files);
    badge.querySelector(Selectors.folderTotal).textContent = String(files);
    badge.querySelector(Selectors.folderLabel).textContent = description;
    badge.title = description;
    badge.hidden = !files;
  });
}, "renderPicker");
export {
  PAGE_SIZE,
  label,
  methodsIn,
  pageCount,
  paged,
  range,
  renderFileTotals,
  renderPicker,
  rowMethods,
  ruleFor,
  text
};
//# sourceMappingURL=PickerView.dev.js.map
