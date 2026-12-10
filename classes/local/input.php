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
 * Strict formats for client-supplied node identifiers and review rules.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
namespace repository_multipicker\local;

/**
 * Validate opaque identifiers before they reach the File API, which authorizes them again.
 */
final class input {
    /** @var int Longest encoded node: base64 of a JSON node with maximal path and filename. */
    public const MAXNODE = 8192;

    /**
     * A directory to browse: an encoded node, or empty for the default root.
     *
     * @param string $value Encoded directory.
     * @return string The unchanged identifier.
     */
    public static function path(string $value): string {
        return $value === '' ? $value : self::node($value);
    }

    /**
     * A native Server files node: base64 of its JSON file-browser parameters, as core encodes it.
     *
     * @param string $value Encoded node.
     * @return string The unchanged identifier.
     */
    public static function node(string $value): string {
        if (strlen($value) > self::MAXNODE || !preg_match('~^[A-Za-z0-9+/]+={0,2}$~', $value)) {
            throw new \invalid_parameter_exception('Invalid source identifier');
        }
        return $value;
    }

    /**
     * Validate a list of encoded nodes.
     *
     * @param array $values Encoded nodes.
     * @return array The unchanged identifiers.
     */
    public static function nodes(array $values): array {
        return array_map(static fn($value) => self::node((string)$value), array_values($values));
    }

    /**
     * A review removal rule: a reviewed file's node, or "folder:" and a destination directory.
     *
     * @param array $values Review rules.
     * @return array The unchanged rules.
     */
    public static function rules(array $values): array {
        $rules = [];
        foreach ($values as $value) {
            $value = (string)$value;
            if (strpos($value, 'folder:') !== 0) {
                $rules[] = self::node($value);
                continue;
            }
            $path = substr($value, 7);
            if ($path === '' || $path[0] !== '/' || substr($path, -1) !== '/' || clean_param($path, PARAM_PATH) !== $path) {
                throw new \invalid_parameter_exception('Invalid review folder');
            }
            $rules[] = $value;
        }
        return $rules;
    }
}
