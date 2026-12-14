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
 * Resulting draft files organized by destination directory.
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\output;

/**
 * Render reviewed operations without exposing storage references as user labels.
 */
final class review implements \renderable, \templatable {
    /** @var array Reviewed file operations. */
    private $operations;
    /** @var bool Native aliases are requested. */
    private $aliases;

    /**
     * Create a destination-file review model.
     * @param array $operations Reviewed file operations.
     * @param bool $aliases Use aliases instead of independent copies.
     */
    public function __construct(array $operations, bool $aliases) {
        $this->operations = $operations;
        $this->aliases = $aliases;
    }

    /**
     * Export one destination tree using native Moodle icons.
     *
     * {@inheritdoc}
     * @param \renderer_base $output Native renderer.
     * @return array Template context.
     */
    public function export_for_template(\renderer_base $output): array {
        return self::level($this->operations, $this->aliases);
    }

    /**
     * Export only direct children of a reviewed destination, with bounded pages.
     * @param array $operations Already prepared operations.
     * @param bool $aliases Native reference mode of the selection.
     * @param string $path Directory prefix, not a source token.
     * @param int $page Zero-based child page.
     * @param array $switched Sources imported with the other method.
     * @return array One review level.
     */
    public static function level(array $operations, bool $aliases, string $path = '/', int $page = 0, array $switched = []): array {
        $nodes = [];
        $missing = 0;
        $references = 0;
        $switched = array_flip($switched);
        foreach ($operations as $operation) {
            $lost = empty($operation['missing']) ? 0 : 1;
            // Files with missing content are not imported, so they are not counted as aliases.
            $reference = $aliases !== isset($switched[$operation['source']]) && !$lost ? 1 : 0;
            $missing += $lost;
            $references += $reference;
            if (strpos($operation['filepath'], $path) !== 0) {
                continue;
            }
            $remaining = substr($operation['filepath'], strlen($path));
            if ($remaining !== '') {
                $name = explode('/', $remaining)[0];
                $key = 'folder:' . $path . $name . '/';
                $nodes[$key] = $nodes[$key] ?? ['name' => $name, 'folder' => true, 'source' => $key,
                    'path' => $path . $name . '/', 'count' => 0, 'missing' => 0, 'aliases' => false, 'references' => 0];
                $nodes[$key]['count']++;
                $nodes[$key]['missing'] += $lost;
                $nodes[$key]['references'] += $reference;
            } else {
                $nodes[$operation['source']] = ['name' => $operation['filename'], 'folder' => false,
                    'source' => $operation['source'], 'path' => $path, 'count' => 0,
                    'aliases' => $aliases !== isset($switched[$operation['source']]), 'references' => $reference,
                    'missing' => $lost];
            }
        }
        uasort($nodes, static fn($a, $b) => ($b['folder'] <=> $a['folder']) ?: strnatcasecmp($a['name'], $b['name']));
        $page = max(0, $page);
        return ['nodes' => array_slice(array_values($nodes), $page * 30, 30), 'count' => count($operations),
            'references' => $references,
            'next' => count($nodes) > ($page + 1) * 30, 'nextpage' => $page + 1, 'path' => $path,
            'summary' => self::summary($missing, count($operations), $path, $page)];
    }

    /**
     * The unchecked rows of a review, as the fewest rules that name them: a folder whose files are all unchecked is one rule,
     * and the other unchecked files are a rule each. Each rule carries the folder of its row and the files it leaves out that
     * can be imported, so the review counts what Import brings in without asking again.
     *
     * @param array $operations Resulting files of the review.
     * @param array $sources Sources of the unchecked files.
     * @return array Rules, each with its rule, the destination folder of its row and its importable files.
     */
    public static function unchecked(array $operations, array $sources): array {
        $out = array_flip($sources);
        $total = [];
        $left = [];
        $available = [];
        $children = [];
        $files = [];
        foreach ($operations as $operation) {
            $unchecked = isset($out[$operation['source']]);
            $importable = empty($operation['missing']) ? 1 : 0;
            if ($unchecked) {
                $files[$operation['filepath']][] = ['rule' => $operation['source'], 'path' => $operation['filepath'],
                    'files' => $importable];
            }
            // Every folder from the one of the file up to the root counts it.
            $folder = $operation['filepath'];
            while (true) {
                $total[$folder] = ($total[$folder] ?? 0) + 1;
                $left[$folder] = ($left[$folder] ?? 0) + ($unchecked ? 1 : 0);
                $available[$folder] = ($available[$folder] ?? 0) + ($unchecked ? $importable : 0);
                if ($folder === '/') {
                    break;
                }
                $parent = substr($folder, 0, strrpos(substr($folder, 0, -1), '/') + 1);
                $children[$parent][$folder] = true;
                $folder = $parent;
            }
        }
        $rules = [];
        $walk = static function (string $folder) use (&$walk, &$rules, $total, $left, $available, $children, $files): void {
            foreach (array_keys($children[$folder] ?? []) as $child) {
                if (!$left[$child]) {
                    continue;
                }
                if ($left[$child] === $total[$child]) {
                    $rules[] = ['rule' => 'folder:' . $child, 'path' => $child, 'files' => $available[$child]];
                } else {
                    $walk($child);
                }
            }
            foreach ($files[$folder] ?? [] as $rule) {
                $rules[] = $rule;
            }
        };
        if (!empty($left['/'])) {
            $walk('/');
        }
        return $rules;
    }

    /**
     * Summarise skipped files once, above the first page of the review root.
     *
     * @param int $missing Resulting files whose stored content is missing.
     * @param int $total Resulting files.
     * @param string $path Reviewed destination folder.
     * @param int $page Zero-based page.
     * @return string Warning, or an empty string.
     */
    private static function summary(int $missing, int $total, string $path, int $page): string {
        if (!$missing || $path !== '/' || $page !== 0) {
            return '';
        }
        return get_string('missingsummary', 'repository_multipicker', (object)['missing' => $missing, 'total' => $total]);
    }
}
