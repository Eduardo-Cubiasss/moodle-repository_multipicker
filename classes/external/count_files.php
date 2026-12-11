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
 * Count the files inside the folders of one listing page.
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
use repository_multipicker\local\source_tree;

/**
 * Count, once a page is on show, the files inside the folders its cards count: activities and what is inside them.
 */
class count_files extends api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'scope' => new external_value(PARAM_ALPHANUM, 'Chooser scope token'),
            'sources' => new external_multiple_structure(
                new external_value(PARAM_TEXT, 'Encoded folder'),
                'Folders of one page, at most a page of them'
            ),
        ]);
    }

    /**
     * Count the files inside some folders.
     *
     * @param string $scope Chooser scope token.
     * @param array $sources Encoded folders.
     * @return array The folders counted within the limits, each with its files.
     */
    public static function execute(string $scope, array $sources): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('scope', 'sources'));
        self::open_scope($params['scope']);
        $sources = array_slice(array_unique(input::nodes($params['sources'])), 0, source_listing::PAGE_SIZE);
        $nodes = [];
        foreach ($sources as $source) {
            if (!source_listing::countable($source)) {
                continue;
            }
            try {
                $node = browser::source($source);
            } catch (\moodle_exception $exception) {
                // A folder that is no longer there, or no longer readable, is not counted.
                continue;
            }
            if ($node->is_directory()) {
                $nodes[$source] = $node;
            }
        }
        $counts = [];
        foreach (source_tree::totals($nodes) as $source => $count) {
            $counts[] = ['source' => $source, 'count' => $count];
        }
        return ['counts' => $counts];
    }

    /**
     * Returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'counts' => new external_multiple_structure(new external_single_structure([
                'source' => new external_value(PARAM_TEXT, 'Encoded folder'),
                'count' => new external_value(PARAM_INT, 'Files inside the folder'),
            ]), 'The folders counted; one past a limit is left out'),
        ]);
    }
}
