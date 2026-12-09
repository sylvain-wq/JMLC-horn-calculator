const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('PayPal.Me support stays amount-free and translates with the header', () => {
    const root = path.join(__dirname, '..');
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    const anchor = html.match(/<a id="donate_tea"[^>]+>/)[0];
    const href = anchor.match(/href="([^"]+)"/)[1];
    assert.equal(href, 'https://paypal.me/sylvainpaquetteQC');
    assert.match(anchor, /target="_blank"/);
    assert.match(anchor, /rel="noopener noreferrer"/);
    assert.match(anchor, /aria-describedby="donation_info"/);

    const nodes = [...html.slice(0, html.indexOf('<div class="content">')).matchAll(/>([^<>]+)</g)]
        .map(match => ({ nodeValue: match[1] }));
    const invitation = nodes.find(node => node.nodeValue.trim() === "Vous aimez et utilisez l'application ?");
    const label = nodes.find(node => node.nodeValue.trim() === 'Offrez-moi un thé · PayPal');
    const currency = nodes.find(node => node.nodeValue.trim() === 'Montant libre · devise conseillée : CAD');
    const fields = Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], {
        addEventListener(type, listener) { this[type] = listener; },
        setAttribute(name, value) { this[name] = value; }
    }]));
    fields.donate_tea.href = href;
    let ready;
    const document = {
        documentElement: { lang: 'fr' },
        addEventListener(type, listener) { if (type === 'DOMContentLoaded') ready = listener; },
        querySelector() { return {}; },
        getElementById(id) { return fields[id]; },
        createTreeWalker() {
            let index = -1;
            return {
                nextNode() { index++; return index < nodes.length; },
                get currentNode() { return nodes[index]; }
            };
        }
    };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'js', 'i18n.js'), 'utf8'), {
        document, NodeFilter: { SHOW_TEXT: 4 }, refreshLanguage() {}
    });
    ready();
    fields.language_toggle.click();
    assert.equal(document.documentElement.lang, 'en');
    assert.equal(invitation.nodeValue.trim(), 'Enjoy using this app?');
    assert.equal(label.nodeValue.trim(), 'Buy me a tea · PayPal');
    assert.equal(currency.nodeValue.trim(), 'Any amount · suggested currency: CAD');
    assert.equal(fields.donate_tea.title, 'Make a one-time donation with PayPal (opens a new tab)');
    assert.equal(fields.donate_tea.href, href);

    fields.language_toggle.click();
    assert.equal(document.documentElement.lang, 'fr');
    assert.equal(invitation.nodeValue.trim(), "Vous aimez et utilisez l'application ?");
    assert.equal(label.nodeValue.trim(), 'Offrez-moi un thé · PayPal');
    assert.equal(currency.nodeValue.trim(), 'Montant libre · devise conseillée : CAD');
    assert.equal(fields.donate_tea.title, 'Faire un don unique avec PayPal (nouvel onglet)');
    assert.equal(fields.donate_tea.href, href);
});
