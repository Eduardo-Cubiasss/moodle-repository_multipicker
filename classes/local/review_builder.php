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
 * Preflight destination paths, conflicts and native count/type/byte limits before writes.
 */
final class review_builder {
    /** @var array Authorized native scope. */
    private array $scope;
    /** @var string Native destination base. */
    private string $basepath;
    /** @var int Native file limit. */
    private int $maxfiles;
    /** @var int Existing draft file count. */
    private int $existingcount;
    /** @var int Resulting draft bytes. */
    private int $bytes = 0;
    /** @var array Destination hashes. */
    private array $paths = [];
    /** @var array Names and content hashes of the files the draft already holds. */
    private array $held = [];

    /**
     * Read the native draft state used for count, byte and conflict checks.
     *
     * @param array $scope Authorized draft scope.
     * @param int $maxfiles Native file limit.
     * @param string $basepath Native destination directory.
     */
    public function __construct(array $scope, int $maxfiles, string $basepath) {
        global $USER;
        $this->scope = $scope;
        $this->maxfiles = $maxfiles;
        $basepath = '/' . trim(clean_param($basepath, PARAM_PATH), '/') . '/';
        $this->basepath = $basepath === '//' ? '/' : $basepath;
        $context = \context_user::instance($USER->id);
        $existing = get_file_storage()->get_area_files($context->id, 'user', 'draft', $scope['draftid'], 'id', false);
        $this->existingcount = count($existing);
        foreach ($existing as $file) {
            $this->paths[$file->get_filepath() . $file->get_filename()] = $file->get_contenthash();
            $this->held[$file->get_filename() . '/' . $file->get_contenthash()] = true;
            $this->bytes += $file->get_filesize();
        }
    }

    /**
     * Build.
     *
     * @param array $sources Selected source nodes.
     * @param string $layout Preserve or flatten source paths.
     * @param array $excluded Removed source descendants.
     * @param array $counts Resulting directory counts.
     * @return array Result.
     */
    public function build(array $sources, string $layout, array $excluded, array &$counts): array {
        $counts = [];
        $operations = [];
        $importable = 0;
        foreach (source_tree::files($sources, $excluded, (array)$this->scope['types']) as [$file, $params, $relative, $ancestors]) {
            $operation = $this->operation($file, $params, $layout === 'preserve' ? $relative : '', $importable);
            if ($operation === null) {
                continue;
            }
            $importable += empty($operation['missing']) ? 1 : 0;
            foreach ($ancestors as $ancestor) {
                $counts[$ancestor] = ($counts[$ancestor] ?? 0) + 1;
            }
            $operations[] = $operation;
        }
        return $operations;
    }

    /**
     * Operation.
     *
     * @param \stored_file $file Authorized source file.
     * @param array $params Native source identity.
     * @param string $relative Relative source path.
     * @param int $count Prepared importable file count.
     * @return array|null Result.
     */
    private function operation(\stored_file $file, array $params, string $relative, int $count): ?array {
        $types = (array)$this->scope['types'];
        if (!in_array('*', $types, true) && !file_extension_in_typegroup($file->get_filename(), $types)) {
            throw new \moodle_exception('limittype', 'repository_multipicker', '', $file->get_filename());
        }
        $filepath = destination_path::make($this->basepath, $relative);
        $key = $filepath . $file->get_filename();
        // A file the draft already holds, by name and content, is not imported again, wherever it would go; the chooser shows
        // it as chosen and does not let it be chosen.
        if (isset($this->held[$file->get_filename() . '/' . $file->get_contenthash()])
                || (isset($this->paths[$key]) && $this->paths[$key] === $file->get_contenthash())) {
            return null;
        }
        $operation = ['source' => base64_encode(json_encode($params)), 'filepath' => $filepath,
            'filename' => $file->get_filename(), 'hash' => $file->get_contenthash()];
        // A copy shares the source content hash, so missing content would only surface later as an unreadable draft file.
        // Such files stay selectable and are reported in the review, but are never copied, limited or path-checked.
        // External references fetch their content from the owning repository instead.
        if (!$file->is_external_file() && !get_file_storage()->get_file_system()->is_file_readable_remotely_by_storedfile($file)) {
            return $operation + ['missing' => true];
        }
        if (isset($this->paths[$key])) {
            throw new \moodle_exception('conflict', 'repository_multipicker');
        }
        $this->check_limits($file, $count);
        $this->paths[$key] = $file->get_contenthash();
        return $operation;
    }

    /**
     * Check limits.
     *
     * @param \stored_file $file Authorized source file.
     * @param int $count Prepared file count.
     */
    private function check_limits(\stored_file $file, int $count): void {
        $size = $file->get_filesize();
        $this->bytes += $size;
        if ($this->scope['maxbytes'] > 0 && $size > $this->scope['maxbytes']) {
            throw new \moodle_exception('limitfilesize', 'repository_multipicker', '', (object)[
                'name' => $file->get_filename(), 'size' => display_size($size),
                'max' => display_size($this->scope['maxbytes'])]);
        }
        if ($this->scope['areamaxbytes'] > 0 && $this->bytes > $this->scope['areamaxbytes']) {
            throw new \moodle_exception('limitarea', 'repository_multipicker', '', display_size($this->scope['areamaxbytes']));
        }
        if ($this->maxfiles >= 0 && $this->existingcount + $count + 1 > $this->maxfiles) {
            throw new \moodle_exception('limitmaxfiles', 'repository_multipicker', '', $this->maxfiles);
        }
        if ($count >= browser::MAXFILES) {
            throw new \moodle_exception('limitfiles', 'repository_multipicker', '', browser::MAXFILES);
        }
    }
}
