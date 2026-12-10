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
 * Destination preflight regression tests: hidden browsing levels and missing stored content.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker;

use repository_multipicker\local\browser;
use repository_multipicker\local\scope_cache;

/**
 * Verify how reviewed operations map sources to destinations and report unavailable content.
 *
 * @covers \repository_multipicker\local\review_builder
 * @covers \repository_multipicker\local\source_tree
 * @covers \repository_multipicker\output\review
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\review_builder::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\source_tree::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\output\review::class)]
final class review_builder_test extends \advanced_testcase {
    /**
     * Create public folder materials and a native draft.
     *
     * @return array Scope and source directory.
     */
    private function fixture(): array {
        global $USER;
        $this->resetAfterTest();
        $this->setAdminUser();
        $course = $this->getDataGenerator()->create_course();
        $folder = $this->getDataGenerator()->create_module('folder', ['course' => $course->id]);
        $context = \context_module::instance($folder->cmid);
        $fs = get_file_storage();
        foreach (['one.txt' => 'one', 'two.txt' => 'two'] as $name => $content) {
            $fs->create_file_from_string(
                ['contextid' => $context->id, 'component' => 'mod_folder',
                    'filearea' => 'content', 'itemid' => 0, 'filepath' => '/nested/', 'filename' => $name,
                    'author' => 'Source author', 'license' => 'cc', 'source' => 'Unserialized source metadata'],
                $content
            );
        }
        $scope = ['userid' => $USER->id, 'expires' => time() + 3600, 'draftid' => file_get_unused_draft_itemid(),
            'types' => ['*'], 'maxbytes' => -1, 'areamaxbytes' => -1, 'contextid' => $context->id];
        scope_cache::set('test', $scope);
        $directory = get_file_browser()->get_file_info($context, 'mod_folder', 'content', 0, '/', '.');
        $source = base64_encode(json_encode($directory->get_params()));
        return [$scope, $source];
    }

    /**
     * An activity's only file area is hidden while browsing Server files, so it is not recreated as a destination folder.
     */
    public function test_single_activity_file_area_is_not_a_destination_folder(): void {
        [$scope, $source] = $this->fixture();
        $params = browser::source($source)->get_params();
        $activity = get_file_browser()->get_file_info(\context::instance_by_id($params['contextid']));
        $operations = browser::review($scope, [base64_encode(json_encode($activity->get_params()))], 5, '/');
        $this->assertCount(2, $operations);
        foreach ($operations as $operation) {
            $this->assertSame('/' . clean_param($activity->get_visible_name(), PARAM_FILE) . '/nested/', $operation['filepath']);
        }
    }

    /**
     * Files with missing stored content stay selectable, are reported in the review and are skipped on import.
     */
    public function test_missing_source_content_is_reported_and_skipped(): void {
        global $USER;
        [$scope, $source] = $this->fixture();
        $files = browser::review($scope, [$source], 5, '/');
        $file = local\source_tree::stored_file(browser::source($files[0]['source']));
        unlink(get_file_storage()->get_file_system()->get_local_path_from_storedfile($file));
        // The missing file neither blocks the selection nor counts towards the native file limit.
        $operations = browser::review($scope, [$source], 1, '/');
        $this->assertCount(2, $operations);
        $missing = array_values(array_filter($operations, static fn($operation) => !empty($operation['missing'])));
        $this->assertCount(1, $missing);
        $this->assertSame($files[0]['filename'], $missing[0]['filename']);
        $this->assertCount(1, browser::importable($operations));
        $review = \repository_multipicker\output\review::level($operations, false);
        $a = (object)['missing' => 1, 'total' => 2];
        $this->assertSame(get_string('missingsummary', 'repository_multipicker', $a), $review['summary']);
        scope_cache::update('test', ['sources' => [$source], 'approval' => browser::fingerprint($operations),
            'maxfiles' => 1, 'basepath' => '/']);
        browser::apply('test', ['itemid' => $scope['draftid']], -1, -1);
        $draft = get_file_storage()->get_area_files(
            \context_user::instance($USER->id)->id,
            'user',
            'draft',
            $scope['draftid'],
            'filename',
            false
        );
        $this->assertSame([$files[1]['filename']], array_values(array_map(static fn($file) => $file->get_filename(), $draft)));
    }
}
