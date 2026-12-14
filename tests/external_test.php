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
 * Chooser web service tests.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker;

use repository_multipicker\external\count_files;
use repository_multipicker\external\get_listing;
use repository_multipicker\external\get_review_level;
use repository_multipicker\external\prepare_selection;
use repository_multipicker\external\select_all;
use repository_multipicker\local\browser;
use repository_multipicker\local\scope_cache;

/**
 * Verify the services that replace the legacy browser endpoint.
 *
 * @covers \repository_multipicker\external\api
 * @covers \repository_multipicker\external\count_files
 * @covers \repository_multipicker\external\get_listing
 * @covers \repository_multipicker\external\select_all
 * @covers \repository_multipicker\external\get_review_level
 * @covers \repository_multipicker\external\prepare_selection
 * @covers \repository_multipicker\local\input
 * @covers \repository_multipicker\local\scope_cache
 * @covers \repository_multipicker\local\selection
 * @covers \repository_multipicker\output\review
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\external\api::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\external\count_files::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\external\get_listing::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\external\select_all::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\external\get_review_level::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\external\prepare_selection::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\input::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\scope_cache::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\local\selection::class)]
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker\output\review::class)]
final class external_test extends \advanced_testcase {
    /**
     * Create a Folder activity with two nested files and a native repository scope for it.
     *
     * @return string Encoded content area of the Folder activity.
     */
    private function fixture(): string {
        global $CFG, $DB, $USER;
        require_once($CFG->dirroot . '/repository/lib.php');
        $this->resetAfterTest();
        $this->setAdminUser();
        $course = $this->getDataGenerator()->create_course();
        $folder = $this->getDataGenerator()->create_module('folder', ['course' => $course->id]);
        $context = \context_module::instance($folder->cmid);
        foreach (['one.txt' => 'one', 'two.txt' => 'two'] as $name => $content) {
            get_file_storage()->create_file_from_string(['contextid' => $context->id, 'component' => 'mod_folder',
                'filearea' => 'content', 'itemid' => 0, 'filepath' => '/nested/', 'filename' => $name], $content);
        }
        if (!$DB->record_exists('repository', ['type' => 'multipicker'])) {
            (new \repository_type('multipicker'))->create(false);
        }
        $typeid = $DB->get_field('repository', 'id', ['type' => 'multipicker'], MUST_EXIST);
        scope_cache::set('external', ['userid' => $USER->id, 'expires' => time() + 3600,
            'repositoryid' => (int)$DB->get_field('repository_instances', 'id', ['typeid' => $typeid], MUST_EXIST),
            'contextid' => $context->id, 'draftid' => file_get_unused_draft_itemid(), 'types' => ['*'],
            'maxbytes' => -1, 'areamaxbytes' => -1]);
        $area = get_file_browser()->get_file_info($context, 'mod_folder', 'content', 0, '/', '.');
        return base64_encode(json_encode($area->get_params()));
    }

    /**
     * Prepare a selection through the service and validate its response description.
     *
     * @param string $mode inspect, review or approve.
     * @param array $sources Selected source nodes.
     * @return array Cleaned response.
     */
    private function prepare(string $mode, array $sources): array {
        return prepare_selection::clean_returnvalue(
            prepare_selection::execute_returns(),
            prepare_selection::execute('external', $mode, ['sources' => $sources, 'maxfiles' => 5])
        );
    }

    /**
     * Listing, selecting, reviewing and approving follow the same scope and return their described structures.
     */
    public function test_listing_review_and_approval_round_trip(): void {
        $area = $this->fixture();
        $listing = get_listing::clean_returnvalue(get_listing::execute_returns(), get_listing::execute('external', $area));
        $this->assertCount(1, $listing['cards']);
        $this->assertTrue($listing['cards'][0]['folder']);
        $this->assertSame('nested', $listing['cards'][0]['name']);
        $this->assertTrue($listing['cards'][0]['countable']);
        $nested = $listing['cards'][0]['source'];
        $counts = count_files::clean_returnvalue(count_files::execute_returns(), count_files::execute('external', [$nested]));
        $this->assertSame([['source' => $nested, 'count' => 2]], $counts['counts']);
        $all = select_all::clean_returnvalue(select_all::execute_returns(), select_all::execute('external', $area));
        $this->assertSame($listing['selection'], $all['sources']);

        $inspect = $this->prepare('inspect', $all['sources']);
        $this->assertSame(2, $inspect['count']);
        $this->assertSame(2, $inspect['importable']);
        // Counts cover the selected folder and every ancestor that shows a badge.
        $this->assertSame(2, array_column($inspect['counts'], 'count', 'source')[$all['sources'][0]]);
        $this->assertArrayNotHasKey('review', $inspect);

        $review = $this->prepare('review', $all['sources']);
        $this->assertSame('nested', $review['review']['nodes'][0]['name']);
        $level = get_review_level::clean_returnvalue(
            get_review_level::execute_returns(),
            get_review_level::execute('external', '/nested/')
        );
        $this->assertSame(['one.txt', 'two.txt'], array_column($level['nodes'], 'name'));

        $approval = $this->prepare('approve', $all['sources']);
        $this->assertStringStartsWith('batch:external:', $approval['file']['source']);
        $scope = scope_cache::get('external');
        $operations = browser::review($scope, $all['sources'], 5, '/');
        $this->assertSame(browser::fingerprint($operations), $scope['approval']);
    }

    /**
     * A file the file manager already holds is marked on its card and is left out of the selection of its folder and of
     * Select all.
     */
    public function test_files_the_draft_holds_are_marked_and_not_selected(): void {
        global $USER;
        $area = $this->fixture();
        $listing = get_listing::clean_returnvalue(get_listing::execute_returns(), get_listing::execute('external', $area));
        $nested = $listing['cards'][0]['source'];
        get_file_storage()->create_file_from_string(['contextid' => \context_user::instance($USER->id)->id,
            'component' => 'user', 'filearea' => 'draft', 'itemid' => scope_cache::get('external')['draftid'],
            'filepath' => '/', 'filename' => 'one.txt'], 'one');
        $listing = get_listing::clean_returnvalue(get_listing::execute_returns(), get_listing::execute('external', $nested));
        $this->assertSame(['one.txt' => true, 'two.txt' => false], array_column($listing['cards'], 'imported', 'name'));
        $two = array_column($listing['cards'], 'source', 'name')['two.txt'];
        $this->assertSame([$two], $listing['selection']);
        $all = select_all::clean_returnvalue(select_all::execute_returns(), select_all::execute('external', $nested));
        $this->assertSame([$two], $all['sources']);
    }

    /**
     * Make the review again with the other folder option, from the rules of the review made with the current one.
     *
     * @param array $sources Selected source nodes.
     * @param bool $preserve Folder option of the new review.
     * @param array $removed Unchecked rows of the review on show.
     * @param array $kept Rows checked again inside them.
     * @return array Cleaned response.
     */
    private function relayout(array $sources, bool $preserve, array $removed, array $kept = []): array {
        return prepare_selection::clean_returnvalue(
            prepare_selection::execute_returns(),
            prepare_selection::execute('external', 'review', ['sources' => $sources, 'maxfiles' => 5,
                'preservefolders' => $preserve], $removed, $kept, 0, [], [], [], true)
        );
    }

    /**
     * Changing the folder option of a review keeps its unchecked rows in the new review, unchecked, and every file in the
     * selection: an unchecked file is a row of its own, and a folder whose files are all unchecked is one rule.
     */
    public function test_relayout_keeps_unchecked_rows(): void {
        $area = $this->fixture();
        $sources = select_all::execute('external', $area)['sources'];
        $this->prepare('review', $sources);
        $files = array_column(get_review_level::execute('external', '/nested/')['nodes'], 'source', 'name');

        $flat = $this->relayout($sources, false, [$files['one.txt']]);
        $this->assertSame(2, $flat['count']);
        $this->assertSame([], $flat['excluded']);
        $this->assertSame(['one.txt', 'two.txt'], array_column($flat['review']['nodes'], 'name'));
        $this->assertSame([['rule' => $files['one.txt'], 'path' => '/', 'files' => 1]], $flat['unchecked']);

        // An unchecked folder leaves its files unchecked in the flat review, and they make the folder again once it is kept.
        $flat = $this->relayout($sources, false, ['folder:/nested/']);
        $this->assertEqualsCanonicalizing([$files['one.txt'], $files['two.txt']], array_column($flat['unchecked'], 'rule'));
        $folders = $this->relayout($sources, true, array_column($flat['unchecked'], 'rule'));
        $this->assertSame([['rule' => 'folder:/nested/', 'path' => '/nested/', 'files' => 2]], $folders['unchecked']);

        // A file checked again inside an unchecked folder stays checked.
        $flat = $this->relayout($sources, false, ['folder:/nested/'], [$files['two.txt']]);
        $this->assertSame([$files['one.txt']], array_column($flat['unchecked'], 'rule'));
    }

    /**
     * When the new folder option would give an unchecked file the name of another file, the unchecked files leave the
     * selection, as they would on import, so the review can still be made.
     */
    public function test_relayout_conflict_leaves_unchecked_files_out(): void {
        $area = $this->fixture();
        get_file_storage()->create_file_from_string(['contextid' => scope_cache::get('external')['contextid'],
            'component' => 'mod_folder', 'filearea' => 'content', 'itemid' => 0, 'filepath' => '/other/',
            'filename' => 'one.txt'], 'another one');
        $sources = select_all::execute('external', $area)['sources'];
        $this->prepare('review', $sources);
        $files = array_column(get_review_level::execute('external', '/nested/')['nodes'], 'source', 'name');

        $flat = $this->relayout($sources, false, [$files['one.txt']]);
        $this->assertSame(2, $flat['count']);
        $this->assertSame([$files['one.txt']], $flat['excluded']);
        $this->assertSame([], $flat['unchecked']);
    }

    /**
     * Source identifiers must use core's encoded node format before reaching the File API, beyond plain-text cleaning.
     */
    public function test_malformed_source_identifier_is_rejected(): void {
        $this->fixture();
        $this->expectException(\invalid_parameter_exception::class);
        // Plain text that passes PARAM_TEXT but is not an encoded node.
        prepare_selection::execute('external', 'inspect', ['sources' => ['not a node!'], 'maxfiles' => 5]);
    }

    /**
     * Review folder rules must be destination directories.
     */
    public function test_malformed_review_rule_is_rejected(): void {
        $area = $this->fixture();
        $sources = get_listing::execute('external', $area)['selection'];
        $this->expectException(\invalid_parameter_exception::class);
        prepare_selection::execute('external', 'review', ['sources' => $sources, 'maxfiles' => 5], ['folder:../other']);
    }

    /**
     * Disabling the repository revokes scopes that are still open.
     */
    public function test_disabled_repository_revokes_open_scope(): void {
        $area = $this->fixture();
        \repository::get_type_by_typename('multipicker')->update_visibility(false);
        $this->expectException(\moodle_exception::class);
        get_listing::execute('external', $area);
    }
}
