<?php
// This file is part of Moodle - https://moodle.org/
//
// Moodle is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// Moodle is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with Moodle.  If not, see <https://www.gnu.org/licenses/>.

/**
 * English source strings.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
defined('MOODLE_INTERNAL') || die();
$string['back'] = 'Back';
$string['cachedef_selections'] = 'Chooser selections, review snapshots and approvals of the current session';
$string['cards'] = 'Cards';
$string['clear'] = 'Clear selection';
$string['clearsearch'] = 'Clear search';
$string['configplugin'] = 'Server files multipicker configuration';
$string['conflict'] = 'A different file already uses this destination path. Remove it from the selection or choose another destination.';
$string['copy'] = 'Copy files';
$string['copymode'] = 'Import method';
$string['copymode_help'] = 'Copies are independent files. Aliases retain a reference to the original file and can follow its changes. Aliases are available only when the owning control supports them.';
$string['empty'] = 'No accessible files or folders here.';
$string['file'] = 'File';
$string['folder'] = 'Folder';
$string['folderselection'] = '{$a} selected';
$string['import'] = 'Import files';
$string['limitarea'] = 'The selection would exceed the storage space of this control ({$a}), counting the files already added.';
$string['limitfiles'] = 'The selection produces more than {$a} files. Import it in several steps.';
$string['limitfilesize'] = '{$a->name} ({$a->size}) exceeds the maximum file size of this control ({$a->max}).';
$string['limitmaxfiles'] = 'This control accepts at most {$a} files, counting the files already added.';
$string['limitnodes'] = 'The selected folders contain more than {$a} files, folders and file areas to check. Select fewer folders and import in several steps.';
$string['limitroots'] = 'You can select at most {$a} files or folders at once. Select fewer items and import in several steps.';
$string['limittype'] = '{$a} is not an accepted file type for this control.';
$string['list'] = 'List';
$string['loading'] = 'Loading…';
$string['location'] = 'Location';
$string['missing'] = 'Content missing';
$string['missingcontent'] = 'The content of this file is missing from the server file storage. It will not be imported.';
$string['missingcount'] = '{$a} missing';
$string['missingfolder'] = '{$a} files in this folder have missing content and will not be imported.';
$string['missingsummary'] = '{$a->missing} of the {$a->total} selected files cannot be imported because their content is missing from the server file storage. They are marked below and will be skipped; the other files will be imported.';
$string['multipicker:view'] = 'Select several Server files at once';
$string['nothing'] = 'All selected files are already in this draft.';
$string['nothingimportable'] = 'None of the selected files can be imported because their content is missing from the server file storage.';
$string['open'] = 'Open folder';
$string['pathlimit'] = 'There is not enough space in this destination path. Choose a higher folder or turn off Keep folders.';
$string['pluginname'] = 'Server files multipicker';
$string['preservefolders'] = 'Keep folders';
$string['preservefolders_help'] = 'Long directory labels use a short stable suffix to keep destination paths within Moodle storage limits. File names are preserved. Keep the selected folders and their subfolders under the current destination. Turn this off to place all resulting files directly in the destination; conflicting names must be resolved before import.';
$string['privacy:metadata'] = 'Server files multipicker stores no persistent personal data. Selections and approvals expire in the user session; copied files use Moodle draft storage.';
$string['reference'] = 'Create aliases';
$string['remove'] = 'Remove selected files';
$string['review'] = 'Review selection';
$string['reviewhelp'] = 'Every file listed here will be imported. Check the files or folders you want to leave out, then choose Remove selected files.';
$string['search'] = 'Search Server files';
$string['search_help'] = 'Search the files available through Moodle’s Server files browser. Changing or clearing the search keeps your current selection.';
$string['selectall'] = 'Select all';
$string['selected'] = 'selected files';
$string['tree'] = 'Tree';
$string['unavailable'] = 'This selection is unavailable or has expired. Open the repository again.';
