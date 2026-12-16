/**
 * This file is part of Moodle - https://moodle.org/
 * Moodle is free software under the GNU GPL v3 or later.
 *
 * Chooser web services, with the templates of the shell rendered in the browser.
 * @module repository_multipicker/services/api
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import type {Card, Crumb, Link, NativeFile, Response, ReviewLevel, ReviewRule, ServiceError} from '../types';
import {fetchOne} from '@moodle/lms/core/ajax';
import {requireAsync} from '@moodle/lms/core/amd';

/** The templates module of Moodle, which only exists as an AMD module. */
interface Templates {render(name: string, context: object): Promise<string>}

/** Arguments of a chooser request: the action, and what it needs. */
export type Fields = Record<string, string | number | boolean | string[] | undefined>;

/**
 * Call one plugin web service.
 * @param methodname Web service name.
 * @param args Arguments.
 * @returns Response.
 */
const call = async <T>(methodname: string, args: Record<string, unknown>): Promise<T> => {
    try {
        return await fetchOne<T>({methodname, args});
    } catch (exception) {
        // Keep the code of the exception: an unavailable scope is drawn as a state, not as an error.
        const failure = exception as {message?: string; errorcode?: string} | undefined;
        const error: ServiceError = new Error(failure?.message || String(exception));
        error.errorcode = failure?.errorcode || '';
        throw error;
    }
};

/**
 * Render one template of the plugin.
 * @param name Template name inside the plugin.
 * @param context Template context.
 * @returns Markup.
 */
const render = async(name: string, context: object): Promise<string> =>
    (await requireAsync<Templates>('core/templates')).render('repository_multipicker/browser/' + name, context);

/**
 * Render a review level, or nothing when the service returned none.
 * @param level Review level.
 * @returns Markup.
 */
const renderReview = async(level: ReviewLevel | undefined): Promise<string> => level ? render('review', level) : '';

/**
 * Render the nodes of a folder or of a search.
 * @param cards Nodes.
 * @param query Search terms.
 * @param nested Whether the nodes are the content of a folder opened in the tree.
 * @returns Markup.
 */
export const renderNodes = (cards: Card[], query: string, nested: boolean): Promise<string> =>
    render('results', {cards, query, nested});

/**
 * Send a chooser request and return markup ready for the shell.
 * @param scope Session scope.
 * @param fields Action and its arguments.
 * @returns Response, with rendered html where the action displays one.
 */
export const request = async(scope: string, fields: Fields): Promise<Response> => {
    const {action, ...args} = fields;
    if (action === 'list') {
        const response = await call<{cards: Card[]; total: number; previous: boolean; next: boolean; parent: string;
            location: string; crumbs: Crumb[]; selection?: string[]; ancestry?: Link[]}>('repository_multipicker_get_listing',
            {scope, path: args.path || '', page: args.page || 0, query: args.query || '', draftid: args.draftid || 0});
        const html = await renderNodes(response.cards, String(args.query || ''), !!args.nested);
        return {...response, html, sources: response.selection ?? null};
    }
    if (action === 'counts') {
        const response = await call<{counts: Array<{source: string; count: number}>}>('repository_multipicker_count_files',
            {scope, sources: args.sources});
        return {totals: response.counts};
    }
    if (action === 'selectall') {
        return call<{sources: string[]}>('repository_multipicker_select_all', {scope, path: args.path || '',
            query: args.query || '', draftid: args.draftid || 0});
    }
    if (action === 'reviewchildren') {
        const level = await call<ReviewLevel>('repository_multipicker_get_review_level', {scope, path: args.path || '/',
            page: args.page || 0});
        return {html: await renderReview(level)};
    }
    const selection = {sources: args.sources, excluded: args.excluded, maxfiles: args.maxfiles, basepath: args.basepath,
        preservefolders: !!args.preservefolders, copymode: args.copymode, switched: args.switched || []};
    // The review rules that leave rows out or give them a method; none when the review is only asked for.
    const rules = Object.fromEntries(['removed', 'kept', 'aliased', 'copied', 'retained'].map(key => [key, args[key] ?? []]));
    const response = await call<{count: number; importable: number; counts: Array<{source: string; count: number}>;
        excluded?: string[]; copymode: string; switched: string[]; review?: ReviewLevel; unchecked?: ReviewRule[];
        file?: NativeFile}>('repository_multipicker_prepare_selection', {scope, mode: action, selection, ...rules,
        draftid: args.draftid || 0, relayout: !!args.relayout});
    const counts: Record<string, number> = {};
    response.counts.forEach(({source, count}) => {
        counts[source] = count;
    });
    return {...response, counts, html: await renderReview(response.review)};
};
