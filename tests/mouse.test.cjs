const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createMouse({ blockedStorage = false } = {}) {
    let nextTimer = 0;
    const timers = new Map(), storage = new Map();
    const element = () => ({
        hidden: true, dataset: {}, listeners: {}, style: { setProperty() {} },
        setAttribute(name, value) { this[name] = value; },
        removeAttribute(name) { delete this[name]; },
        addEventListener(name, fn) { this.listeners[name] = fn; },
        getBoundingClientRect() { return { left: 100, right: 250, top: 50, bottom: 150, width: 150, height: 100 }; },
        contains() { return true; }
    });
    const ids = Object.fromEntries(['audio-mouse', 'mouse-actor', 'mouse-track', 'mouse-button', 'mouse-joke', 'mouse-storage-status']
        .map(id => [id, { ...element(), id }]));
    ids['audio-mouse'].dataset.phase = 'waiting';
    const target = element();
    const document = {
        body: { insertAdjacentHTML() {} }, documentElement: { lang: 'fr' },
        listeners: {}, hidden: false, modal: false, activeElement: null,
        getElementById: id => ids[id],
        querySelector() { return this.modal; },
        querySelectorAll: selector => selector.includes('.configurator fieldset') ? [target] : [],
        elementFromPoint: () => target,
        addEventListener(name, fn) { this.listeners[name] = fn; }
    };
    const math = Object.create(Math);
    math.random = () => .5;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'mouse.js'), 'utf8'), {
        document, window: { addEventListener() {} }, innerWidth: 800, innerHeight: 600, Math: math,
        matchMedia: () => ({ matches: false }), HTMLElement: class {},
        MutationObserver: class { observe() {} },
        localStorage: {
            getItem(key) { if (blockedStorage) throw new Error('Storage blocked'); return storage.get(key) ?? null; },
            setItem(key, value) { if (blockedStorage) throw new Error('Storage blocked'); storage.set(key, value); }
        },
        setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
        clearTimeout: id => timers.delete(id)
    });
    return {
        document, ids, storage, timers,
        tick() {
            const [id, timer] = timers.entries().next().value;
            timers.delete(id);
            timer.callback();
            return timer.delay;
        },
        click() { ids['mouse-button'].listeners.click(); }
    };
}

test('mouse peeks, tells 120 bilingual jokes without repeats, and flees', () => {
    const app = createMouse(), french = new Set(), english = new Set();
    const host = app.ids['audio-mouse'], bubble = app.ids['mouse-joke'];
    for (let i = 0; i < 120; i++) {
        const delay = app.tick();
        assert.ok(delay >= 45000 && delay <= 90000);
        assert.equal(host.hidden, false);
        assert.equal(host.dataset.phase, 'peeking');
        app.click();
        assert.equal(host.dataset.phase, 'speaking');
        assert.equal(bubble.hidden, false);
        french.add(bubble.textContent);
        app.document.documentElement.lang = 'en';
        app.document.listeners.languagechange();
        english.add(bubble.textContent);
        assert.equal(app.ids['mouse-button']['aria-label'], 'Catch the little green mouse!');
        assert.ok(app.tick() >= 4000);
        assert.equal(host.dataset.phase, 'fleeing');
        assert.equal(app.tick(), 650);
        assert.equal(host.hidden, true);
        app.document.documentElement.lang = 'fr';
    }
    assert.equal(french.size, 120);
    assert.equal(english.size, 120);
    assert.equal(JSON.parse(app.storage.get('jmlc.mouse.v1')).order.length, 0);
});

test('mouse pauses in hidden pages and open dialogs, and isolates Escape', () => {
    const app = createMouse();
    app.document.hidden = true;
    app.document.listeners.visibilitychange();
    assert.equal(app.timers.size, 0);
    assert.equal(app.ids['audio-mouse'].hidden, true);
    app.document.hidden = false;
    app.document.modal = true;
    app.document.listeners.visibilitychange();
    assert.equal(app.timers.size, 0);
    app.document.modal = false;
    app.document.listeners.visibilitychange();
    app.tick();
    let stopped = false, prevented = false;
    app.ids['mouse-button'].listeners.keydown({
        key: 'Escape', stopPropagation() { stopped = true; }, preventDefault() { prevented = true; }
    });
    assert.equal(stopped && prevented, true);
    assert.equal(app.ids['audio-mouse'].dataset.phase, 'fleeing');
});

test('unavailable history is displayed without disabling the mouse', () => {
    const app = createMouse({ blockedStorage: true });
    assert.equal(app.ids['mouse-storage-status'].hidden, false);
    assert.match(app.ids['mouse-storage-status'].textContent, /Storage blocked/);
    app.tick();
    app.click();
    assert.equal(app.ids['audio-mouse'].dataset.phase, 'speaking');
});
