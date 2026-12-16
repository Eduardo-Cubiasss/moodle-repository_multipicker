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
 * List one Server files directory or search page.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\external;

use core_external\external_function_parameters;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;
use repository_multipicker\local\browser;
use repository_multipicker\local\input;

/**
 * Browse one authorized directory without expanding it recursively.
 */
class get_listing extends api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'scope' => new external_value(PARAM_ALPHANUM, 'Chooser scope token'),
            'path' => new external_value(PARAM_TEXT, 'Encoded directory, empty for the root', VALUE_DEFAULT, ''),
            'page' => new external_value(PARAM_INT, 'Zero-based page', VALUE_DEFAULT, 0),
            'query' => new external_value(PARAM_TEXT, 'Search terms', VALUE_DEFAULT, ''),
            'draftid' => new external_value(PARAM_INT, 'Native draft item id', VALUE_DEFAULT, 0),
        ]);
    }

    /**
     * List a directory or a search page.
     *
     * @param string $scope Chooser scope token.
     * @param string $path Encoded directory.
     * @param int $page Zero-based page.
     * @param string $query Search terms.
     * @param int $draftid Native draft item id.
     * @return array Cards, navigation and the directory's selectable sources.
     */
    public static function execute(string $scope, string $path = '', int $page = 0, string $query = '', int $draftid = 0): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('scope', 'path', 'page', 'query', 'draftid'));
        $bound = self::open_scope($params['scope'], $params['draftid']);
        $listing = browser::listing($bound, input::path($params['path']), max(0, $params['page']), $params['query']);
        $result = ['cards' => $listing['cards'], 'page' => $listing['page'], 'total' => $listing['total'],
            'previous' => $listing['previous'],
            'next' => $listing['next'], 'parent' => $listing['parent'], 'location' => $listing['location'],
            'crumbs' => $listing['crumbs'] ?? []];
        if (isset($listing['selection'])) {
            $result['selection'] = $listing['selection'];
        }
        if (isset($listing['ancestry'])) {
            $result['ancestry'] = $listing['ancestry'];
        }
        return $result;
    }

    /**
     * Returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'cards' => new external_multiple_structure(new external_single_structure([
                'source' => new external_value(PARAM_TEXT, 'Encoded source node'),
                'name' => new external_value(PARAM_TEXT, 'Visible name, without the type of an activity'),
                'type' => new external_value(PARAM_TEXT, 'Type of the activity the node is, or empty'),
                'folder' => new external_value(PARAM_BOOL, 'Whether the node is a directory'),
                'countable' => new external_value(PARAM_BOOL, 'Whether the files inside the directory are counted on its card'),
                'imported' => new external_value(PARAM_BOOL, 'Whether the file manager already holds this file'),
                'size' => new external_value(PARAM_TEXT, 'Readable file size'),
                'author' => new external_value(PARAM_TEXT, 'File author'),
                'license' => new external_value(PARAM_TEXT, 'File licence'),
            ])),
            'page' => new external_value(PARAM_INT, 'Zero-based page'),
            'total' => new external_value(PARAM_INT, 'Nodes in the directory, or -1 when a search does not know it'),
            'previous' => new external_value(PARAM_BOOL, 'Whether a previous page exists'),
            'next' => new external_value(PARAM_BOOL, 'Whether a next page exists'),
            'parent' => new external_value(PARAM_TEXT, 'Encoded parent directory'),
            'location' => new external_value(PARAM_TEXT, 'Readable directory location'),
            'crumbs' => new external_multiple_structure(new external_single_structure([
                'name' => new external_value(PARAM_TEXT, 'Directory name, without the type of an activity'),
                'path' => new external_value(PARAM_TEXT, 'Encoded directory'),
            ])),
            'selection' => new external_multiple_structure(
                new external_value(PARAM_TEXT, 'Encoded source node'),
                'Every source of the directory, when it is small enough to select at once',
                VALUE_OPTIONAL
            ),
            'ancestry' => new external_multiple_structure(
                new external_single_structure([
                    'source' => new external_value(PARAM_TEXT, 'Encoded file or folder'),
                    'parent' => new external_value(PARAM_TEXT, 'Encoded folder that holds it'),
                ]),
                'For a search, the folder that holds each file found and the one that holds each of those folders',
                VALUE_OPTIONAL
            ),
        ]);
    }
}
