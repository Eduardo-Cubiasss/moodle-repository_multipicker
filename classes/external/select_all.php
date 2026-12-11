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
 * Select every source of a directory or search.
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
use repository_multipicker\local\source_listing;

/**
 * Collect the accessible sources of a directory or search, bounded by the selected-root limit.
 */
class select_all extends api {
    /** @var int Search pages read at most. */
    public const MAXPAGES = 100;

    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'scope' => new external_value(PARAM_ALPHANUM, 'Chooser scope token'),
            'path' => new external_value(PARAM_TEXT, 'Encoded directory, empty for the root', VALUE_DEFAULT, ''),
            'query' => new external_value(PARAM_TEXT, 'Search terms', VALUE_DEFAULT, ''),
            'draftid' => new external_value(PARAM_INT, 'Native draft item id', VALUE_DEFAULT, 0),
        ]);
    }

    /**
     * Collect every source.
     *
     * @param string $scope Chooser scope token.
     * @param string $path Encoded directory.
     * @param string $query Search terms.
     * @param int $draftid Native draft item id.
     * @return array Encoded sources.
     */
    public static function execute(string $scope, string $path = '', string $query = '', int $draftid = 0): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('scope', 'path', 'query', 'draftid'));
        $bound = self::open_scope($params['scope'], $params['draftid']);
        $path = input::path($params['path']);
        $repository = \repository::get_repository_by_id($bound['repositoryid'], $bound['contextid']);
        $sources = [];
        for ($page = 0; $page < self::MAXPAGES; $page++) {
            $listing = $repository->get_native_listing($path, $params['query'], $page);
            foreach ($listing['list'] as $node) {
                $sources[] = $node['path'] ?? $node['source'];
            }
            if (count($sources) > browser::MAXROOTS) {
                throw new \moodle_exception('limitroots', 'repository_multipicker', '', browser::MAXROOTS);
            }
            if ($params['query'] === '' || empty($listing['pages'])) {
                break;
            }
        }
        // The files the file manager already holds are not chosen again.
        $imported = source_listing::imported($sources, (int)$bound['draftid']);
        return ['sources' => array_values(array_diff(array_unique($sources), array_keys($imported)))];
    }

    /**
     * Returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'sources' => new external_multiple_structure(new external_value(PARAM_TEXT, 'Encoded source node')),
        ]);
    }
}
