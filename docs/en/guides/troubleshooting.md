---
title: Troubleshooting
summary: What to check when something does not work as expected, and what each message means.
order: 35
---

| Problem | Possible cause |
|---|---|
| **Server files multipicker** is not in the file picker | The repository is not **Enabled and visible**, or the person does not hold `repository/multipicker:view` where the file manager is |
| The repository shows one file at a time, like **Server files** | The file picker belongs to a control that takes one file, such as the text editor. The chooser opens only from a file manager |
| A file or a folder is not shown | The same file permissions and file types apply as in **Server files**: the person cannot read it, or the file manager does not accept its type. A folder with no file you can use is not shown |
| "This selection is no longer available" | The chooser was open for more than an hour, the person logged out, the repository was disabled or the access was lost. Close the file picker and open the repository again |
| "_name_ is not an accepted file type for this control" | A selected folder holds a file of a type the file manager does not accept. Select the files you need instead of the folder |
| "This control accepts at most _n_ files" | The file manager accepts fewer files than the selection produces, counting the ones it already holds. Leave some out, or change the limit in the settings of the form |
| A message about the size or the storage space | A file is larger than the file manager accepts, or all of them together do not fit. Leave the large files out |
| "You can select at most 500 files or folders at once", or a message about 10,000 or 5,000 | The selection is beyond the bounds of one import. [Import in several steps](page:guides/large-selections) |
| "A different file already uses this destination path" | A file with the same name and a different content is already in the destination, or two selected files would land on the same path. Leave one out, turn on **Keep folders** or open another folder of the file manager |
| "There is not enough space in this destination path" | The destination folder is too deep for the selected folders. Open a folder higher up, or turn off **Keep folders** |
| A file is marked **Content missing** | Its content is not in the file storage of the site. It is skipped and the others are imported; restore the file storage to import it |
| "All selected files are already in this draft" | Every file is already in the file manager with the same content. There is nothing to import |
| The import is refused after the review | Something changed between the review and the import. Open the repository again and review the selection |
| The files are gone after leaving the form | The form was not saved. Imported files stay in the draft until you select **Save changes** |
