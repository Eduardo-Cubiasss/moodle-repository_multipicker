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
 * Embedded standalone chooser page; its requests use the plugin's web services.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require(__DIR__ . '/../../config.php');
require_once($CFG->dirroot . '/repository/lib.php');
require_login();
$token = required_param('scope', PARAM_ALPHANUM);
$scope = \repository_multipicker\local\browser::scope($token, optional_param('draftid', 0, PARAM_INT));
// Like core repository requests, enter the owning form's course and activity, not only the site.
[$context, $course, $cm] = get_context_info_array($scope['contextid']);
require_login($course, false, $cm, false, true);
$PAGE->set_context($context);
$PAGE->set_url('/repository/multipicker/browser.php', ['scope' => $token]);
$PAGE->set_pagelayout('embedded');
$PAGE->set_title(get_string('pluginname', 'repository_multipicker'));

$PAGE->requires->js_call_amd('repository_multipicker/browser', 'init', [$token]);
echo $OUTPUT->header();
echo $OUTPUT->render_from_template(
    'repository_multipicker/browser/shell',
    ['scope' => $token, 'name' => get_string('pluginname', 'repository_multipicker'), 'sesskey' => sesskey(),
        'searchhelp' => $OUTPUT->help_icon('search', 'repository_multipicker'),
        'copyhelp' => $OUTPUT->help_icon('copymode', 'repository_multipicker'),
        'foldershelp' => $OUTPUT->help_icon('preservefolders', 'repository_multipicker')]
);
echo $OUTPUT->footer();
