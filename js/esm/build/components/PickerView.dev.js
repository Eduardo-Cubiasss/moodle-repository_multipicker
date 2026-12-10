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
const paged = /* @__PURE__ */ __name((root, query, layout = root.dataset.layout) => layout !== "tree" && !query, "paged");
const pageCount = /* @__PURE__ */ __name((total) => Math.max(1, Math.ceil(total / PAGE_SIZE)), "pageCount");
const range = /* @__PURE__ */ __name((root, key, page, total) => root.dataset[key].replace("{from}", String(page * PAGE_SIZE + 1)).replace("{to}", String(Math.min(total, (page + 1) * PAGE_SIZE))).replace("{total}", String(total)), "range");
const renderPicker = /* @__PURE__ */ __name((root, state) => {
  const {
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
  } = state;
  const element = /* @__PURE__ */ __name((selector) => root.querySelector(selector), "element");
  const label = /* @__PURE__ */ __name((kind, value) => {
    if (value === 1) {
      return root.dataset[kind + "one"];
    }
    return value ? text(root, kind + "many", value) : root.dataset[kind + "none"];
  }, "label");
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
    check.checked = isSelected(check.value);
    check.indeterminate = false;
    check.disabled = busy;
  });
  [...root.querySelectorAll(Selectors.node)].reverse().forEach((node) => {
    const children = node.querySelector(Selectors.children);
    const check = node.querySelector(Selectors.check);
    if (!children || !check) {
      return;
    }
    const files = [...children.querySelectorAll(Selectors.check)];
    const any = files.some((file) => file.checked || file.indeterminate);
    const all = files.length > 0 && files.every((file) => file.checked && !file.indeterminate);
    check.indeterminate = children.dataset.complete === "true" ? any && !all : !check.checked && (folderCounts[check.value] || 0) > 0;
    if (children.dataset.complete === "true") {
      check.checked = all;
    }
  });
  root.querySelectorAll(Selectors.check).forEach((check) => {
    const card = check.closest(Selectors.card);
    if (check.indeterminate) {
      card.dataset.selected = "mixed";
    } else if (check.checked) {
      card.dataset.selected = "true";
    } else {
      delete card.dataset.selected;
    }
  });
  root.dataset.step = review ? "review" : "choose";
  write(Selectors.title, root.dataset[review ? "reviewtitle" : "choosetitle"]);
  write(Selectors.count, String(count));
  element(Selectors.selectionBar).classList.toggle("table-toolbar-selection", count > 0);
  element(Selectors.clear).classList.toggle("invisible", !selected.size && !excluded.size);
  write(Selectors.review, label("review", count));
  element(Selectors.review).disabled = !count || busy;
  element(Selectors.review).hidden = review;
  write(Selectors.import, label("import", importable));
  element(Selectors.import).hidden = !review;
  element(Selectors.import).disabled = busy || !importable;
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
  element(Selectors.clear).disabled = busy;
  element(Selectors.clearSearch).hidden = !query;
  element(Selectors.reviewActions).hidden = !review;
  element(Selectors.remove).disabled = busy || ![...reviewChecks.values()].some(Boolean);
  root.querySelectorAll(Selectors.copyMode + "," + Selectors.preserve).forEach((control) => {
    control.disabled = busy;
  });
  root.querySelectorAll(Selectors.reviewCheck).forEach((check) => {
    const path = check.closest(Selectors.reviewNode).dataset.path || "/";
    reviewPaths.set(check.value, path);
    check.checked = !!reviewedState(check);
    check.indeterminate = false;
    if (check.matches(Selectors.reviewGroup)) {
      reviewChecks.forEach((value, key) => {
        if (key !== check.value && (reviewPaths.get(key) || key.slice(7)).startsWith(path) && value !== check.checked) {
          check.indeterminate = true;
        }
      });
    }
  });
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
  pageCount,
  paged,
  range,
  renderPicker,
  text
};
//# sourceMappingURL=PickerView.dev.js.map
