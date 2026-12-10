---
title: Privacy, tasks and backup
summary: What the plugin stores, for how long, and what it leaves to Moodle.
order: 44
---

## Privacy

Server files multipicker stores no personal data of its own. It implements the Privacy API as a plugin with nothing to export or delete.

- **Selections and approvals** are kept in the session cache of the person who opened the chooser, and expire after one hour or when the session ends. They hold the selected sources and options, never the content of the files.
- **Imported files** go into the draft area of the person, as any file added in a form, and then into the file area of the form when it is saved. From then on they belong to that file area, and Moodle's own Privacy API covers them.
- **Author and licence** of each imported file are those of the original file.

## Scheduled tasks

None. Expired selections leave the cache on their own.

## Backup

The plugin has no data to back up. The files it imported are ordinary files of the activity or the course, and they are backed up and restored with it, aliases included, as Moodle does with any alias.
