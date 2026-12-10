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
 * Inspect, review and approve a recursive selection.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\local;

use repository_multipicker\output\review;

/**
 * Turn a selection into counts, a review tree or a one-time approval for the native picker.
 */
final class selection {
    /** @var array Accepted preparation modes. */
    public const MODES = ['inspect', 'review', 'approve'];
    /** @var array Accepted import methods. */
    public const COPYMODES = ['copy', 'reference'];

    /**
     * Prepare a selection.
     *
     * @param string $token Bound scope token.
     * @param array $scope Current authorized scope.
     * @param string $mode Inspect counts, display a review or approve an import.
     * @param array $options Selection: sources, maxfiles, basepath, preservefolders and excluded.
     * @param string $copymode Copy files or create aliases.
     * @param array $removed Review rules removed from the selection.
     * @param array $kept Review rules kept inside removed folders.
     * @return array Counts and exclusions, plus the review level or the approved native file.
     */
    public static function prepare(
        string $token,
        array $scope,
        string $mode,
        array $options,
        string $copymode,
        array $removed = [],
        array $kept = []
    ): array {
        if (!in_array($mode, self::MODES, true) || !in_array($copymode, self::COPYMODES, true)) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $snapshot = preview::prepare($token, $scope, $options, $mode === 'approve' ? 'approve' : 'display');
        if ($removed) {
            $changes = preview::exclusions($snapshot['operations'], $removed, $kept);
            $options['excluded'] = array_values(array_unique(array_merge($options['excluded'], $changes)));
            $snapshot = preview::prepare($token, $scope, $options);
        }
        $operations = $snapshot['operations'];
        $importable = browser::importable($operations);
        $result = ['count' => count($operations), 'importable' => count($importable), 'counts' => $snapshot['counts'],
            'excluded' => $options['excluded']];
        if ($mode === 'inspect') {
            return $result;
        }
        if ($mode === 'review') {
            scope_cache::update($token, [], ['approval']);
            return $result + ['review' => review::level($operations, $copymode === 'reference')];
        }
        if (!$operations) {
            throw new \moodle_exception('nothing', 'repository_multipicker');
        }
        if (!$importable) {
            throw new \moodle_exception('nothingimportable', 'repository_multipicker');
        }
        $nonce = bin2hex(random_bytes(16));
        scope_cache::update($token, ['approval' => browser::fingerprint($operations), 'approvalnonce' => $nonce,
            'sources' => $options['sources'], 'maxfiles' => $options['maxfiles'], 'basepath' => $options['basepath'],
            'preservefolders' => $options['preservefolders'], 'copymode' => $copymode, 'excluded' => $options['excluded']]);
        return $result + ['file' => self::native_file($token, $nonce, $scope, $importable[0]['filename'])];
    }

    /**
     * The single native picker entry that stands for an approved batch.
     *
     * @param string $token Bound scope token.
     * @param string $nonce One-time approval nonce.
     * @param array $scope Current authorized scope.
     * @param string $title First importable filename.
     * @return array Native file entry for M.core_filepicker.select_file().
     */
    private static function native_file(string $token, string $nonce, array $scope, string $title): array {
        global $OUTPUT;
        $source = 'batch:' . $token . ':' . $nonce;
        return ['title' => $title, 'source' => $source,
            'sourcekey' => sha1($source . \repository::get_secret_key() . sesskey()),
            'repository_id' => (int)$scope['repositoryid'],
            'thumbnail' => $OUTPUT->image_url('f/document')->out(false)];
    }
}
