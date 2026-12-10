# Changelog

## [Unreleased]

## [1.0.0-m503] - 2026-10-14

First release of the Moodle 5.3 line, on `main`. The Moodle 4.0 to 5.2 line is on `MOODLE_400_STABLE` (1.0.0-m400).

### Added

- Multiple selection in the Server files repository of Moodle: files and recursive folders can be selected together, including results from other pages, with cards, list and expandable tree views that load only the branch that is open.
- Search that keeps the selection and can be cleared on its own; keeping the source folders or placing the files in the current destination; copying files or creating aliases when the owning control supports references.
- A review of the resulting paths before importing, with Select all and Clear selection: identical files are skipped, conflicting paths are reported and files whose stored content is missing are marked and left out of the import; the source author and licence are kept and the file types, file count and storage limits of the owning form are respected, and every limit message names the limit that was exceeded.
- Destination folders that mirror only the levels Server files shows while browsing, so an activity's only file area and hidden course categories do not become folders.
- Navigable breadcrumbs, a loading indicator and a file picker dialogue that fits the viewport.
- Colours and components that follow the active theme and its colour modes.
- The interface is written in TypeScript and ESM, with the React browser integration of Moodle 5.3; it renders its Mustache templates in the browser and calls Moodle web services through `@moodle/lms/core/ajax`, with the same features as the 4.0 to 5.2 line.
- No settings page: the name, "Server files multipicker", comes from the language strings.

### Security

- Every request checks the owning course and activity as core repository requests do and accepts only core's encoded node format and destination folder rules.
- Browsing scopes and review snapshots are kept in a session cache, approvals are stored as a fingerprint of the operations, and open scopes are revoked as soon as the repository is disabled or access is lost.
