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
 * Bounded display snapshots and reviewed branch exclusions.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\local;

/**
 * Short-lived display snapshots. Approval and copying always reauthorize the full source tree.
 */
final class preview {
    /**
     * Reuse a prepared selection for display only while its options and native draft remain identical.
     * @param string $token Bound scope token.
     * @param array $scope Current authorized scope.
     * @param array $options Selection request.
     * @param string $mode Display cache or fresh approval authorization.
     * @return array Prepared operations and directory counts.
     */
    public static function prepare(string $token, array $scope, array $options, string $mode = 'display'): array {
        global $DB, $USER;
        $draft = $DB->get_records(
            'files',
            ['contextid' => \context_user::instance($USER->id)->id,
                'component' => 'user', 'filearea' => 'draft', 'itemid' => $scope['draftid']],
            'id',
            'id, filepath, filename, contenthash, filesize, timemodified, author, license'
        );
        $signature = hash('sha256', json_encode([$options, $draft]));
        $snapshot = scope_cache::get_preview($token);
        if ($mode === 'display' && $snapshot && $snapshot['signature'] === $signature && $snapshot['expires'] >= time()) {
            foreach ($options['sources'] as $source) {
                browser::source($source);
            }
            return $snapshot;
        }
        $counts = [];
        $operations = browser::review(
            $scope,
            $options['sources'],
            $options['maxfiles'],
            $options['basepath'],
            $options['preservefolders'] ? 'preserve' : 'flat',
            $options['excluded'],
            $counts
        );
        $snapshot = ['operations' => $operations, 'counts' => $counts, 'signature' => $signature, 'expires' => time() + 15,
            'copymode' => $options['copymode'] ?? 'copy', 'switched' => $options['switched'] ?? []];
        scope_cache::set_preview($token, $snapshot);
        return $snapshot;
    }

    /**
     * Resolve checked destination branches to actual file sources, including unloaded descendants.
     * @param array $operations Current resulting files.
     * @param array $removed Explicit checked rows or directory prefixes.
     * @param array $kept Explicit unchecked rows or directory prefixes.
     * @return array Source exclusions for the recursive selection.
     */
    public static function exclusions(array $operations, array $removed, array $kept): array {
        return self::partition($operations, $removed, $kept)[0];
    }

    /**
     * Sort the resulting files by their most specific review rule; on a tie, the rule of the later list wins.
     * @param array $operations Current resulting files.
     * @param array ...$lists Lists of review rules: file nodes or directory prefixes.
     * @return array For each list, the sources of the files it decides; files no rule matches are in none.
     */
    public static function partition(array $operations, array ...$lists): array {
        $result = array_fill(0, count($lists), []);
        foreach ($operations as $operation) {
            $side = null;
            $specificity = -1;
            foreach (array_reverse($lists, true) as $index => $rules) {
                foreach ($rules as $rule) {
                    [$matches, $length] = self::match_rule($operation, $rule);
                    if ($matches && $length > $specificity) {
                        $side = $index;
                        $specificity = $length;
                    }
                }
            }
            if ($side !== null) {
                $result[$side][] = $operation['source'];
            }
        }
        return $result;
    }

    /**
     * Match a checked branch and report its specificity.
     *
     * @param array $operation Reviewed destination file.
     * @param string $rule Checked file or folder.
     * @return array Result.
     */
    private static function match_rule(array $operation, string $rule): array {
        if (strpos($rule, 'folder:') === 0) {
            $folder = substr($rule, 7);
            return [strpos($operation['filepath'], $folder) === 0, strlen($folder)];
        }
        return [$operation['source'] === $rule, PHP_INT_MAX];
    }
}
