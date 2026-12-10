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
 * Hook listener tests.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker;

use core\hook\output\before_requirejs_config;

/**
 * Verify that RequireJS serves the chooser with its ESM module.
 *
 * @covers \repository_multipicker\hook_listener
 */
#[\PHPUnit\Framework\Attributes\CoversClass(hook_listener::class)]
final class hook_listener_test extends \advanced_testcase {
    /**
     * The AMD name that browser.php starts is mapped to the ESM module Picker, through the callback in db/hooks.php.
     */
    public function test_chooser_name_is_mapped_to_its_esm_module(): void {
        $hook = new before_requirejs_config();
        \core\di::get(\core\hook\manager::class)->dispatch($hook);

        $map = $hook->get_requirejs_map();
        $this->assertSame('@moodle/lms/repository_multipicker/Picker', $map['*']['repository_multipicker/browser'] ?? null);
    }
}
