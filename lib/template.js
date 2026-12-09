// Minimal template engine.  {{var}} = escaped, {{{var}}} = raw HTML,
// {{> partials/name}} = include another view, {{#if var}}...{{/if}} = conditional.
const fs = require('fs'), path = require('path');
const VIEWS = path.join(__dirname, '..', 'views');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[c]));
const load = name => fs.readFileSync(path.join(VIEWS, name + '.html'), 'utf8');
function include(tpl) {
    return tpl.replace(/\{\{>\s*([\w/-]+)\s*\}\}/g, (_, p) => include(load(p)));
}
function compile(tpl, data) {
    tpl = include(tpl).replace(/\{\{#if (\w+)\}\}([\s\S]*?)\{\{\/if\}\}/g, (_, k, body) => (data[k] ? body : ''));
    // Replace placeholders in one pass so inserted text is never treated as a template.
    return tpl.replace(/\{\{\{\s*(\w+)\s*\}\}\}|\{\{\s*(\w+)\s*\}\}/g, (_, raw, safe) => raw ? (data[raw] ?? '') : esc(data[safe]));
}
function render(view, data = {}) {
    const content = compile(load(view), data);
    return compile(load('layout'), { ...data, content });
}
module.exports = { render, esc };
