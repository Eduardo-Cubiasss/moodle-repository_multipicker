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
 * Paginate native repository and context listings without expanding source directories.
 */
final class source_listing {
    /** The nodes of one page of a directory, the same in every view: a page of the cards and the list, a step of the tree. */
    const PAGE_SIZE = 30;

    /**
     * Native.
     *
     * @param array $scope Authorized destination scope.
     * @param string $path Native source path.
     * @param int $page Zero-based page.
     * @param string $query Search terms.
     * @return array Result.
     */
    public static function native(array $scope, string $path, int $page, string $query = ''): array {
        $repository = \repository::get_repository_by_id(
            $scope['repositoryid'],
            $scope['contextid'],
            ['mimetypes' => $scope['types']]
        );
        $listing = $repository->get_native_listing($path, $query, $page);
        $nodes = $listing['list'];
        $search = $query !== '';
        $children = $search ? $nodes : array_slice($nodes, max(0, $page) * self::PAGE_SIZE, self::PAGE_SIZE);
        $cards = array_map([self::class, 'native_card'], $children);
        // The files the file manager already holds are shown as chosen and are never chosen again, not even all at once.
        $selection = self::selection($nodes, $search);
        $imported = self::imported($selection ?? array_column($cards, 'source'), (int)($scope['draftid'] ?? 0));
        $cards = self::mark_imported($cards, $imported);
        if ($selection !== null) {
            $selection = array_values(array_diff($selection, array_keys($imported)));
        }
        $ancestors = $listing['path'] ?? [];
        array_pop($ancestors);
        $parent = array_pop($ancestors);
        // The route names its folders only: the type of an activity is shown on its card, not in the route.
        $crumbs = array_map(
            static fn($crumb) => ['name' => self::activity_name($crumb['name'], $crumb['path'] ?? '')[0], 'path' => $crumb['path']],
            $listing['path'] ?? []
        );
        // A search finds files anywhere, so it says where each one is: the chooser then knows the chosen folders that hold it.
        $ancestry = $search ? ['ancestry' => self::ancestry(array_column($cards, 'source'))] : [];
        // A search of Server files goes on page by page without a total, so its total is unknown (-1).
        return ['cards' => $cards, 'path' => $path, 'page' => max(0, $page), 'total' => $search ? -1 : count($nodes),
            'selection' => $selection,
            'previous' => $page > 0, 'next' => $search ? !empty($listing['pages']) : count($nodes) > ($page + 1) * self::PAGE_SIZE,
            'parent' => $parent['path'] ?? '', 'location' => implode(' / ', array_column($crumbs, 'name')),
            'crumbs' => $crumbs] + $ancestry;
    }

    /**
     * Where the files a search finds are: the folder that holds each file, and the one that holds each of those folders up to
     * the top, each pair once.
     *
     * The nodes are named as the file browser names them (file_info::get_params()), without a lookup: the folders of the area
     * of a file from its path, as source_tree names them; its area; and the contexts above it from the path of its context,
     * which the search has already read. A level that browsing skips, or that an area does not have, is named all the same:
     * it is never on show, so it is never chosen.
     *
     * @param array $sources Encoded files.
     * @return array Pairs of an encoded node and the encoded folder that holds it.
     */
    private static function ancestry(array $sources): array {
        $node = static fn($contextid, $component = null, $filearea = null, $itemid = null, $filepath = null, $filename = null) =>
            base64_encode(json_encode(compact('contextid', 'component', 'filearea', 'itemid', 'filepath', 'filename')));
        $parents = [];
        foreach ($sources as $source) {
            $params = json_decode((string)base64_decode($source, true), true);
            if (!is_array($params) || empty($params['contextid'])
                    || !isset($params['component'], $params['filearea'], $params['itemid'], $params['filepath'])) {
                continue;
            }
            $context = \context::instance_by_id((int)$params['contextid'], IGNORE_MISSING);
            if (!$context) {
                continue;
            }
            $way = [$source];
            $path = $params['filepath'];
            do {
                $way[] = $node($context->id, $params['component'], $params['filearea'], $params['itemid'], $path, '.');
                $above = substr($path, 0, (int)strrpos(rtrim($path, '/'), '/') + 1);
                $up = strlen($above) < strlen($path);
                $path = $above;
            } while ($up);
            $way[] = $node($context->id, $params['component'], $params['filearea']);
            foreach ($context->get_parent_context_ids(true) as $contextid) {
                $way[] = $node((int)$contextid);
            }
            // The way up from a node named already is named already.
            foreach (array_slice($way, 0, -1) as $index => $child) {
                if (isset($parents[$child])) {
                    break;
                }
                $parents[$child] = $way[$index + 1];
            }
        }
        return array_map(static fn($child, $parent) => ['source' => $child, 'parent' => $parent],
            array_keys($parents), array_values($parents));
    }

    /**
     * From context.
     *
     * @param array $scope Authorized destination scope.
     * @param string $path Native source path.
     * @param int $page Zero-based page.
     * @return array Result.
     */
    public static function from_context(array $scope, string $path, int $page): array {
        $context = \context::instance_by_id($scope['contextid']);
        $coursecontext = $context->get_course_context(false);
        $node = $path !== '' ? browser::source($path)
            : get_file_browser()->get_file_info($coursecontext ?: \context_system::instance());
        if (!$node || !$node->is_directory()) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $children = $node->get_children();
        $childrenpage = array_slice($children, max(0, $page) * self::PAGE_SIZE, self::PAGE_SIZE);
        $readable = array_filter($childrenpage, static fn($child) => $child->is_readable());
        $cards = array_map([self::class, 'context_card'], array_values($readable));
        $cards = self::mark_imported($cards, self::imported(array_column($cards, 'source'), (int)($scope['draftid'] ?? 0)));
        $parent = $node->get_parent();
        return ['cards' => $cards, 'path' => $path, 'page' => max(0, $page), 'total' => count($children),
            'previous' => $page > 0, 'next' => count($children) > ($page + 1) * self::PAGE_SIZE,
            'parent' => $parent ? base64_encode(json_encode($parent->get_params())) : '',
            'location' => $node->get_readable_fullname()];
    }

    /**
     * Native card.
     *
     * @param array $child Native listing entry.
     * @return array Result.
     */
    public static function native_card(array $child): array {
        [$name, $type] = self::activity_name($child['title'], $child['path'] ?? '');
        return ['source' => $child['path'] ?? $child['source'],
            'name' => $name, 'type' => $type, 'folder' => isset($child['path']),
            'countable' => isset($child['path']) && self::countable($child['path']),
            'size' => isset($child['size']) ? display_size($child['size']) : '',
            'author' => $child['author'] ?? '', 'license' => $child['license'] ?? ''];
    }

    /**
     * Context card.
     *
     * @param \file_info $child Readable native source.
     * @return array Result.
     */
    public static function context_card(\file_info $child): array {
        $source = base64_encode(json_encode($child->get_params()));
        [$name, $type] = self::activity_name($child->get_visible_name(), $source);
        return ['source' => $source,
            'name' => $name, 'type' => $type, 'folder' => $child->is_directory(),
            'countable' => $child->is_directory() && self::countable($source),
            'size' => $child->is_directory() ? '' : display_size($child->get_filesize()), 'author' => '', 'license' => ''];
    }

    /**
     * The files among some sources that the file manager already holds: its draft has a file of the same name and content.
     *
     * @param array $sources Encoded sources.
     * @param int $draftid Draft of the file manager, or 0 while it is not known.
     * @return array The sources of those files, as keys.
     */
    public static function imported(array $sources, int $draftid): array {
        global $DB, $USER;
        $hashes = [];
        foreach ($sources as $source) {
            $params = json_decode((string)base64_decode($source, true), true);
            if (!is_array($params) || empty($params['contextid']) || empty($params['component'])
                    || !isset($params['filearea'], $params['itemid'], $params['filepath'], $params['filename'])
                    || in_array($params['filename'], ['', '.'], true)) {
                continue;
            }
            $hashes[\file_storage::get_pathname_hash((int)$params['contextid'], $params['component'], $params['filearea'],
                (int)$params['itemid'], $params['filepath'], $params['filename'])] = $source;
        }
        if (!$draftid || !$hashes) {
            return [];
        }
        $held = [];
        $draft = $DB->get_records_select('files', "contextid = :contextid AND component = 'user' AND filearea = 'draft'
            AND itemid = :itemid AND filename <> '.'", ['contextid' => \context_user::instance($USER->id)->id,
            'itemid' => $draftid], '', 'id, filename, contenthash');
        foreach ($draft as $file) {
            $held[$file->filename . '/' . $file->contenthash] = true;
        }
        if (!$held) {
            return [];
        }
        [$in, $params] = $DB->get_in_or_equal(array_keys($hashes), SQL_PARAMS_NAMED);
        $imported = [];
        $files = $DB->get_records_select('files', "pathnamehash $in", $params, '', 'id, pathnamehash, filename, contenthash');
        foreach ($files as $file) {
            if (isset($held[$file->filename . '/' . $file->contenthash])) {
                $imported[$hashes[$file->pathnamehash]] = true;
            }
        }
        return $imported;
    }

    /**
     * Say on each card whether the file manager already holds its file.
     *
     * @param array $cards Cards.
     * @param array $imported Sources of the files it holds, as keys.
     * @return array Cards.
     */
    private static function mark_imported(array $cards, array $imported): array {
        return array_map(static fn($card) => $card + ['imported' => isset($imported[$card['source']])], $cards);
    }

    /**
     * Whether the files inside a folder are counted on its card: those of an activity and of what is inside one are; those of
     * a course or a category are not, as they would be counted through every activity they hold.
     *
     * @param string $path Encoded native path of the folder.
     * @return bool Whether the folder is counted.
     */
    public static function countable(string $path): bool {
        $params = json_decode((string)base64_decode($path, true), true);
        if (!is_array($params) || empty($params['contextid'])) {
            return false;
        }
        if (!empty($params['component'])) {
            return true;
        }
        $context = \context::instance_by_id((int)$params['contextid'], IGNORE_MISSING);
        return $context && (int)$context->contextlevel === CONTEXT_MODULE;
    }

    /**
     * Selection.
     *
     * @param array $nodes Native children.
     * @param bool $search Native search result.
     * @return array|null Result.
     */
    private static function selection(array $nodes, bool $search): ?array {
        if ($search || count($nodes) > browser::MAXROOTS) {
            return null;
        }
        return array_map(static fn($child) => $child['path'] ?? $child['source'], $nodes);
    }

    /**
     * Split the type of an activity from the name Moodle gives its files ("Readings (Folder)"), so the name reads as a name
     * and the type is shown apart from it.
     *
     * @param string $name Visible name of the node.
     * @param string $path Encoded native path of the node.
     * @return array The name, and the type of the activity, empty when the node is not an activity.
     */
    public static function activity_name(string $name, string $path): array {
        $params = json_decode((string)base64_decode($path, true), true);
        if (!is_array($params) || empty($params['contextid']) || !empty($params['component'])) {
            return [$name, ''];
        }
        $context = \context::instance_by_id((int)$params['contextid'], IGNORE_MISSING);
        if (!$context || (int)$context->contextlevel !== CONTEXT_MODULE) {
            return [$name, ''];
        }
        try {
            $courseid = $context->get_course_context()->instanceid;
            $type = (string)get_fast_modinfo($courseid)->get_cm($context->instanceid)->get_module_type_name();
        } catch (\moodle_exception $exception) {
            return [$name, ''];
        }
        $suffix = ' (' . $type . ')';
        if ($type === '' || strlen($name) <= strlen($suffix) || substr($name, -strlen($suffix)) !== $suffix) {
            return [$name, ''];
        }
        return [substr($name, 0, -strlen($suffix)), $type];
    }
}
