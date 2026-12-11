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
 * Shared scope resolution and descriptions for the chooser web services.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\external;

use core_external\external_api;
use core_external\external_multiple_structure;
use core_external\external_single_structure;
use core_external\external_value;
use repository_multipicker\local\browser;

defined('MOODLE_INTERNAL') || die();

if (!class_exists(external_api::class)) {
    // Moodle 4.0 and 4.1 only provide the external API under its legacy global names.
    global $CFG;
    require_once($CFG->libdir . '/externallib.php');
    $legacyclasses = ['external_api', 'external_value', 'external_single_structure', 'external_multiple_structure',
        'external_function_parameters'];
    foreach ($legacyclasses as $legacy) {
        class_alias($legacy, 'core_external\\' . $legacy);
    }
}

/**
 * Every chooser service resolves its session scope, then logs in to the scope's own context.
 */
abstract class api extends external_api {
    /**
     * Resolve the caller's scope and validate its native context, course and activity access.
     *
     * @param string $token Random scope token.
     * @param int $draftid Native draft supplied when a new filemanager has finished initialization.
     * @return array Authorized scope.
     */
    protected static function open_scope(string $token, int $draftid = 0): array {
        global $CFG;
        require_once($CFG->dirroot . '/repository/lib.php');
        $scope = browser::scope($token, $draftid);
        self::validate_context(\context::instance_by_id($scope['contextid']));
        return $scope;
    }

    /**
     * Description of one reviewed destination level.
     *
     * @param int $required VALUE_REQUIRED or VALUE_OPTIONAL.
     * @return external_single_structure Review level.
     */
    protected static function review_structure(int $required = VALUE_REQUIRED): external_single_structure {
        return new external_single_structure([
            'nodes' => new external_multiple_structure(new external_single_structure([
                'name' => new external_value(PARAM_TEXT, 'Destination file or folder name'),
                'folder' => new external_value(PARAM_BOOL, 'Whether this is a destination folder'),
                'source' => new external_value(PARAM_TEXT, 'Source node, or "folder:" and the destination folder'),
                'path' => new external_value(PARAM_PATH, 'Destination folder of the row'),
                'count' => new external_value(PARAM_INT, 'Resulting files inside a folder'),
                'missing' => new external_value(PARAM_INT, 'Resulting files whose stored content is missing'),
                'aliases' => new external_value(PARAM_BOOL, 'Whether a file is imported as an alias'),
                'references' => new external_value(PARAM_INT, 'Resulting files of the row imported as aliases'),
            ])),
            'count' => new external_value(PARAM_INT, 'Resulting files in the whole selection'),
            'references' => new external_value(PARAM_INT, 'Resulting files of the whole selection imported as aliases'),
            'next' => new external_value(PARAM_BOOL, 'Whether another page of this level exists'),
            'nextpage' => new external_value(PARAM_INT, 'Next zero-based page'),
            'path' => new external_value(PARAM_PATH, 'Reviewed destination folder'),
            'summary' => new external_value(PARAM_TEXT, 'Warning about files with missing content, if any'),
        ], 'Reviewed destination level', $required);
    }
}
