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
 * Session cache for chooser scopes and their short-lived display snapshots.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\local;

/**
 * Keeps scopes out of $SESSION; the cache is bound to the current session and user by the Cache API.
 */
final class scope_cache {
    /**
     * Session cache instance.
     *
     * @return \cache_session|\cache Selections cache.
     */
    private static function cache() {
        return \cache::make('repository_multipicker', 'selections');
    }

    /**
     * Read a scope.
     *
     * @param string $token Random scope token.
     * @return array|null Stored scope.
     */
    public static function get(string $token): ?array {
        $scope = self::cache()->get('scope_' . $token);
        return is_array($scope) ? $scope : null;
    }

    /**
     * Store a complete scope.
     *
     * @param string $token Random scope token.
     * @param array $scope Scope data.
     */
    public static function set(string $token, array $scope): void {
        self::cache()->set('scope_' . $token, $scope);
    }

    /**
     * Merge fields into a stored scope and drop others.
     *
     * @param string $token Random scope token.
     * @param array $fields Fields to set.
     * @param array $remove Field names to remove.
     */
    public static function update(string $token, array $fields, array $remove = []): void {
        $scope = self::get($token);
        if ($scope === null) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        self::set($token, array_diff_key(array_merge($scope, $fields), array_flip($remove)));
    }

    /**
     * Read the display snapshot of a scope.
     *
     * @param string $token Random scope token.
     * @return array|null Prepared operations, counts, signature and expiry.
     */
    public static function get_preview(string $token): ?array {
        $preview = self::cache()->get('preview_' . $token);
        return is_array($preview) ? $preview : null;
    }

    /**
     * Store the display snapshot of a scope.
     *
     * @param string $token Random scope token.
     * @param array $preview Prepared operations, counts, signature and expiry.
     */
    public static function set_preview(string $token, array $preview): void {
        self::cache()->set('preview_' . $token, $preview);
    }
}
