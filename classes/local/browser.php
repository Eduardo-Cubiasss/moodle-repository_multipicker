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
 * Authorized Server files browsing, recursive selection and atomic draft copies.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\local;

/**
 * Uses core file-browser permissions instead of course-family or catalog rules.
 */
class browser {
    /** @var int Selected roots per request. */
    public const MAXROOTS = 500;
    /** @var int Source nodes visited by one traversal: file-browser lookups, and the files and folders of the areas read whole. */
    public const MAXNODES = 10000;
    /** @var int File-browser lookups made to count the files of the folders of one page; one folder may make a quarter of them. */
    public const MAXCOUNTNODES = 2000;
    /** @var int Resulting files per import. */
    public const MAXFILES = 5000;
    /** @var array Scope fields written by an approval and consumed by its import. */
    public const APPROVALFIELDS = ['approval', 'approvalnonce', 'sources', 'excluded', 'maxfiles', 'basepath',
        'copymode', 'switched', 'preservefolders'];

    /**
     * Resolve a live approval scope for the current user.
     *
     * @param string $token Session scope.
     * @param int $draftid Native draft supplied when a new filemanager has finished initialization.
     * @return array Current scope.
     */
    public static function scope(string $token, int $draftid = 0): array {
        global $USER;
        $scope = scope_cache::get($token);
        if (!$scope || $scope['userid'] != $USER->id || $scope['expires'] < time()) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        require_capability('repository/multipicker:view', \context::instance_by_id($scope['contextid']));
        if (!empty($scope['repositoryid'])) {
            // Disabling the repository or losing access to it revokes open scopes immediately.
            $repository = \repository::get_repository_by_id($scope['repositoryid'], $scope['contextid']);
            if (!$repository->is_visible()) {
                throw new \moodle_exception('unavailable', 'repository_multipicker');
            }
            $repository->check_capability();
        }
        if (!$scope['draftid'] && $draftid > 0) {
            scope_cache::update($token, ['draftid' => $draftid]);
            $scope['draftid'] = $draftid;
        }
        return $scope;
    }

    /**
     * Resolve a source through Moodle file-browser permissions.
     *
     * @param string $encoded Core JSON node parameters.
     * @return \file_info Authorized node.
     */
    public static function source(string $encoded): \file_info {

        $params = json_decode(base64_decode($encoded, true) ?: '', true, 8);
        if (!is_array($params) || empty($params['contextid'])) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $context = \context::instance_by_id((int)$params['contextid'], MUST_EXIST);
        $fields = ['component' => PARAM_COMPONENT, 'filearea' => PARAM_AREA,
            'itemid' => PARAM_INT, 'filepath' => PARAM_PATH, 'filename' => PARAM_FILE];
        $values = [];
        foreach ($fields as $field => $type) {
            $values[] = isset($params[$field]) ? clean_param($params[$field], $type) : null;
        }
        $node = get_file_browser()->get_file_info($context, ...$values);
        if (!$node || !$node->is_readable()) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        return $node;
    }

    /**
     * Browse only one authorized directory; no eager recursive inventory.
     * @param array $scope Bound native context.
     * @param string $path Encoded directory.
     * @param int $page Zero-based page.
     * @param string $query Native Server files search terms.
     * @return array Template data.
     */
    public static function listing(array $scope, string $path, int $page, string $query = ''): array {
        if (!empty($scope['repositoryid'])) {
            return source_listing::native($scope, $path, $page, $query);
        }
        return source_listing::from_context($scope, $path, $page);
    }

    /**
     * Expand selected directories once, authorize each file and preflight all limits/conflicts.
     * @param array $scope Native scope.
     * @param array $sources Encoded selected nodes.
     * @param int $maxfiles Native client maximum; core validates again when the owning form is saved.
     * @param string $basepath Native destination directory.
     * @param string $layout Preserve or flatten selected source folder paths.
     * @param array $excluded Source nodes removed from a recursive selection.
     * @param array $counts Recursive selected-file totals keyed by encoded directory.
     * @return array Resulting file operations.
     */
    public static function review(
        array $scope,
        array $sources,
        int $maxfiles,
        string $basepath,
        string $layout = 'preserve',
        array $excluded = [],
        array &$counts = []
    ): array {
        if (!$sources || !$scope['draftid']) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        if (count($sources) > self::MAXROOTS) {
            throw new \moodle_exception('limitroots', 'repository_multipicker', '', self::MAXROOTS);
        }
        if (count($excluded) > self::MAXFILES) {
            throw new \moodle_exception('limitfiles', 'repository_multipicker', '', self::MAXFILES);
        }
        return (new review_builder($scope, $maxfiles, $basepath))->build($sources, $layout, $excluded, $counts);
    }

    /**
     * Recheck the entire approval before any writes; no silent overwrites.
     * @param string $token Session approval.
     * @param array $record Native draft destination.
     * @param int $maxbytes Native maximum.
     * @param int $areamaxbytes Native area maximum.
     * @return array Native picker response.
     */
    public static function apply(string $token, array $record, int $maxbytes, int $areamaxbytes): array {

        global $DB, $USER, $OUTPUT;
        $scope = self::scope($token);
        if ((int)$record['itemid'] !== $scope['draftid'] || empty($scope['approval'])) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $scope = self::tighten_limits($scope, $maxbytes, $areamaxbytes);
        $operations = self::review(
            $scope,
            $scope['sources'],
            $scope['maxfiles'],
            $scope['basepath'],
            ($scope['preservefolders'] ?? true) ? 'preserve' : 'flat',
            $scope['excluded'] ?? []
        );
        if (!hash_equals($scope['approval'], self::fingerprint($operations))) {
            throw new \moodle_exception('unavailable', 'repository_multipicker');
        }
        $fs = get_file_storage();
        $context = \context_user::instance($USER->id);
        $transaction = $DB->start_delegated_transaction();
        $first = null;
        // Each file takes the method of the selection, or the other one when it is switched.
        $aliases = ($scope['copymode'] ?? 'copy') === 'reference';
        $switched = array_flip($scope['switched'] ?? []);
        foreach (self::importable($operations) as $operation) {
            $reference = $aliases !== isset($switched[$operation['source']]);
            $copied = self::copy_operation($scope, $operation, $reference, $context->id, $fs);
            $first = $first ?: $copied;
        }
        $transaction->allow_commit();
        // Native filemanagers can reopen the same embedded browser after an import.
        // Consume its approval, while retaining the authorized browsing scope.
        scope_cache::update($token, [], self::APPROVALFIELDS);
        return ['url' => \moodle_url::make_draftfile_url(
            $scope['draftid'],
            $first->get_filepath(),
            $first->get_filename()
        )->out(false), 'id' => $scope['draftid'], 'file' => $first->get_filename(),
            'icon' => $OUTPUT->image_url('f/document')->out(false)];
    }

    /**
     * Identify an approved set of operations without keeping the whole list in the session.
     *
     * @param array $operations Reviewed operations.
     * @return string SHA-256 of the operations.
     */
    public static function fingerprint(array $operations): string {
        return hash('sha256', json_encode($operations));
    }

    /**
     * Operations whose source content is available; files with missing content are reported, never copied.
     *
     * @param array $operations Reviewed operations.
     * @return array Copyable operations.
     */
    public static function importable(array $operations): array {
        return array_values(array_filter($operations, static fn($operation) => empty($operation['missing'])));
    }

    /**
     * Tighten limits.
     *
     * @param array $scope Approved native scope.
     * @param int $maxbytes Latest native file maximum.
     * @param int $areamaxbytes Latest native area maximum.
     * @return array Result.
     */
    private static function tighten_limits(array $scope, int $maxbytes, int $areamaxbytes): array {
        foreach (['maxbytes' => $maxbytes, 'areamaxbytes' => $areamaxbytes] as $key => $value) {
            if ($value > 0 && ($scope[$key] <= 0 || $value < $scope[$key])) {
                $scope[$key] = $value;
            }
        }
        return $scope;
    }

    /**
     * Copy operation.
     *
     * @param array $scope Approved native scope.
     * @param array $operation Revalidated operation.
     * @param bool $reference Whether an alias is created instead of a copy.
     * @param int $contextid Native user context.
     * @param \file_storage $fs Native storage.
     * @return stored_file Result.
     */
    private static function copy_operation(
        array $scope,
        array $operation,
        bool $reference,
        int $contextid,
        \file_storage $fs
    ): \stored_file {
        global $USER;
        $node = self::source($operation['source']);
        $params = $node->get_params();
        $file = source_tree::stored_file($node);
        $destination = ['contextid' => $contextid, 'component' => 'user',
            'filearea' => 'draft', 'itemid' => $scope['draftid'], 'filepath' => $operation['filepath'],
            'filename' => $operation['filename'], 'userid' => $USER->id,
            'author' => $file->get_author(), 'license' => $file->get_license(),
            'source' => \repository::build_source_field($file->get_source())];
        if ($reference) {
            $destination['contenthash'] = $file->get_contenthash();
            $destination['filesize'] = $file->get_filesize();
            $repositoryid = $file->is_external_file() ? $file->get_repository_id() : $scope['repositoryid'];
            $reference = $file->is_external_file() ? $file->get_reference() : \file_storage::pack_reference($params);
            $copied = $fs->create_file_from_reference($destination, $repositoryid, $reference);
        } else {
            $copied = $fs->create_file_from_storedfile($destination, $file);
        }
        return $copied;
    }
}
