const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('AudioAtrium link keeps the calculator open and survives language switching', () => {
    const root = path.join(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const anchor = html.match(/<a id="audioatrium_home"[^>]+>/)?.[0];
    assert.ok(anchor);
    assert.match(anchor, /href="https:\/\/www.audioatrium.com\/"/);
    assert.match(anchor, /target="_blank"/);
    assert.match(anchor, /rel="noopener noreferrer"/);
    const fields = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], {
        addEventListener(type, fn) { this[type] = fn; },
        setAttribute(name, value) { this[name] = value; }
    }]));
    let ready;
    const document = {
        documentElement: { lang: 'fr' },
        addEventListener(type, fn) { if (type === 'DOMContentLoaded') ready = fn; },
        dispatchEvent() {},
        querySelector() { return {}; },
        getElementById: id => fields[id],
        createTreeWalker: () => ({ nextNode: () => false })
    };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'i18n.js'), 'utf8'), {
        document, NodeFilter: { SHOW_TEXT: 4 }, refreshLanguage() {}, Event
    });
    ready();
    fields.language_toggle.click();
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(fields.audioatrium_home['aria-label'], 'AudioAtrium website (opens in a new tab)');
    fields.language_toggle.click();
    assert.equal(document.documentElement.lang, 'fr');
    assert.equal(fields.audioatrium_home['aria-label'], 'AudioAtrium, site web (nouvel onglet)');
});
