<div align="center">

<img src="pix/icon.svg" width="96" alt="Server files multipicker icon">

# Server files multipicker for Moodle

*Select several Server files and folders in one import*

[![Release](https://img.shields.io/github/v/release/didactika/moodle-repository_multipicker?filter=v*-m400&style=flat-square)](https://github.com/didactika/moodle-repository_multipicker/releases)
[![Moodle](https://img.shields.io/badge/Moodle-4.0%E2%80%935.2-f98012?style=flat-square&logo=moodle&logoColor=white)](https://moodle.org)
[![PHP](https://img.shields.io/badge/PHP-7.4+-777bb4?style=flat-square&logo=php&logoColor=white)](https://www.php.net)
[![License](https://img.shields.io/badge/License-GPL_v3-blue?style=flat-square)](LICENSE)

[Overview](#overview) • [Installation](#installation) • [Usage](#usage) • [Configuration](#configuration) • [Troubleshooting](#troubleshooting)

</div>

Server files multipicker (**repository_multipicker**) adds multiple selection to Moodle's Server files repository. Teachers can select several files and folders, review the resulting files and import them into the activity's normal filemanager. It works independently and needs no local companion.

## Overview

The repository uses the same accessible files, directories and search as Server files. It adds cards, list and expandable tree views with a shared selection. Folders remain collapsed until opened, and only the requested branch is loaded.

- Select files and recursive folders together, including results from other pages.
- Search without losing the selection, and clear the search independently.
- Keep the source folders or place the resulting files in the current destination directory.
- Copy files or create aliases, file by file, when the owning control supports references.
- Review the resulting paths before importing; existing identical files are skipped and conflicting paths are reported.
- Preserve the source author and licence, and respect the owning form’s file types, file count and storage limits.

## Installation

**Requirements:** Moodle 4.0–5.2, PHP 7.4 or newer, and the database requirements of the selected Moodle release.

**From a release:** download the matching release ZIP, open **Site administration → Plugins → Install plugins**, upload the package and follow the prompts.

**From Git:**

```bash
cd /path/to/moodle
git clone --branch MOODLE_400_STABLE https://github.com/didactika/moodle-repository_multipicker.git repository/multipicker
php admin/cli/upgrade.php --non-interactive
```

Enable **Server files multipicker** under **Site administration → Plugins → Repositories → Manage repositories**.

## Usage

1. Open **Add files** in the activity’s filemanager and choose **Server files multipicker**.
2. Browse or search, and use cards, list or tree to select the files and folders you need.
3. Choose **Review** (the button says how many files the selection produces).
4. In the review, every row starts checked and every checked file is imported. Uncheck what you do not want, choose whether to keep folders and, as the Server files picker offers it for a single file, the import method, which goes to the checked files. Then choose **Import**.
5. Save the owning Moodle form normally. Cancelling that form follows Moodle’s normal draft-file behavior.

## Configuration

The repository has no settings page. Its name, **Server files multipicker**, comes from Moodle’s language strings; to rename it, customise the `pluginname` string of `repository_multipicker` under **Site administration → Language → Language customisation**.

The plugin includes its strings in English, Spanish (`es`), French (`fr`), Portuguese (`pt`) and Italian (`it`). Each translation uses the terms of the Moodle language pack for that language, so the name follows the one that pack gives to Server files: for example, **Archivos locales (selección múltiple)** in Spanish. Moodle shows a translation when the language pack of that language is installed. If an installed language pack translates the plugin as well, its strings take precedence.

The **repository/multipicker:view** capability permits use of the chooser. Editing teachers and managers have it by default, and it can be overridden in a course or activity. Moodle’s File Browser permissions continue to decide which source files each user can access; repository access grants no extra access to private material.

Destination limits come from the owning filemanager. A folder that would exceed those limits is rejected before import. Aliases remain linked to their original source and are offered only when the control permits references.

Folder badges count the resulting selected files. The tree opens directories on demand and shares the same selection as cards and list. Switching to the tree from inside a folder shows the folders above it, opened down to that folder, and switching back shows that folder again. The pages already listed are kept while the chooser is open, so going back to a folder or changing the view does not ask the server again. Folder preservation also retains the source-relative path of individually selected files; disable it to copy directly into the destination path.

## Large selections and long paths

Select all files includes all accessible results in the current directory or search, on every page. Files the file manager already holds, with the same name and content, are shown ticked in grey: they cannot be selected, Select all files leaves them out and a selected folder does not import them again. Review starts with collapsed folders and loads their direct children on demand, 30 rows at a time. File counts cover the whole selection, and unchecking a folder includes unopened descendants. Rows are left out by unchecking them; the Import button counts the checked files without asking the server.

The chooser respects native destination limits and bounds traversal to 500 selected roots, 10,000 visited nodes and 5,000 resulting files. Long source folder names are abbreviated consistently to fit Moodle's native destination path field. Very deep tails may be grouped under one abbreviated directory; filenames, content and source metadata are preserved. Approval and import always recheck live sources and the destination.

## Troubleshooting

| Problem | Check |
|---|---|
| A source is absent | The same File Browser permissions and file-type restrictions apply as in Server files |
| A selection exceeds a limit | The message names the limit. Remove files or folders, import in several steps, or change the owning form’s allowed limits |
| A file is marked **Content missing** in the review | Its content is absent from the server file storage. It is skipped and the other files are imported; restore the site’s file storage to import it |
| A destination path conflicts | Clear that source from the selection or choose another destination directory |
| A session expired | Reopen the repository and review the current files before importing |
| A draft imported with an older version fails when saving the Folder form | Remove that failed draft selection and import it again after updating the plugin; new imports use Moodle's native draft source format |

## Design

The chooser follows the [Didactika design system](https://moodle-design.didactika.org/) v1.0.1 on every supported release, Bootstrap 4 (Moodle 4.0–4.5) and Bootstrap 5 (Moodle 5.0–5.2). It uses these components and patterns:

- **Guided flow** in two steps, each with a title that names its decision: *Choose files and folders* and *Review the import*. The step's only filled button says what it does and how many files it affects.
- **Search** field with a clear button; it waits 300 ms after typing stops.
- **Segmented control** for the cards, list and tree views, with Moodle icons of the same weight; the chosen view is tinted.
- **Breadcrumb** for the open folder, with the full route as its title. It is the way up: each folder above the open one is a button that opens it.
- **Pager** of the cards and the list: the range ("31–60 of 75") and the previous and next arrows, 30 files and folders per page. It appears only when there is more than one page. The tree and search results go on with **Show more** instead, like the branches of the tree, because a search of Server files has no total.
- **Bulk selection bar** with the count and, at its end and always together, Select all files and the icon button that clears the selection; on a phone they go under the count, at its start. All the cards of a page are as tall as the tallest one. Cards, rows and branches show rest, pointer, chosen, partly chosen and keyboard focus differently; a folder with chosen files carries their number on the corner of its icon.
- **Import options** set out as Moodle's Server files picker sets out the options of a file. The import method goes to the checked rows and each file shows its own; when the checked files mix methods, neither is selected.
- **Review list** that scrolls as one section under the title, with the bar of Select all files held at its top and the foot always in view. Every row starts checked, keeps the same margin on both sides and ends with the chevron of a folder; a partly checked folder shows a dash. On a phone, Import follows Back to selection at the start of the foot.
- **Badges and icon tiles** for kinds and states, always with text or an accessible name as well as colour. An activity shows its type (Folder) in grey under its name, and an activity or a folder inside one also the files it holds, counted once the page is on show (courses and categories are not counted); the breadcrumb shows only the names.
- **States**:
  - Skeletons in the shape of the content.
  - Reloads dim first and show a skeleton only after 300 ms.
  - A change of the selection shows at once and is counted without holding the chooser; when the count takes longer than 300 ms, a small spinner shows in the count of the selection. A change past a limit goes back to the last counted selection. **Select all** shows its own spinner only while it collects the results of a search.
  - Empty states for an empty folder, a search without results, and a selection that is no longer available.
  - Load errors take the place of the content and offer **Try again**.

The styles are written in `styles.scss` and `scss/` and compiled into `styles.css` with the Sass of a Moodle checkout:

```bash
node tools/build-styles.mjs /path/to/moodle          # writes styles.css
node tools/build-styles.mjs /path/to/moodle --check  # fails when styles.css is out of date or breaks Moodle stylelint
```

### Theme colours

The chooser never writes a colour of its own: every colour is derived from the active theme's Bootstrap variables, so the theme and its colour mode restyle it. Folder and file icons inherit native text colours. The embedded background matches the owning picker surface, including live theme changes. Embedded pickers inherit the owning page's mode and runtime Bootstrap overrides, including changes while the picker remains open.

This distribution retains native Moodle 4.0–5.2 theme behaviour. It does not add the experimental Moodle 5.3 mode switcher to older cores.

## Getting help

Open an [issue](https://github.com/didactika/moodle-repository_multipicker/issues) with your Moodle and PHP versions, the source activity, the destination form and the expected and actual behavior.
