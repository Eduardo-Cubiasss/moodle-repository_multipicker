var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Native filemanager options and embedded chooser presentation.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
const ANSWER_DELAY = 250;
const options = /* @__PURE__ */ __name(() => window.parent.M?.core_filepicker?.active_filepicker?.options, "options");
const deliver = /* @__PURE__ */ __name((file) => {
  const parent = window.parent;
  const picker = parent.M?.core_filepicker?.active_filepicker;
  const dialogue = picker?.selectui;
  const select = picker?.selectnode?.getDOMNode?.();
  const confirmation = select?.querySelector(".fp-select-confirm");
  if (!dialogue || !select || !confirmation) {
    return null;
  }
  const own = Object.prototype.hasOwnProperty.call(dialogue, "show");
  const show = dialogue.show;
  dialogue.show = () => dialogue;
  try {
    parent.M.core_filepicker.select_file(file);
  } finally {
    if (own) {
      dialogue.show = show;
    } else {
      Reflect.deleteProperty(dialogue, "show");
    }
  }
  return new Promise((resolve) => {
    let timer = 0;
    const end = /* @__PURE__ */ __name(() => {
      window.clearTimeout(timer);
      marked.disconnect();
      requested.disconnect();
      resolve();
    }, "end");
    const marked = new MutationObserver(() => {
      if (!select.classList.contains("loading")) {
        end();
      }
    });
    const requested = new parent.PerformanceObserver((entries) => {
      if (entries.getEntries().some((entry) => entry.name.includes("/repository/repository_ajax.php?action=download"))) {
        timer = window.setTimeout(end, ANSWER_DELAY);
      }
    });
    marked.observe(select, { attributes: true, attributeFilter: ["class"] });
    requested.observe({ type: "resource" });
    confirmation.click();
    if (!select.classList.contains("loading")) {
      end();
    }
  });
}, "deliver");
const mount = /* @__PURE__ */ __name((root) => {
  root.ownerDocument.body.classList.add("multipicker-embedded");
  const parent = window.parent;
  const object = window.frameElement;
  const host = object?.closest(".file-picker");
  if (object && host) {
    parent.require(
      ["repository_multipicker/local/picker_host"],
      (adapter) => adapter.mount(object)
    );
  }
}, "mount");
export {
  deliver,
  mount,
  options
};
//# sourceMappingURL=native.dev.js.map
