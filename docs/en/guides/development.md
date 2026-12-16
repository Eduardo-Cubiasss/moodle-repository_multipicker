---
title: Development
summary: How the code is organised, and how to rebuild the scripts and the styles and run the tests of the Moodle 5.3 line.
order: 39
---

Server files multipicker is a repository plugin. `lib.php` holds `repository_multipicker`, which extends the Server files repository (`repository_local`) and keeps its listing, search and permissions. In a file manager, its listing returns an embedded page, `browser.php`, instead of a list of files: that page is the chooser, and it calls the web services of the plugin.

## Code map

| Path | What it holds |
|---|---|
| `lib.php` | The repository: opens the chooser in a file manager, works as Server files elsewhere, and copies an approved batch into the draft (`copy_to_area`) |
| `browser.php` | The embedded page of the chooser |
| `classes/external/` | The five web-service functions, one class each, over the shared base `api` |
| `classes/local/browser.php` | The scope of a chooser, the check of each source, the bounds of an import and the import itself (`apply`) |
| `classes/local/source_listing.php`, `source_tree.php` | One page of a folder, and the expansion of a selection into files |
| `classes/local/review_builder.php`, `destination_path.php` | Destination paths, duplicates, conflicts and the limits of the file manager |
| `classes/local/selection.php`, `preview.php` | The three modes of a selection (inspect, review and approve) and the short-lived snapshot of a review |
| `classes/local/input.php`, `scope_cache.php` | The strict formats of what the browser sends, and the session cache |
| `classes/output/review.php` | One level of the review |
| `classes/hook_listener.php` | Maps the AMD name `repository_multipicker/browser` to the ESM module `Picker` |
| `templates/browser/` | The shell of the chooser, its results, the review and the skeletons |
| `db/` | The capability, the session cache, the web-service functions and the hook callback |

## Scripts

In this line the chooser is written in TypeScript, as ES modules in `js/esm/src`, and the build that Moodle serves is committed in `js/esm/build`:

- `Picker.ts` is the entry point, `engine/actions.ts` holds the state of the selection and the review, and `components/PickerEvents.ts` and `components/PickerView.ts` hold the events and the drawing;
- `services/api.ts` calls the web services through `@moodle/lms/core/ajax` and renders the Mustache templates in the browser, and `services/native.ts` reads the options of the owning file manager and hands it the approved batch through the confirmation of the file picker, which it fills in and confirms without showing it;
- `lib/selectors.ts` and `types.ts` hold the shared selectors and types.

`browser.php` starts the chooser with `js_call_amd('repository_multipicker/browser', 'init', …)`. No AMD module has that name: the callback of the hook `before_requirejs_config` maps it to `Picker`, which RequireJS loads through the ESM bridge of Moodle (`core/esm!`).

Two small AMD modules remain in `amd/src`. `local/picker_host.js` and `local/theme.js` run in the page of the form, where the file picker of Moodle loads them, and carry its size, theme and colour mode into the chooser.

From the root of Moodle, check the types and rebuild both, as CI does:

```bash
npx grunt jsconfig
npx tsc --project public/repository/multipicker/tsconfig.json
npx grunt esm
npx grunt amd
```

## Styles

The styles are written in `styles.scss` and the partials of `scss/`, and compiled into `styles.css` with the Sass of a Moodle checkout:

```bash
node tools/build-styles.mjs /path/to/moodle          # writes styles.css
node tools/build-styles.mjs /path/to/moodle --check  # fails when styles.css is out of date or breaks Moodle stylelint
```

Do not edit `styles.css` by hand: CI checks that it is what the SCSS produces.

## Tests

The PHPUnit tests are in `tests/` and the Behat features in `tests/behat/`, tagged `@repository_multipicker`; `colour_modes.feature` covers the colour modes of Moodle 5.3. CI runs them with moodle-plugin-ci, together with the code checks of Moodle and the TypeScript build above.
