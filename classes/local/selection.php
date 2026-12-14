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
     * @param array $options Selection: sources, maxfiles, basepath, preservefolders, excluded and switched.
     * @param string $copymode Copy files or create aliases, except the switched files, which take the other method.
     * @param array $removed Review rules removed from the selection.
     * @param array $kept Review rules kept inside removed folders.
     * @param array $types Review rules imported as aliases, as copies, or with the method they had: aliased, copied, retained.
     * @param bool $relayout Whether the rules come from the review made with the other folder option: the review is made
     *     with the folder option of the selection and the unchecked rows stay in it, unchecked, instead of leaving the selection.
     * @return array Counts, exclusions and methods, plus the review level, with its unchecked rows, or the approved native file.
     */
    public static function prepare(
        string $token,
        array $scope,
        string $mode,
        array $options,
        string $copymode,
        array $removed = [],
        array $kept = [],
        array $types = [],
        bool $relayout = false
    ): array {
        if (!in_array($mode, self::MODES, true) || !in_array($copymode, self::COPYMODES, true)
                || ($relayout && $mode !== 'review')) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $types += ['aliased' => [], 'copied' => [], 'retained' => []];
        $retyped = $types['aliased'] || $types['copied'];
        $options['copymode'] = $copymode;
        $options['switched'] = $options['switched'] ?? [];
        // The rules name the rows of the review they come from, so they are read in it.
        $relayout = $relayout && ($removed || $retyped);
        $reviewed = $options;
        if ($relayout) {
            $reviewed['preservefolders'] = !$options['preservefolders'];
        }
        $snapshot = preview::prepare($token, $scope, $reviewed, $mode === 'approve' ? 'approve' : 'display');
        $unchecked = [];
        if ($removed || $retyped) {
            if ($removed) {
                $changes = preview::exclusions($snapshot['operations'], $removed, $kept);
                if ($relayout) {
                    $unchecked = $changes;
                } else {
                    $options['excluded'] = array_values(array_unique(array_merge($options['excluded'], $changes)));
                }
            }
            if ($retyped) {
                [$copymode, $options['switched']] = self::retype($snapshot['operations'], $copymode, $options['switched'], $types);
                $options['copymode'] = $copymode;
            }
            try {
                $snapshot = preview::prepare($token, $scope, $options);
            } catch (\moodle_exception $exception) {
                // When the new folder option gives an unchecked file the name of another, the unchecked files leave the
                // selection, as they would on import, so the review can be made.
                if (!$unchecked || $exception->errorcode !== 'conflict') {
                    throw $exception;
                }
                $options['excluded'] = array_values(array_unique(array_merge($options['excluded'], $unchecked)));
                $unchecked = [];
                $snapshot = preview::prepare($token, $scope, $options);
            }
        }
        $operations = $snapshot['operations'];
        $importable = browser::importable($operations);
        $result = ['count' => count($operations), 'importable' => count($importable), 'counts' => $snapshot['counts'],
            'excluded' => $options['excluded'], 'copymode' => $copymode, 'switched' => $options['switched']];
        if ($mode === 'inspect') {
            return $result;
        }
        if ($mode === 'review') {
            scope_cache::update($token, [], ['approval']);
            return $result + ['review' => review::level($operations, $copymode === 'reference', '/', 0, $options['switched']),
                'unchecked' => $unchecked ? review::unchecked($operations, $unchecked) : []];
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
            'preservefolders' => $options['preservefolders'], 'copymode' => $copymode, 'excluded' => $options['excluded'],
            'switched' => $options['switched']]);
        return $result + ['file' => self::native_file($token, $nonce, $scope, $importable[0]['filename'])];
    }

    /**
     * The import method of each resulting file once the methods chosen in the review are applied.
     * The rule of the whole review gives the method of the selection; the files whose method differs from it are switched.
     * A file under a rule that retains its method, or under no rule, keeps the one it had.
     *
     * @param array $operations Resulting files before the change.
     * @param string $copymode Method of the selection before the change.
     * @param array $switched Sources that took the other method before the change.
     * @param array $types Review rules: aliased, copied and retained.
     * @return array The method of the selection and its switched sources.
     */
    private static function retype(array $operations, string $copymode, array $switched, array $types): array {
        [$aliased, $copied] = preview::partition($operations, $types['aliased'], $types['copied'], $types['retained']);
        $aliased = array_flip($aliased);
        $copied = array_flip($copied);
        $before = array_flip($switched);
        $method = in_array('folder:/', $types['aliased'], true) ? 'reference'
            : (in_array('folder:/', $types['copied'], true) ? 'copy' : $copymode);
        $result = [];
        foreach ($operations as $operation) {
            $source = $operation['source'];
            $reference = isset($aliased[$source])
                || (!isset($copied[$source]) && ($copymode === 'reference') !== isset($before[$source]));
            if ($reference !== ($method === 'reference')) {
                $result[] = $source;
            }
        }
        return [$method, $result];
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
