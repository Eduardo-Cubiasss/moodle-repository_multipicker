var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Chooser web services, with the templates of the shell rendered in the browser.
 * @module repository_multipicker/services/api
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import { fetchOne } from "@moodle/lms/core/ajax";
import { requireAsync } from "@moodle/lms/core/amd";
const call = /* @__PURE__ */ __name(async (methodname, args) => {
  try {
    return await fetchOne({ methodname, args });
  } catch (exception) {
    const failure = exception;
    const error = new Error(failure?.message || String(exception));
    error.errorcode = failure?.errorcode || "";
    throw error;
  }
}, "call");
const render = /* @__PURE__ */ __name(async (name, context) => (await requireAsync("core/templates")).render("repository_multipicker/browser/" + name, context), "render");
const renderReview = /* @__PURE__ */ __name(async (level) => level ? render("review", level) : "", "renderReview");
const renderNodes = /* @__PURE__ */ __name((cards, query, nested) => render("results", { cards, query, nested }), "renderNodes");
const request = /* @__PURE__ */ __name(async (scope, fields) => {
  const { action, ...args } = fields;
  if (action === "list") {
    const response2 = await call("repository_multipicker_get_listing", {
      scope,
      path: args.path || "",
      page: args.page || 0,
      query: args.query || "",
      draftid: args.draftid || 0
    });
    const html = await renderNodes(response2.cards, String(args.query || ""), !!args.nested);
    return { ...response2, html, sources: response2.selection ?? null };
  }
  if (action === "counts") {
    const response2 = await call(
      "repository_multipicker_count_files",
      { scope, sources: args.sources }
    );
    return { totals: response2.counts };
  }
  if (action === "selectall") {
    return call("repository_multipicker_select_all", {
      scope,
      path: args.path || "",
      query: args.query || "",
      draftid: args.draftid || 0
    });
  }
  if (action === "reviewchildren") {
    const level = await call("repository_multipicker_get_review_level", {
      scope,
      path: args.path || "/",
      page: args.page || 0
    });
    return { html: await renderReview(level) };
  }
  const selection = {
    sources: args.sources,
    excluded: args.excluded,
    maxfiles: args.maxfiles,
    basepath: args.basepath,
    preservefolders: !!args.preservefolders,
    copymode: args.copymode,
    switched: args.switched || []
  };
  const rules = Object.fromEntries(["removed", "kept", "aliased", "copied", "retained"].map((key) => [key, args[key] ?? []]));
  const response = await call("repository_multipicker_prepare_selection", {
    scope,
    mode: action,
    selection,
    ...rules,
    draftid: args.draftid || 0,
    relayout: !!args.relayout
  });
  const counts = {};
  response.counts.forEach(({ source, count }) => {
    counts[source] = count;
  });
  return { ...response, counts, html: await renderReview(response.review) };
}, "request");
export {
  renderNodes,
  request
};
//# sourceMappingURL=api.dev.js.map
