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
 * Native repository type settings tests.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker;

/**
 * Verify the repository type exposes no ignored administration settings.
 *
 * @covers \repository_multipicker
 */
#[\PHPUnit\Framework\Attributes\CoversClass(\repository_multipicker::class)]
final class lib_test extends \advanced_testcase {
    /**
     * The translated name is fixed, so core offers no settings page and no ignored plugin-name field.
     */
    public function test_repository_type_has_no_settings_page(): void {
        global $CFG;
        require_once($CFG->dirroot . '/repository/multipicker/lib.php');
        // Core hides the Settings link and form when a type has neither type nor instance options.
        $this->assertSame([], \repository_multipicker::get_type_option_names());
        $this->assertSame([], \repository_multipicker::get_instance_option_names());
    }
}
