// This file is part of Moodle - https://moodle.org/
// Moodle is free software under the GNU GPL v3 or later.

/**
 * Web service calls of the chooser and the markup rendered from their responses.
 * @module repository_multipicker/local/repository
 * @copyright 2026 Didactika.org
 * @author Hector Arrechea <hectorlazaroarrechea@gmail.com>
 * @license https://www.gnu.org/copyleft/gpl.html GNU GPL v3 or later
 */
import Ajax from 'core/ajax';
import Templates from 'core/templates';

/**
 * Call one plugin web service.
 * @param {string} methodname Web service name.
 * @param {Object} args Arguments.
 * @returns {Promise<Object>} Response.
 */
const call = async(methodname, args) => {
    try {
        return await Ajax.call([{methodname, args}])[0];
    } catch (exception) {
        // Keep the code of the exception: an unavailable scope is drawn as a state, not as an error.
        const error = new Error(exception?.message || String(exception));
        error.errorcode = exception?.errorcode || '';
        throw error;
    }
};

/**
 * Render a review level, or nothing when the service returned none.
 * @param {Object|undefined} level Review level.
 * @returns {Promise<string>} Markup.
 */
const renderReview = async level => level ? Templates.render('repository_multipicker/browser/review', level) : '';

/**
 * Render the nodes of a folder or of a search.
 * @param {Object[]} cards Nodes.
 * @param {string} query Search terms.
 * @param {boolean} nested Whether the nodes are the content of a folder opened in the tree.
 * @returns {Promise<string>} Markup.
 */
export const renderNodes = (cards, query, nested) => Templates.render('repository_multipicker/browser/results',
    {cards, query, nested});

/**
 * Send a chooser request and return markup ready for the shell.
 * @param {string} scope Session scope.
 * @param {Object} fields Action and its arguments.
 * @returns {Promise<Object>} Response, with rendered html where the action displays one.
 */
export const request = async(scope, fields) => {
    const {action, ...args} = fields;
    if (action === 'list') {
        const response = await call('repository_multipicker_get_listing', {scope, path: args.path || '',
            page: args.page || 0, query: args.query || '', draftid: args.draftid || 0});
        const html = await renderNodes(response.cards, args.query || '', !!args.nested);
        return {...response, html, sources: response.selection ?? null};
    }
    if (action === 'counts') {
        const response = await call('repository_multipicker_count_files', {scope, sources: args.sources});
        return {totals: response.counts};
    }
    if (action === 'selectall') {
        return call('repository_multipicker_select_all', {scope, path: args.path || '', query: args.query || '',
            draftid: args.draftid || 0});
    }
    if (action === 'reviewchildren') {
        const level = await call('repository_multipicker_get_review_level', {scope, path: args.path || '/',
            page: args.page || 0});
        return {html: await renderReview(level)};
    }
    const selection = {sources: args.sources, excluded: args.excluded, maxfiles: args.maxfiles, basepath: args.basepath,
        preservefolders: !!args.preservefolders, copymode: args.copymode, switched: args.switched || []};
    const response = await call('repository_multipicker_prepare_selection', {scope, mode: action, selection,
        removed: args.removed || [], kept: args.kept || [], draftid: args.draftid || 0, aliased: args.aliased || [],
        copied: args.copied || [], retained: args.retained || [], relayout: !!args.relayout});
    const counts = {};
    response.counts.forEach(({source, count}) => {
        counts[source] = count;
    });
    return {...response, counts, html: await renderReview(response.review)};
};
