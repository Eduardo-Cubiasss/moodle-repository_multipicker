/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Typed native picker and chooser web service contracts.
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
export interface NativeFile {title: string; source: string; sourcekey: string; repository_id: number; thumbnail: string}
/** The dialogue in which the file picker confirms the file it imports. */
export interface NativeDialogue {show(): unknown}
export type NativeWindow = Window & {
    require(modules: string[], loaded: (adapter: {mount(object: Element): void}) => void): void;
    M: {core_filepicker: {
        active_filepicker: {
            options: {env: string; itemid?: number; maxfiles?: number; savepath?: string; return_types?: number};
            selectui?: NativeDialogue;
            selectnode?: {getDOMNode(): HTMLElement};
        };
        select_file(file: NativeFile): void;
    }};
};

/** One folder of the way up from the open one. */
export interface Crumb {name: string; path: string}

/** One source of a listing, as get_listing returns it. */
export interface Card {
    source: string; name: string; type: string; folder: boolean; countable: boolean; imported: boolean; size: string;
    author: string; license: string;
}

/** One reviewed destination level, as get_review_level and prepare_selection return it. */
export interface ReviewLevel {
    nodes: Array<{name: string; folder: boolean; source: string; path: string; count: number; missing: number; aliases: boolean;
        references: number}>;
    count: number; references: number; next: boolean; nextpage: number; path: string; summary: string;
}

/** What a request gives back to the chooser, with the markup it displays already rendered. */
export interface Response {
    html?: string; parent?: string; previous?: boolean; next?: boolean; total?: number; location?: string; crumbs?: Crumb[];
    cards?: Card[]; file?: NativeFile; count?: number; importable?: number; counts?: Record<string, number>;
    sources?: string[] | null; excluded?: string[]; totals?: Array<{source: string; count: number}>;
    copymode?: string; switched?: string[]; review?: ReviewLevel; unchecked?: ReviewRule[]; ancestry?: Link[];
}

/** Where a file a search finds is: the folder that holds a file or folder, as get_listing names them. */
export interface Link {
    source: string; parent: string;
}

/** An unchecked row of a review made again: its rule, the destination folder of its row and the files it leaves out. */
export interface ReviewRule {
    rule: string; path: string; files: number;
}

/** An error of a web service, which keeps its code: an unavailable scope is drawn as a state, not as an error. */
export type ServiceError = Error & {errorcode?: string};
