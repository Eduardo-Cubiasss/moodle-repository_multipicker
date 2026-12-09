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
 * Native standalone repository acceptance steps.
 *
 * @package repository_multipicker
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */

require_once(__DIR__ . '/../../../../lib/behat/behat_base.php');

require_once(__DIR__ . '/repository_multipicker_context.php');

/**
 * Focused native chooser acceptance steps.
 */
class behat_repository_multipicker extends behat_repository_multipicker_base {
    /**
     * Native repository changes restore the header and size before reopening the embedded chooser.
     * @Then /^standalone presentation should follow the active native repository$/
     */
    public function native_repository_presentation(): void {
        $driver = $this->getSession()->getDriver();
        $driver->executeScript(
            'window.nativePresentationHost=document.querySelector(".fp-object-container").closest(".file-picker");'
        );
        $expanded = $driver->evaluateScript(
            'window.nativePresentationHost.querySelector(".fp-content").getBoundingClientRect().height'
        );
        for ($cycle = 0; $cycle < 2; $cycle++) {
            $driver->executeScript(
                '[...document.querySelectorAll(".fp-repo-name")].find(node=>node.textContent.trim()==="Server files")'
                    . '.closest("a").click();'
            );
            if (
                !$this->getSession()->wait(
                    10000,
                    'window.nativePresentationHost.querySelector(".fp-repo.active .fp-repo-name")'
                        . '?.textContent.trim()==="Server files"'
                        . '&&getComputedStyle(window.nativePresentationHost.querySelector(".fp-navbar")).display!=="none"'
                        . '&&!window.nativePresentationHost.querySelector(".fp-object-container")'
                        . '&&!document.querySelector(".filebank-native-host,.multipicker-native-host")'
                )
            ) {
                $state = $driver->evaluateScript(
                    'JSON.stringify({host:window.nativePresentationHost.className,'
                        . 'navbar:getComputedStyle(window.nativePresentationHost.querySelector(".fp-navbar")).display,'
                        . 'objects:window.nativePresentationHost.querySelectorAll(".fp-object-container").length})'
                );
                throw new Exception('Switching repository did not restore the native header: ' . $state);
            }
            $height = $driver->evaluateScript(
                'window.nativePresentationHost.querySelector(".fp-content").getBoundingClientRect().height'
            );
            if (abs($height - $expanded) < 1 || ($cycle && abs($height - $normal) > 1)) {
                throw new Exception(
                    'Switching repository did not restore a stable native content height: '
                        . json_encode(['expanded' => $expanded, 'native' => $height, 'previous' => $normal ?? null])
                );
            }
            $normal = $height;
            $driver->executeScript(
                '[...document.querySelectorAll(".fp-repo-name")].find(node=>node.textContent.trim()==='
                    . json_encode('Server files multipicker') . ').closest("a").click();'
            );
            if (
                !$this->getSession()->wait(
                    10000,
                    '!!document.querySelector(".fp-object-container")?.contentDocument?.querySelector("[data-multipicker-card]")'
                        . '&&getComputedStyle(window.nativePresentationHost.querySelector(".fp-navbar")).display==="none"'
                )
            ) {
                throw new Exception('Reopening the repository did not restore the embedded chooser presentation.');
            }
            $height = $driver->evaluateScript(
                'window.nativePresentationHost.querySelector(".fp-content").getBoundingClientRect().height'
            );
            if (abs($height - $expanded) > 1) {
                throw new Exception('Reopening the repository changed its expanded height.');
            }
        }
    }

    /**
     * Create readable sources, an existing destination and the repository instance.
     *
     * @Given /^standalone MultiPicker test materials exist$/
     */
    public function create_materials(): void {
        global $CFG, $DB;
        require_once($CFG->dirroot . '/repository/lib.php');
        $generator = testing_util::get_data_generator();
        $course = $generator->create_course(['shortname' => 'SP', 'fullname' => 'Standalone picker']);
        $source = $generator->create_module('folder', ['course' => $course->id, 'name' => 'Source files']);
        $target = $generator->create_module('folder', ['course' => $course->id, 'name' => 'Destination files']);
        $user = $generator->create_user(['username' => 'spteacher', 'password' => 'spteacher']);
        $generator->enrol_user($user->id, $course->id, 'editingteacher');
        foreach (['first.txt' => '/', 'second.txt' => '/nested/'] as $name => $path) {
            get_file_storage()->create_file_from_string(
                [
                    'contextid' => context_module::instance($source->cmid)->id, 'component' => 'mod_folder',
                    'filearea' => 'content', 'itemid' => 0, 'filepath' => $path, 'filename' => $name,
                    'author' => 'Source teacher', 'license' => 'cc',
                ],
                $name
            );
        }
        get_file_storage()->create_file_from_string(
            [
                'contextid' => context_module::instance($target->cmid)->id, 'component' => 'mod_folder',
                'filearea' => 'content', 'itemid' => 0, 'filepath' => '/', 'filename' => 'existing.txt',
            ],
            'Existing file'
        );
        if (!$DB->record_exists('repository', ['type' => 'multipicker'])) {
            (new repository_type('multipicker'))->create(false);
        }
    }

    /**
     * Open the native Add files control and its repository sidebar entry.
     *
     * @When /^I open standalone MultiPicker$/
     */
    public function open_picker(): void {
        $this->getSession()->getDriver()->executeScript(
            'document.querySelector(".filemanager .fp-btn-add a").click();'
        );
        if (
            !$this->getSession()->wait(
                10000,
                '[...document.querySelectorAll(".fp-repo-name")].some(node=>node.textContent.trim()==="Server files multipicker")'
            )
        ) {
            throw new Exception('The native repository entry is unavailable.');
        }
        $this->getSession()->getDriver()->executeScript(
            '[...document.querySelectorAll(".fp-repo-name")].find(node=>node.textContent.trim()==="Server files multipicker")'
                . '.closest("a").click();'
        );
        if (
            !$this->getSession()->wait(
                10000,
                '!!document.querySelector(".fp-object-container")?.contentDocument?.querySelector("[data-multipicker-card]")'
            )
        ) {
            $this->getSession()->getDriver()->executeScript(
                'window.standaloneFailure="";const frame=document.querySelector(".fp-object-container"),'
                    . 'doc=frame.contentDocument,root=doc.querySelector("[data-multipicker-root]");'
                    . 'doc.defaultView.require(["core/ajax"],Ajax=>Ajax.call([{methodname:"repository_multipicker_get_listing",'
                    . 'args:{scope:root.dataset.scope}}])[0].then(response=>{window.standaloneFailure=JSON.stringify(response);'
                    . 'return response;}).catch(error=>{window.standaloneFailure=error.message||String(error);}));'
            );
            $this->getSession()->wait(3000, 'window.standaloneFailure!==""');
            $detail = $this->getSession()->getDriver()->evaluateScript(
                'window.standaloneFailure'
            );
            throw new Exception('The standalone chooser did not load: ' . $detail);
        }
    }

    /**
     * Display a real authorized File API directory, then select its actual cards.
     *
     * @When /^I select the standalone source directory contents$/
     */
    public function select_source(): void {
        $this->getSession()->getDriver()->executeScript(
            'const doc=document.querySelector(".fp-object-container").contentDocument;'
                . '[...doc.querySelectorAll("[data-multipicker-card]")].find(node=>'
                . 'node.querySelector(".multipicker-name").textContent.trim().startsWith("Source files"))'
                . '.querySelector("[data-multipicker-open]").click();'
        );
        if (
            !$this->getSession()->wait(
                10000,
                '[...document.querySelector(".fp-object-container").contentDocument.querySelectorAll(".multipicker-name")]'
                . '.some(node=>node.textContent.trim()==="first.txt")'
            )
        ) {
            throw new Exception('The native Server files source directory did not load.');
        }
        foreach ([1, 0, 1] as $index => $expected) {
            $selector = $index === 2 ? '.multipicker-name' : '[data-multipicker-check]';
            $this->getSession()->getDriver()->executeScript(
                'const doc=document.querySelector(".fp-object-container").contentDocument;'
                    . '[...doc.querySelectorAll("[data-multipicker-card]")].find(node=>'
                    . 'node.querySelector(".multipicker-name").textContent.trim()==="first.txt")'
                    . '.querySelector(' . json_encode($selector) . ').click();'
            );
            $this->wait_selection_count($expected);
        }
        $this->getSession()->getDriver()->executeScript(
            'document.querySelector(".fp-object-container").contentDocument'
                . '.querySelector("[data-multipicker-clear]").click();'
        );
        $this->wait_selection_count(0);
        $this->getSession()->getDriver()->executeScript(
            'document.querySelector(".fp-object-container").contentDocument'
                . '.querySelector("[data-multipicker-selectall]").click();'
        );
        if (
            !$this->getSession()->wait(
                10000,
                'document.querySelector(".fp-object-container").contentDocument'
                . '.querySelector("[data-multipicker-count]").textContent==="2"'
            )
        ) {
            throw new Exception('The recursive native selection did not complete.');
        }
    }

    /**
     * Activate a real chooser action and wait for the resulting native state.
     *
     * @When /^I (review|import) standalone MultiPicker files$/
     * @param string $action Chooser action.
     */
    public function picker_action(string $action): void {
        $this->getSession()->getDriver()->executeScript(
            'document.querySelector(".fp-object-container").contentDocument.querySelector('
                . json_encode('[data-multipicker-' . $action . ']') . ').click();'
        );
        $condition = $action === 'review'
            ? '!!document.querySelector(".fp-object-container")?.contentDocument?.querySelector("[data-multipicker-import]")'
                . '&&!document.querySelector(".fp-object-container").contentDocument'
                . '.querySelector("[data-multipicker-import]").hidden'
            : '!document.querySelector(".moodle-dialogue.filepicker .moodle-dialogue-content")'
                . '||document.querySelector(".filemanager").textContent.includes("first.txt")';
        if (!$this->getSession()->wait(15000, $condition)) {
            $visible = $this->getSession()->getDriver()->evaluateScript(
                'JSON.stringify({chooser:document.querySelector(".fp-object-container")?.contentDocument?.body.innerText,'
                . 'native:document.querySelector(".file-picker")?.innerText})'
            );
            throw new Exception('The native chooser action did not complete: ' . $action . ' / ' . $visible);
        }
        if ($action === 'review') {
            $visible = $this->getSession()->getDriver()->evaluateScript(
                'document.querySelector(".fp-object-container").contentDocument'
                    . '.querySelector("[data-multipicker-selection-actions]").getClientRects().length'
            );
            if ($visible) {
                throw new Exception('Browsing layout controls must be hidden during review.');
            }
        }
    }

    /**
     * Layout controls share real selected nodes, including lazily opened children.
     * @Then /^standalone selection remains consistent across all views$/
     */
    public function selection_views(): void {
        foreach (['list', 'tree', 'cards'] as $view) {
            $this->getSession()->getDriver()->executeScript(
                'const doc=document.querySelector(".fp-object-container").contentDocument;'
                    . 'doc.querySelector(' . json_encode('[data-multipicker-layout="' . $view . '"]') . ').click();'
            );
            if ($view === 'tree') {
                $this->getSession()->getDriver()->executeScript(
                    'const doc=document.querySelector(".fp-object-container").contentDocument;'
                        . '[...doc.querySelectorAll("[data-multipicker-card]")].find(node=>'
                        . 'node.querySelector(".multipicker-name").textContent.trim()==="nested")'
                        . '.querySelector("[data-multipicker-open]").click();'
                );
                if (
                    !$this->getSession()->wait(
                        10000,
                        '[...document.querySelector(".fp-object-container").contentDocument.querySelectorAll(".multipicker-name")]'
                        . '.some(node=>node.textContent.trim()==="second.txt")'
                    )
                ) {
                    throw new Exception('Lazy tree did not reach the actual file.');
                }
                $changes = ['clear' => 0, 'second.txt' => 1, 'nested' => 0, 'second.txt-again' => 1, 'first.txt' => 2];
                foreach ($changes as $name => $expected) {
                    $this->getSession()->getDriver()->executeScript(
                        'const doc=document.querySelector(".fp-object-container").contentDocument;'
                        . ($name === 'clear' ? 'doc.querySelector("[data-multipicker-clear]").click();'
                            : '[...doc.querySelectorAll("[data-multipicker-card]")].find(node=>'
                                . 'node.querySelector(".multipicker-name").textContent.trim()==='
                                . json_encode(str_replace('-again', '', $name))
                                . ').querySelector("[data-multipicker-check]").click();')
                    );
                    $this->wait_selection_count($expected);
                }
            }
            $valid = $this->getSession()->getDriver()->evaluateScript(
                '(()=>{const doc=document.querySelector(".fp-object-container").contentDocument;'
                    . 'return doc.querySelector("[data-multipicker-count]").textContent==="2"'
                    . '&&[...doc.querySelectorAll("[data-multipicker-check]")].every(check=>check.checked)'
                    . '&&doc.querySelectorAll("[data-multipicker-layout].active").length===1'
                    . '&&[...doc.querySelectorAll("[data-multipicker-open]")].every(button=>'
                    . '(doc.querySelector("[data-multipicker-root]").dataset.layout==="tree"||button.getBoundingClientRect().right>'
                    . 'button.closest("[data-multipicker-card]").getBoundingClientRect().right-20))'
                    . '&&[...doc.querySelectorAll("[data-multipicker-folder-count]")].every(badge=>'
                    . '!badge.hidden&&badge.querySelector("[data-multipicker-folder-total]").textContent==="1")'
                    . '&&!doc.querySelector("[data-multipicker-back]")'
                    . '&&doc.querySelectorAll("[data-multipicker-location] .breadcrumb-item").length>0'
                    . '&&doc.querySelector("[data-multipicker-layout].active").dataset.multipickerLayout==='
                    . json_encode($view) . ';})()'
            );
            if (!$valid) {
                throw new Exception('Selection differs in ' . $view . ' layout.');
            }
        }
    }
}
