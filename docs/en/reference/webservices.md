---
title: Web-service functions
summary: The five functions the chooser calls, what each one does, and why they are not an integration API.
order: 43
---

The chooser talks to Moodle through five web-service functions. They are AJAX functions of the browser, not an external service: the plugin defines no service and issues no tokens.

Each call carries a **scope**, a random key that the repository creates when a person opens it from a file manager. The scope is kept in the session of that person and binds the call to them, to the context of the form, to the repository and to the draft of the file manager. Every function checks it again, together with `repository/multipicker:view`, before it does anything. A call from another session, or once the scope has expired after one hour, fails with "This selection is unavailable or has expired".

## Functions

| Function | Type | What it does |
|---|---|---|
| `repository_multipicker_get_listing` | read | One page of a folder, or of a search, of Server files: the files and folders, the route and the pager |
| `repository_multipicker_count_files` | read | The files inside the folders of one page that show their number: activities and the folders inside them, at most 30. It stops at 2,000 file-browser lookups, 500 for one folder, and leaves out the folders past them |
| `repository_multipicker_select_all` | read | Every file and folder of a folder, or of every page of a search, for **Select all files**; at most 500 |
| `repository_multipicker_prepare_selection` | write | Works out a selection in one of three modes: `inspect` counts its files, `review` returns the first level of the review, `approve` checks it once more and returns the single entry the file picker of Moodle imports |
| `repository_multipicker_get_review_level` | read | One page, 30 rows, of a folder of the review, with the import method of each file |

All five require `repository/multipicker:view` in the context of the form.

The chooser keeps every page of `get_listing` it receives while it is open, so going back to a folder, changing the view or opening the tree above a folder asks for nothing again. In the review, unchecking rows and choosing the import method ask for nothing either: each row carries the files and aliases it holds, so the chooser counts what will be imported. They reach the server when the review is left, imported or made again for **Keep folders**.

## What travels

- **Sources** are the encoded file paths of Server files, the same that Moodle's file picker uses. The plugin accepts only that format and resolves each source through Moodle's file browser, so a source the person cannot read is refused.
- **The selection** that `prepare_selection` receives holds the selected sources, the sources left out of selected folders, the destination folder, **Keep folders**, the import method of the selection (`copy` or `reference`), the sources that take the other method, and the maximum number of files of the file manager. With it, `prepare_selection` may receive the rules of the review: the unchecked rows, and the rows given a method. It turns them into sources left out and sources with the other method, and returns both. When the review is made again for **Keep folders**, it reads the rules in the review they come from and, instead of leaving the unchecked rows out, returns them as rows of the new review.
- **The approval** is stored in the session as a fingerprint of every file the import will create. When the file picker imports it, the selection is worked out again and must give the same fingerprint, or nothing is written.

The functions return what the chooser draws, and may change with it. They are documented here to review the plugin and to understand its checks, not to be called by other software.
