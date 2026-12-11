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
 * Authorized Server files browsing, recursive selection and atomic draft copies.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\local;

/**
 * Traverse authorized source trees once with bounded depth, exclusions and content deduplication.
 */
final class source_tree {
    /** @var string The fields of a file and of its reference that file_storage reads to build a stored_file. */
    private const FILEFIELDS = 'f.id, f.contenthash, f.pathnamehash, f.contextid, f.component, f.filearea, f.itemid,
        f.filepath, f.filename, f.userid, f.filesize, f.mimetype, f.status, f.source, f.author, f.license, f.timecreated,
        f.timemodified, f.sortorder, f.referencefileid, r.repositoryid, r.reference, r.lastsync AS referencelastsync';

    /**
     * Files.
     *
     * @param array $sources Selected source nodes.
     * @param array $excluded Removed descendants.
     * @param array $types Accepted native file types, used to hide the same levels as Server files.
     * @return \Generator Authorized file leaves.
     */
    public static function files(array $sources, array $excluded, array $types = ['*']): \Generator {
        [$pending, $omitted] = self::initial_nodes($sources, $excluded);
        $extensions = in_array('*', $types, true) ? '*' : file_get_typegroup('extension', $types);
        $visited = [];
        $files = [];
        $steps = 0;
        while ($pending) {
            self::step($steps);
            [$node, $relative, $ancestors] = array_pop($pending);
            $identity = json_encode($node->get_params());
            if (isset($visited[$identity]) || isset($omitted[$identity])) {
                continue;
            }
            $visited[$identity] = true;
            // A folder of a file area is read whole, in two queries instead of one lookup for each of its files and folders.
            if ($node instanceof \file_info_stored && $node->is_directory()) {
                yield from self::area_files($node, $relative, $ancestors, $omitted, $visited, $files, $steps);
                continue;
            }
            if ($node->is_directory()) {
                self::children($node, $relative, $ancestors, $pending, $extensions);
                continue;
            }
            $file = self::unique_file($node, $files);
            if ($file === null) {
                continue;
            }
            yield [$file, $node->get_params(), $relative, $ancestors];
        }
    }

    /**
     * Count one more node of a traversal, and stop it past the limit.
     *
     * @param int $steps Nodes counted so far.
     */
    private static function step(int &$steps): void {
        if (++$steps > browser::MAXNODES) {
            throw new \moodle_exception('limitnodes', 'repository_multipicker', '', browser::MAXNODES);
        }
    }

    /**
     * The files under a folder of a file area, read whole: its folders in one query and its files in another.
     *
     * Every file of an area can be read by whoever can read the folder above it, as core assumes in
     * file_info_stored::count_non_empty_children(), so the result is the one of a walk through the file browser, with the same
     * relative paths, ancestors, exclusions and limits, without a lookup for each node.
     *
     * @param \file_info_stored $node Readable folder of a file area.
     * @param string $relative Relative source path of the folder.
     * @param array $ancestors Encoded ancestors of the folder, the folder included.
     * @param array $omitted Identities of the removed descendants.
     * @param array $visited Identities already visited.
     * @param array $files Pathname hashes of the files already given.
     * @param int $steps Nodes counted so far.
     * @return \Generator Authorized file leaves.
     */
    private static function area_files(
        \file_info_stored $node,
        string $relative,
        array $ancestors,
        array $omitted,
        array &$visited,
        array &$files,
        int &$steps
    ): \Generator {
        global $DB;
        $root = $node->get_params();
        $where = 'f.contextid = :contextid AND f.component = :component AND f.filearea = :filearea AND f.itemid = :itemid
                  AND ' . $DB->sql_substr('f.filepath', 1, \core_text::strlen($root['filepath'])) . ' = :filepath';
        $conditions = ['contextid' => $root['contextid'], 'component' => $root['component'], 'filearea' => $root['filearea'],
            'itemid' => $root['itemid'], 'filepath' => $root['filepath']];
        $inside = static fn($record) => strpos($record->filepath, $root['filepath']) === 0;

        // Core lists a folder through its own record, so a folder whose parent has none is out of reach, as are the folders
        // under a removed one. A parent path is shorter than the paths of its children, so it is placed first.
        $folders = [$root['filepath'] => [$relative, $ancestors]];
        $records = array_filter($DB->get_records_sql("SELECT f.id, f.component, f.filearea, f.itemid, f.filepath
                                                        FROM {files} f
                                                       WHERE $where AND f.filename = '.'", $conditions), $inside);
        usort($records, static fn($a, $b) => strlen($a->filepath) <=> strlen($b->filepath));
        foreach ($records as $record) {
            $parent = self::parent_path($record->filepath);
            if ($record->filepath === $root['filepath'] || !isset($folders[$parent])) {
                continue;
            }
            self::step($steps);
            $identity = json_encode(self::params($root['contextid'], $record, '.'));
            if (isset($visited[$identity]) || isset($omitted[$identity])) {
                continue;
            }
            $visited[$identity] = true;
            [$parentpath, $parentancestors] = $folders[$parent];
            $name = substr($record->filepath, strlen($parent), -1);
            $folders[$record->filepath] = [$parentpath . clean_param($name, PARAM_FILE) . '/',
                array_merge($parentancestors, [base64_encode($identity)])];
        }

        $fs = get_file_storage();
        $records = $DB->get_recordset_sql("SELECT " . self::FILEFIELDS . "
                                             FROM {files} f
                                        LEFT JOIN {files_reference} r ON f.referencefileid = r.id
                                            WHERE $where AND f.filename <> '.'
                                         ORDER BY f.filepath, f.filename", $conditions);
        try {
            foreach ($records as $record) {
                if (!isset($folders[$record->filepath]) || !$inside($record)) {
                    continue;
                }
                self::step($steps);
                $params = self::params($root['contextid'], $record, $record->filename);
                $identity = json_encode($params);
                if (isset($visited[$identity]) || isset($omitted[$identity]) || isset($files[$record->pathnamehash])) {
                    continue;
                }
                $visited[$identity] = true;
                $files[$record->pathnamehash] = true;
                [$filepath, $fileancestors] = $folders[$record->filepath];
                yield [$fs->get_file_instance($record), $params, $filepath, $fileancestors];
            }
        } finally {
            $records->close();
        }
    }

    /**
     * The node parameters of a file or folder of an area, in the order and with the values file_info_stored::get_params()
     * gives, so they name the node as the file browser does.
     *
     * @param int $contextid Context of the area, as the folder above gives it.
     * @param \stdClass $record Record of the file or folder.
     * @param string $filename File name, or '.' for a folder.
     * @return array Node parameters.
     */
    private static function params($contextid, \stdClass $record, string $filename): array {
        return ['contextid' => $contextid, 'component' => $record->component, 'filearea' => $record->filearea,
            'itemid' => $record->itemid, 'filepath' => $record->filepath, 'filename' => $filename];
    }

    /**
     * The folder a folder of an area is in.
     *
     * @param string $filepath Path of a folder of an area, other than its root.
     * @return string Path of its parent folder.
     */
    private static function parent_path(string $filepath): string {
        return substr($filepath, 0, strrpos(rtrim($filepath, '/'), '/') + 1);
    }

    /**
     * The files inside some folders, counted for their cards, as many as a selection of each folder alone would bring.
     *
     * Only the nodes above the file areas are looked up in the file browser, within a limit for each folder and one for all of
     * them; the folders of the areas are read at once, area by area (area_totals()). A folder that goes past a limit is not
     * counted, and once the shared limit is reached the folders after it are not counted either.
     *
     * @param \file_info[] $nodes Readable folders, keyed by their encoded source.
     * @param int $limit File-browser lookups for all the folders; one folder may make a quarter of them.
     * @return int[] Files inside each folder counted within the limits, keyed by its encoded source.
     */
    public static function totals(array $nodes, int $limit = browser::MAXCOUNTNODES): array {
        $steps = 0;
        $files = [];
        $roots = [];
        foreach ($nodes as $source => $node) {
            if ($steps > $limit) {
                break;
            }
            $found = self::area_roots($node, $steps, $limit);
            if ($found === null) {
                continue;
            }
            $files[$source] = $found[0];
            foreach ($found[1] as $root) {
                $roots[] = [$source, $root];
            }
        }
        foreach (self::area_totals(array_column($roots, 1)) as $index => $total) {
            $files[$roots[$index][0]] += $total;
        }
        return $files;
    }

    /**
     * The folders of file areas under a folder, and the files found above them, looked up through the file browser.
     *
     * @param \file_info $node Readable folder.
     * @param int $steps Lookups made so far for every folder counted.
     * @param int $limit Lookups for every folder counted; this one may make a quarter of them.
     * @return array|null The number of files found outside the areas and the parameters of the folders of the areas, or null
     *     when the folder goes past a limit.
     */
    private static function area_roots(\file_info $node, int &$steps, int $limit): ?array {
        $start = $steps;
        $files = 0;
        $roots = [];
        $pending = [$node];
        while ($pending) {
            $current = array_pop($pending);
            if ($current instanceof \file_info_stored && $current->is_directory()) {
                $roots[] = $current->get_params();
                continue;
            }
            if (!$current->is_directory()) {
                $files++;
                continue;
            }
            foreach ($current->get_children() as $child) {
                $steps++;
                if ($steps - $start > intdiv($limit, 4) || $steps > $limit) {
                    return null;
                }
                if ($child->is_readable()) {
                    $pending[] = $child;
                }
            }
        }
        return [$files, $roots];
    }

    /**
     * The files under folders of file areas, read in two queries for each area: the records of its folders, and its files
     * counted by folder. A folder whose parent has no record is out of reach of the file browser, as in area_files().
     *
     * @param array $roots Parameters of readable folders of file areas.
     * @return int[] Files under each folder, keyed as $roots.
     */
    private static function area_totals(array $roots): array {
        global $DB;
        $totals = array_fill_keys(array_keys($roots), 0);
        $areas = [];
        foreach ($roots as $index => $root) {
            $areas[json_encode([$root['contextid'], $root['component'], $root['filearea']])][$index] = $root;
        }
        foreach ($areas as $area) {
            $first = reset($area);
            foreach (array_chunk($area, 500, true) as $chunk) {
                [$items, $params] = $DB->get_in_or_equal(array_unique(array_column($chunk, 'itemid')), SQL_PARAMS_NAMED);
                $params += ['contextid' => $first['contextid'], 'component' => $first['component'],
                    'filearea' => $first['filearea']];
                $where = "contextid = :contextid AND component = :component AND filearea = :filearea AND itemid $items";
                $folders = [];
                $records = $DB->get_recordset_sql("SELECT itemid, filepath FROM {files} WHERE $where AND filename = '.'", $params);
                foreach ($records as $record) {
                    $folders[$record->itemid][] = $record->filepath;
                }
                $records->close();
                $counts = [];
                $records = $DB->get_recordset_sql("SELECT itemid, filepath, COUNT(1) AS numfiles
                                                     FROM {files}
                                                    WHERE $where AND filename <> '.'
                                                 GROUP BY itemid, filepath", $params);
                foreach ($records as $record) {
                    $counts[$record->itemid][$record->filepath] = (int)$record->numfiles;
                }
                $records->close();
                foreach ($chunk as $index => $root) {
                    $reached = self::reached($root['filepath'], $folders[$root['itemid']] ?? []);
                    $totals[$index] = array_sum(array_intersect_key($counts[$root['itemid']] ?? [], $reached));
                }
            }
        }
        return $totals;
    }

    /**
     * The folders under a folder of an area that the file browser reaches: those whose parents all have a record.
     *
     * @param string $root Path of the folder.
     * @param string[] $paths Paths of the folder records of its item.
     * @return array The folder and the folders reached under it, as keys.
     */
    private static function reached(string $root, array $paths): array {
        $reached = [$root => true];
        $paths = array_filter($paths, static fn($path) => $path !== $root && strpos($path, $root) === 0);
        usort($paths, static fn($a, $b) => strlen($a) <=> strlen($b));
        foreach ($paths as $path) {
            if (isset($reached[self::parent_path($path)])) {
                $reached[$path] = true;
            }
        }
        return $reached;
    }

    /**
     * Initial nodes.
     *
     * @param array $sources Selected source nodes.
     * @param array $excluded Removed source nodes.
     * @return array Result.
     */
    private static function initial_nodes(array $sources, array $excluded): array {
        $omitted = [];
        foreach ($excluded as $encoded) {
            $omitted[json_encode(browser::source($encoded)->get_params())] = true;
        }
        $pending = [];
        foreach (array_unique($sources) as $encoded) {
            $node = browser::source($encoded);
            $relative = $node->is_directory() ? clean_param($node->get_visible_name(), PARAM_FILE) . '/'
                : ltrim($node->get_params()['filepath'] ?? '/', '/');
            $pending[] = [$node, $relative, self::ancestors($node)];
        }
        return [$pending, $omitted];
    }

    /**
     * Children.
     *
     * @param \file_info $node Readable directory.
     * @param string $relative Relative source path.
     * @param array $ancestors Encoded ancestors.
     * @param array $pending Traversal stack.
     * @param string|array $extensions Accepted extensions, or '*'.
     */
    private static function children(
        \file_info $node,
        string $relative,
        array $ancestors,
        array &$pending,
        $extensions = '*'
    ): void {
        // An activity's only non-empty file area is hidden by Server files, so it must not become a destination folder.
        $singlearea = $node instanceof \file_info_context_module && $node->count_non_empty_children($extensions, 2) <= 1;
        foreach ($node->get_children() as $child) {
            if (!$child->is_readable()) {
                continue;
            }
            $directory = $child->is_directory();
            $named = $directory && !self::hidden_level($child, $singlearea);
            $childpath = $relative . ($named ? clean_param($child->get_visible_name(), PARAM_FILE) . '/' : '');
            $parents = $directory ? array_merge($ancestors, [base64_encode(json_encode($child->get_params()))]) : $ancestors;
            $pending[] = [$child, $childpath, $parents];
        }
    }

    /**
     * Whether Server files hides this directory level while browsing (repository_local::can_skip()).
     *
     * @param \file_info $node Readable directory.
     * @param bool $singlearea The parent activity has at most one non-empty file area.
     * @return bool Hidden level.
     */
    private static function hidden_level(\file_info $node, bool $singlearea): bool {
        global $CFG;
        if ($node instanceof \file_info_context_coursecat) {
            return empty($CFG->navshowmycoursecategories) && !has_capability('moodle/course:update', \context_system::instance());
        }
        $params = $node->get_params();
        return $singlearea && !empty($params['filearea']) && in_array($params['filepath'] ?? '/', ['/', null, ''], true)
            && in_array($params['filename'] ?? '.', ['.', null, ''], true);
    }

    /**
     * Stored file.
     *
     * @param \file_info $node Authorized source node.
     * @return \stored_file|null Authorized file, or null when unavailable.
     */
    public static function stored_file(\file_info $node): ?\stored_file {
        $params = $node->get_params();
        return get_file_storage()->get_file(
            $params['contextid'],
            $params['component'],
            $params['filearea'],
            $params['itemid'],
            $params['filepath'],
            $params['filename']
        );
    }

    /**
     * Count overlapping selections against the actual source hierarchy, independent of selection order.
     * @param \file_info $node Authorized source.
     * @return array Encoded parent directories, including a directory source itself.
     */
    private static function ancestors(\file_info $node): array {
        $directories = [];
        $parent = $node->is_directory() ? $node : $node->get_parent();
        $depth = 0;
        while ($parent && $depth++ < 100) {
            $key = base64_encode(json_encode($parent->get_params()));
            if (isset($directories[$key])) {
                break;
            }
            $directories[$key] = $key;
            $parent = $parent->get_parent();
        }
        return array_values($directories);
    }

    /**
     * Deduplicate a readable leaf by its native pathname hash.
     *
     * @param \file_info $node Authorized source node.
     * @param array $files Already visited file hashes.
     * @return \stored_file|null Authorized file, or null when unavailable.
     */
    private static function unique_file(\file_info $node, array &$files): ?\stored_file {
        $file = self::stored_file($node);
        if (!$file || $file->is_directory() || isset($files[$file->get_pathnamehash()])) {
            return null;
        }
        $files[$file->get_pathnamehash()] = true;
        return $file;
    }
}
