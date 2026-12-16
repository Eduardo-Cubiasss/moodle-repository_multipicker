---
title: Appearance and themes
summary: How the chooser takes its colours from the theme and follows the colour modes of Moodle 5.3, and the design it follows.
order: 42
---

The chooser follows the [Didactika design system](https://moodle-design.didactika.org/) on Moodle 5.3, with its Bootstrap 5.

## Colours

The chooser never sets a colour of its own. Every colour comes from the Bootstrap variables of the active theme, so a theme restyles it with no change to the plugin. Its background matches the file picker around it, and it follows the colours of the page of the form, also when they change while the file picker is open.

## Colour modes

The colour modes of Boost in Moodle 5.3 are experimental, and they are turned on in the settings of the theme. When they are, the chooser follows the mode of the page: **Light**, **Dark** or **System**, also when it changes while the file picker is open, through the review. The plugin does not turn the colour modes on and does not keep a mode of its own.

## What it looks like

- **Two steps**, each with a title that names its decision: **Choose files and folders** and **Review the import**. The only filled button of each step says what it does and how many files it affects.
- **The review** scrolls as one section under its title, with the bar of **Select all files** held at its top and the foot with **Import** always in view. Each row has the same margin on both sides: its checkbox, what it becomes, the button of its method and, at the end of a folder, the chevron that opens it. On a phone, the number of files and the button of the method go to a line under the name, the button as tall as a touch control, and **Import** follows **Back to selection** at the start of the foot.
- **States in the shape of the content:** placeholders while a folder loads, a dimmed view while it reloads, and a small spinner in the count of a selection that takes long to count, while the chooser stays in use, and in **Import** while it imports.
- **Empty states** for an empty folder, a search without results and a selection that is no longer available, and errors that take the place of the content and offer **Try again**.
- **Kinds and states** are shown with text or an accessible name as well as colour, and every control can be used with the keyboard.
