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
 * Page through a reviewed destination folder.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\external;

use core_external\external_function_parameters;
use core_external\external_single_structure;
use core_external\external_value;
use repository_multipicker\local\scope_cache;
use repository_multipicker\output\review;

/**
 * Load direct children of a reviewed folder from the scope's latest display snapshot.
 */
class get_review_level extends api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        return new external_function_parameters([
            'scope' => new external_value(PARAM_ALPHANUM, 'Chooser scope token'),
            'path' => new external_value(PARAM_PATH, 'Reviewed destination folder', VALUE_DEFAULT, '/'),
            'page' => new external_value(PARAM_INT, 'Zero-based page', VALUE_DEFAULT, 0),
            'copymode' => new external_value(PARAM_ALPHA, 'copy or reference', VALUE_DEFAULT, 'copy'),
        ]);
    }

    /**
     * Return one page of a reviewed folder.
     *
     * @param string $scope Chooser scope token.
     * @param string $path Destination folder.
     * @param int $page Zero-based page.
     * @param string $copymode copy or reference.
     * @return array Review level.
     */
    public static function execute(string $scope, string $path = '/', int $page = 0, string $copymode = 'copy'): array {
        $params = self::validate_parameters(self::execute_parameters(), compact('scope', 'path', 'page', 'copymode'));
        self::open_scope($params['scope']);
        $snapshot = scope_cache::get_preview($params['scope']);
        if (!$snapshot) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $aliases = $params['copymode'] === 'reference';
        return review::level($snapshot['operations'], $aliases, $params['path'], max(0, $params['page']));
    }

    /**
     * Returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return self::review_structure();
    }
}
