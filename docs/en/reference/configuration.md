---
title: Configuration
summary: What there is to configure, how to rename the repository, the languages it includes and its session cache.
order: 41
---

## No settings page

The repository has no settings of its own. Once it is **Enabled and visible** in **Site administration > Plugins > Repositories > Manage repositories**, it is ready. Who can use it is decided by [its capability](page:reference/capabilities), and how much each import can hold by the file manager it goes into.

## The name

The name of the repository, **Server files multipicker**, comes from the language strings. To show another name, customise the string `pluginname` of `repository_multipicker` in **Site administration > Language > Language customisation**.

## Languages

The plugin includes its strings in English, Spanish (`es`), French (`fr`), Portuguese (`pt`) and Italian (`it`). Each translation uses the terms of the Moodle language pack of that language, so the name follows the one that pack gives to **Server files**: in Spanish, for example, the repository is **Archivos locales (selección múltiple)**.

Moodle shows a translation when the language pack of that language is installed. If an installed language pack translates the plugin as well, its strings take precedence.

## Session cache

The chooser keeps its state in a session cache, **Chooser selections, review snapshots and approvals of the current session** (`repository_multipicker/selections`). Entries last one hour. It uses the default session store; to give it a store of its own, map it in **Site administration > Plugins > Caching > Configuration**.
