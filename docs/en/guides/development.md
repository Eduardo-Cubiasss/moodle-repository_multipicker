---
title: Development
summary: How the code is organised, and how to rebuild the scripts and the styles and run the tests of the Moodle 4.0 to 5.2 line.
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
| `templates/browser/` | The shell of the chooser, its results, the review and the skeletons |
| `db/` | The capability, the session cache and the web-service functions |

## Scripts

The chooser is written as AMD modules in `amd/src`:

- `browser.js` is the entry point, and `local/controller.js`, `local/actions.js` and `local/listeners.js` hold its state and its events;
- `local/repository.js` calls the web services and `local/native.js` reads the options of the owning file manager and hands it the approved batch through the confirmation of the file picker, which it fills in and confirms without showing it;
- `local/picker_host.js` and `local/theme.js` run in the page of the form, around the file picker of Moodle, and carry its size, theme and colours into the chooser.

Rebuild `amd/build` from the folder of the plugin:

```bash
cd /path/to/moodle/repository/multipicker   # public/repository/multipicker in Moodle 5.1 and 5.2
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

The PHPUnit tests are in `tests/` and the Behat features in `tests/behat/`, tagged `@repository_multipicker`. CI runs them with moodle-plugin-ci, together with the code checks of Moodle, on both ends of the supported range and on every LTS release between them.
