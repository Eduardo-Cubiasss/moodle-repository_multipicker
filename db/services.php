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
 * Chooser web services, called only by the embedded browser through core/ajax.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
defined('MOODLE_INTERNAL') || die();
$functions = [
    'repository_multipicker_get_listing' => [
        'classname' => 'repository_multipicker\external\get_listing',
        'methodname' => 'execute',
        'description' => 'List one Server files directory or search page for a chooser scope.',
        'type' => 'read',
        'ajax' => true,
        'capabilities' => 'repository/multipicker:view',
    ],
    'repository_multipicker_select_all' => [
        'classname' => 'repository_multipicker\external\select_all',
        'methodname' => 'execute',
        'description' => 'Return every accessible source in a directory or search for a chooser scope.',
        'type' => 'read',
        'ajax' => true,
        'capabilities' => 'repository/multipicker:view',
    ],
    'repository_multipicker_count_files' => [
        'classname' => 'repository_multipicker\external\count_files',
        'methodname' => 'execute',
        'description' => 'Count the files inside the folders of one listing page for a chooser scope.',
        'type' => 'read',
        'ajax' => true,
        'capabilities' => 'repository/multipicker:view',
    ],
    'repository_multipicker_get_review_level' => [
        'classname' => 'repository_multipicker\external\get_review_level',
        'methodname' => 'execute',
        'description' => 'Return one page of a reviewed destination folder.',
        'type' => 'read',
        'ajax' => true,
        'capabilities' => 'repository/multipicker:view',
    ],
    'repository_multipicker_prepare_selection' => [
        'classname' => 'repository_multipicker\external\prepare_selection',
        'methodname' => 'execute',
        'description' => 'Inspect, review or approve a recursive selection against the destination limits.',
        'type' => 'write',
        'ajax' => true,
        'capabilities' => 'repository/multipicker:view',
    ],
];
