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
use repository_multipicker\local\source_listing;
use repository_multipicker\local\source_tree;

/**
 * Verify how reviewed operations map sources to destinations and report unavailable content.
 *
 * @covers \repository_multipicker\local\review_builder
 * @covers \repository_multipicker\local\source_listing
 * @covers \repository_multipicker\local\source_tree
 * @covers \repository_multipicker\output\review
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\review_builder::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\source_listing::class)]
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

    /**
     * A folder of a file area is read whole and gives what a walk through the file browser gives: the same files, relative
     * paths and counts of the folders above them, without the removed folder and file, and without a folder that core cannot
     * list because it has no record of its own.
     */
    public function test_file_area_read_whole_matches_the_file_browser(): void {
        global $DB;
        [$scope, $source] = $this->fixture();
        $root = browser::source($source);
        $context = \context::instance_by_id($root->get_params()['contextid']);
        $fs = get_file_storage();
        foreach (['/nested/deep/three.txt', '/nested/deep/deeper/four.txt', '/other/five.txt', '/other/six.txt',
                '/seven.txt', '/nested/eight.txt'] as $path) {
            $fs->create_file_from_string(['contextid' => $context->id, 'component' => 'mod_folder', 'filearea' => 'content',
                'itemid' => 0, 'filepath' => dirname($path) === '/' ? '/' : dirname($path) . '/', 'filename' => basename($path)],
                $path);
        }
        $DB->delete_records('files', ['contextid' => $context->id, 'component' => 'mod_folder', 'filearea' => 'content',
            'filepath' => '/other/', 'filename' => '.']);
        $browser = get_file_browser();
        $encode = static fn(\file_info $node) => base64_encode(json_encode($node->get_params()));
        $node = static fn(string $path, string $name) =>
            $browser->get_file_info($context, 'mod_folder', 'content', 0, $path, $name);
        $removed = [$encode($node('/nested/', 'eight.txt')), $encode($node('/nested/deep/deeper/', '.'))];

        $counts = [];
        $operations = browser::review($scope, [$source], 50, '/', 'preserve', $removed, $counts);
        $top = '/' . clean_param($root->get_visible_name(), PARAM_FILE) . '/';
        $result = array_map(static fn($operation) => $operation['filepath'] . $operation['filename'], $operations);
        sort($result);
        $this->assertSame([$top . 'nested/deep/three.txt', $top . 'nested/one.txt', $top . 'nested/two.txt', $top . 'seven.txt'],
            $result);
        foreach ($operations as $operation) {
            $this->assertSame(json_encode($node($operation['filepath'] === $top ? '/' : substr($operation['filepath'],
                strlen($top) - 1), $operation['filename'])->get_params()), base64_decode($operation['source']));
        }
        $this->assertSame(3, $counts[$encode($node('/nested/', '.'))]);
        $this->assertSame(1, $counts[$encode($node('/nested/deep/', '.'))]);
        $this->assertArrayNotHasKey($encode($node('/nested/deep/deeper/', '.')), $counts);
    }

    /**
     * Reading a folder of a file area takes the same queries for a few files as for many.
     */
    public function test_file_area_is_read_in_a_fixed_number_of_queries(): void {
        global $DB;
        [$scope, $source] = $this->fixture();
        $context = \context::instance_by_id(browser::source($source)->get_params()['contextid']);
        $queries = static function() use ($scope, $source, $DB): int {
            $before = $DB->perf_get_queries();
            browser::review($scope, [$source], -1, '/');
            return $DB->perf_get_queries() - $before;
        };
        $few = $queries();
        $fs = get_file_storage();
        for ($index = 0; $index < 60; $index++) {
            $fs->create_file_from_string(['contextid' => $context->id, 'component' => 'mod_folder', 'filearea' => 'content',
                'itemid' => 0, 'filepath' => '/many/part' . ($index % 3) . '/', 'filename' => "file$index.txt"], "file $index");
        }
        $this->assertLessThan($few + 10, $queries());
    }

    /**
     * The files counted on the card of a folder are the files a selection of that folder alone brings, for an activity and for
     * the folders of its area, without a folder out of reach; a course is not counted on its card.
     */
    public function test_folder_totals_match_a_selection_of_each_folder(): void {
        global $DB;
        [$scope, $source] = $this->fixture();
        $context = \context::instance_by_id(browser::source($source)->get_params()['contextid']);
        $fs = get_file_storage();
        foreach (['/nested/deep/three.txt', '/other/four.txt', '/five.txt'] as $path) {
            $fs->create_file_from_string(['contextid' => $context->id, 'component' => 'mod_folder', 'filearea' => 'content',
                'itemid' => 0, 'filepath' => dirname($path) === '/' ? '/' : dirname($path) . '/', 'filename' => basename($path)],
                $path);
        }
        $DB->delete_records('files', ['contextid' => $context->id, 'component' => 'mod_folder', 'filearea' => 'content',
            'filepath' => '/other/', 'filename' => '.']);
        $browser = get_file_browser();
        $encode = static fn(\file_info $node) => base64_encode(json_encode($node->get_params()));
        $activity = $encode($browser->get_file_info($context));
        $nested = $encode($browser->get_file_info($context, 'mod_folder', 'content', 0, '/nested/', '.'));
        $this->assertTrue(source_listing::countable($activity));
        $this->assertTrue(source_listing::countable($nested));
        $this->assertFalse(source_listing::countable($encode($browser->get_file_info($context->get_course_context()))));

        $folders = [$activity, $source, $nested];
        $totals = source_tree::totals(array_combine($folders, array_map([browser::class, 'source'], $folders)));
        $this->assertSame([$activity => 4, $source => 4, $nested => 3], $totals);
        foreach ($folders as $folder) {
            $this->assertCount($totals[$folder], browser::review($scope, [$folder], -1, '/'));
        }
    }

    /**
     * Counting keeps to its limits: a folder that needs more file-browser lookups than its share is not counted, and once the
     * lookups are spent the folders after it are not either. A folder of a file area needs none, and the folders of one area
     * are counted in the same queries, however many they are.
     */
    public function test_folder_totals_keep_to_their_limits(): void {
        global $DB;
        [, $source] = $this->fixture();
        $context = \context::instance_by_id(browser::source($source)->get_params()['contextid']);
        $browser = get_file_browser();
        $encode = static fn(\file_info $node) => base64_encode(json_encode($node->get_params()));
        $nodes = static fn(array $folders) => array_combine($folders, array_map([browser::class, 'source'], $folders));
        $activity = $encode($browser->get_file_info($context));
        $this->assertSame([$source => 2], source_tree::totals($nodes([$source, $activity]), 0));
        $this->assertSame([], source_tree::totals($nodes([$activity, $source]), 0));
        $this->assertSame([$activity => 2, $source => 2], source_tree::totals($nodes([$activity, $source])));

        $fs = get_file_storage();
        $parts = [];
        for ($index = 0; $index < 30; $index++) {
            $fs->create_file_from_string(['contextid' => $context->id, 'component' => 'mod_folder', 'filearea' => 'content',
                'itemid' => 0, 'filepath' => "/part$index/", 'filename' => 'file.txt'], "file $index");
            $parts[] = $encode($browser->get_file_info($context, 'mod_folder', 'content', 0, "/part$index/", '.'));
        }
        $queries = function(array $folders) use ($nodes, $DB): int {
            $readable = $nodes($folders);
            $before = $DB->perf_get_queries();
            $this->assertSame(array_fill_keys($folders, 1), source_tree::totals($readable));
            return $DB->perf_get_queries() - $before;
        };
        $this->assertSame($queries(array_slice($parts, 0, 3)), $queries($parts));
    }

    /**
     * A file the file manager already holds, with the same name and content, is known as held and is not imported again,
     * wherever the selection would put it.
     */
    public function test_files_the_draft_holds_are_not_imported_again(): void {
        global $USER;
        [$scope, $source] = $this->fixture();
        $browser = get_file_browser();
        $context = \context::instance_by_id(browser::source($source)->get_params()['contextid']);
        $encode = static fn(\file_info $node) => base64_encode(json_encode($node->get_params()));
        $one = $encode($browser->get_file_info($context, 'mod_folder', 'content', 0, '/nested/', 'one.txt'));
        $two = $encode($browser->get_file_info($context, 'mod_folder', 'content', 0, '/nested/', 'two.txt'));
        get_file_storage()->create_file_from_string(['contextid' => \context_user::instance($USER->id)->id,
            'component' => 'user', 'filearea' => 'draft', 'itemid' => $scope['draftid'], 'filepath' => '/elsewhere/',
            'filename' => 'one.txt'], 'one');
        $this->assertSame([$one => true], source_listing::imported([$one, $two, $source], $scope['draftid']));
        $this->assertSame([], source_listing::imported([$one, $two], 0));
        $this->assertSame(['two.txt'], array_column(browser::review($scope, [$source], -1, '/'), 'filename'));
    }
}
