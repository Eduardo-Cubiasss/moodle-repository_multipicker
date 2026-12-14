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
 * Inspect, review or approve a recursive selection.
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
use repository_multipicker\local\input;
use repository_multipicker\local\selection;

/**
 * Preflight a selection against the destination and, on approval, hand the native picker one batch entry.
 */
class prepare_selection extends api {
    /**
     * Parameters.
     *
     * @return external_function_parameters
     */
    public static function execute_parameters(): external_function_parameters {
        $nodes = static fn(string $description) => new external_multiple_structure(
            new external_value(PARAM_TEXT, 'Encoded source node'),
            $description,
            VALUE_DEFAULT,
            []
        );
        $rules = static fn(string $description) => new external_multiple_structure(
            new external_value(PARAM_TEXT, 'Reviewed file node, or "folder:" and a destination folder'),
            $description,
            VALUE_DEFAULT,
            []
        );
        return new external_function_parameters([
            'scope' => new external_value(PARAM_ALPHANUM, 'Chooser scope token'),
            'mode' => new external_value(PARAM_ALPHA, 'inspect, review or approve'),
            'selection' => new external_single_structure([
                'sources' => $nodes('Selected source nodes'),
                'excluded' => $nodes('Source nodes removed from recursive selections'),
                'maxfiles' => new external_value(PARAM_INT, 'Native file limit of the owning control, -1 for unlimited'),
                'basepath' => new external_value(PARAM_PATH, 'Native destination folder', VALUE_DEFAULT, '/'),
                'preservefolders' => new external_value(PARAM_BOOL, 'Keep the selected source folders', VALUE_DEFAULT, true),
                'copymode' => new external_value(PARAM_ALPHA, 'copy or reference', VALUE_DEFAULT, 'copy'),
                'switched' => $nodes('Source nodes imported with the other method'),
            ], 'Selection and destination options'),
            'removed' => $rules('Review rules removed from the selection'),
            'kept' => $rules('Review rules kept inside removed folders'),
            'draftid' => new external_value(PARAM_INT, 'Native draft item id', VALUE_DEFAULT, 0),
            'aliased' => $rules('Review rules imported as aliases'),
            'copied' => $rules('Review rules imported as copies'),
            'retained' => $rules('Review rules that keep their import method'),
            'relayout' => new external_value(PARAM_BOOL,
                'Whether the review rules come from the review made with the other folder option, whose unchecked rows stay '
                . 'unchecked in the new review', VALUE_DEFAULT, false),
        ]);
    }

    /**
     * Prepare a selection.
     *
     * @param string $scope Chooser scope token.
     * @param string $mode inspect, review or approve.
     * @param array $selection Sources, excluded, maxfiles, basepath, preservefolders, copymode and switched.
     * @param array $removed Review rules removed from the selection.
     * @param array $kept Review rules kept inside removed folders.
     * @param int $draftid Native draft item id.
     * @param array $aliased Review rules imported as aliases.
     * @param array $copied Review rules imported as copies.
     * @param array $retained Review rules that keep their import method.
     * @param bool $relayout Whether the review rules come from the review made with the other folder option.
     * @return array Counts, exclusions and methods, plus the review level, with its unchecked rows, or the approved native file.
     */
    public static function execute(
        string $scope,
        string $mode,
        array $selection,
        array $removed = [],
        array $kept = [],
        int $draftid = 0,
        array $aliased = [],
        array $copied = [],
        array $retained = [],
        bool $relayout = false
    ): array {
        $params = self::validate_parameters(self::execute_parameters(), [
            'scope' => $scope, 'mode' => $mode, 'selection' => $selection, 'removed' => $removed, 'kept' => $kept,
            'draftid' => $draftid, 'aliased' => $aliased, 'copied' => $copied, 'retained' => $retained,
            'relayout' => $relayout,
        ]);
        $bound = self::open_scope($params['scope'], $params['draftid']);
        $selection = $params['selection'];
        $options = ['sources' => input::nodes($selection['sources']), 'maxfiles' => $selection['maxfiles'],
            'basepath' => $selection['basepath'], 'preservefolders' => $selection['preservefolders'],
            'excluded' => input::nodes($selection['excluded']), 'switched' => input::nodes($selection['switched'])];
        $result = selection::prepare(
            $params['scope'],
            $bound,
            $params['mode'],
            $options,
            $selection['copymode'],
            input::rules($params['removed']),
            input::rules($params['kept']),
            ['aliased' => input::rules($params['aliased']), 'copied' => input::rules($params['copied']),
                'retained' => input::rules($params['retained'])],
            $params['relayout']
        );
        $counts = [];
        foreach ($result['counts'] as $source => $count) {
            $counts[] = ['source' => $source, 'count' => $count];
        }
        $result['counts'] = $counts;
        return $result;
    }

    /**
     * Returns.
     *
     * @return external_single_structure
     */
    public static function execute_returns(): external_single_structure {
        return new external_single_structure([
            'count' => new external_value(PARAM_INT, 'Resulting files'),
            'importable' => new external_value(PARAM_INT, 'Resulting files whose content is available'),
            'counts' => new external_multiple_structure(new external_single_structure([
                'source' => new external_value(PARAM_TEXT, 'Encoded selected directory'),
                'count' => new external_value(PARAM_INT, 'Resulting files inside it'),
            ])),
            'excluded' => new external_multiple_structure(new external_value(PARAM_TEXT, 'Encoded removed source node')),
            'copymode' => new external_value(PARAM_ALPHA, 'Import method of the selection: copy or reference'),
            'switched' => new external_multiple_structure(
                new external_value(PARAM_TEXT, 'Encoded source node imported with the other method')
            ),
            'review' => self::review_structure(VALUE_OPTIONAL),
            'unchecked' => new external_multiple_structure(new external_single_structure([
                'rule' => new external_value(PARAM_TEXT, 'Unchecked file node, or "folder:" and a destination folder'),
                'path' => new external_value(PARAM_PATH, 'Destination folder of the row'),
                'files' => new external_value(PARAM_INT, 'Importable files the row leaves out'),
            ]), 'Unchecked rows of the review, as the fewest rules', VALUE_OPTIONAL),
            'file' => new external_single_structure([
                'title' => new external_value(PARAM_TEXT, 'First importable filename'),
                'source' => new external_value(PARAM_TEXT, 'One-time batch source'),
                'sourcekey' => new external_value(PARAM_ALPHANUM, 'Native picker source key'),
                'repository_id' => new external_value(PARAM_INT, 'Repository instance id'),
                'thumbnail' => new external_value(PARAM_URL, 'Native file icon'),
            ], 'Approved native picker entry', VALUE_OPTIONAL),
        ]);
    }
}
