---
title: Web-service functions
summary: The four functions the chooser calls, what each one does, and why they are not an integration API.
order: 43
---

The chooser talks to Moodle through four web-service functions. They are AJAX functions of the browser, not an external service: the plugin defines no service and issues no tokens.

Each call carries a **scope**, a random key that the repository creates when a person opens it from a file manager. The scope is kept in the session of that person and binds the call to them, to the context of the form, to the repository and to the draft of the file manager. Every function checks it again, together with `repository/multipicker:view`, before it does anything. A call from another session, or once the scope has expired after one hour, fails with "This selection is unavailable or has expired".

## Functions

| Function | Type | What it does |
|---|---|---|
| `repository_multipicker_get_listing` | read | One page of a folder, or of a search, of Server files: the files and folders, the route and the pager |
| `repository_multipicker_select_all` | read | Every file and folder of a folder, or of every page of a search, for **Select all files**; at most 500 |
| `repository_multipicker_prepare_selection` | write | Works out a selection in one of three modes: `inspect` counts its files, `review` returns the first level of the review, `approve` checks it once more and returns the single entry the file picker of Moodle imports |
| `repository_multipicker_get_review_level` | read | One page, 30 rows, of a folder of the review |

All four require `repository/multipicker:view` in the context of the form.

## What travels

- **Sources** are the encoded file paths of Server files, the same that Moodle's file picker uses. The plugin accepts only that format and resolves each source through Moodle's file browser, so a source the person cannot read is refused.
- **The selection** that `prepare_selection` receives holds the selected sources, the sources left out of selected folders, the destination folder, **Keep folders**, the import method (`copy` or `reference`) and the maximum number of files of the file manager.
- **The approval** is stored in the session as a fingerprint of every file the import will create. When the file picker imports it, the selection is worked out again and must give the same fingerprint, or nothing is written.

The functions return what the chooser draws, and may change with it. They are documented here to review the plugin and to understand its checks, not to be called by other software.
