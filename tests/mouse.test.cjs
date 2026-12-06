const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createMouse() {
    let nextTimer = 0;
    const timers = new Map();
    const element = () => {
        const listeners = {};
        const classes = new Set();
        return {
            children: [], classes, hidden: false, textContent: '',
            classList: { add: name => classes.add(name), remove: name => classes.delete(name) },
            setAttribute(name, value) { this[name] = value; },
            addEventListener(type, fn) { listeners[type] = fn; },
            dispatch(type, event = {}) { listeners[type](event); },
            appendChild(child) { this.children.push(child); },
            getBoundingClientRect() { return this.rect; },
            rect: { width: 30, height: 22, top: 10, bottom: 32, left: 10, right: 40 }
        };
    };
    const targets = Array.from({ length: 3 }, element);
    const language = element();
    const document = {
        hidden: false, activeElement: null,
        addEventListener(type, fn) { if (type === 'DOMContentLoaded') this.ready = fn; },
        getElementById: id => id === 'mouse_template'
            ? { content: { firstElementChild: { cloneNode: element } } } : language,
        querySelectorAll: () => targets,
        createElement: element
    };
    let english = false;
    const math = Object.create(Math);
    math.random = () => 0;
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'mouse.js'), 'utf8'), {
        document, window: { innerWidth: 100, innerHeight: 100 }, Math: math,
        tr: (fr, en) => english ? en : fr,
        setTimeout: (callback, delay) => { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
        clearTimeout: id => timers.delete(id)
    });
    document.ready();
    return {
        document, targets, timers,
        tick() { const [id, timer] = timers.entries().next().value; timers.delete(id); timer.callback(); },
        useEnglish() { english = true; language.dispatch('click'); }
    };
}

test('mouse appears briefly in visible sections without repeating the previous position', () => {
    const app = createMouse();
    const spots = app.targets.map(target => target.children[0]);
    spots[0].rect.top = -30;
    spots[0].rect.bottom = -8;
    assert.equal([...app.timers.values()][0].delay, 15000);
    app.tick();
    assert.equal(spots[0].classes.size, 0);
    assert.equal(spots[1].classes.has('visible'), true);
    app.tick();
    assert.equal(spots[1].classes.size, 0);
    app.tick();
    assert.equal(spots[2].classes.has('visible'), true);
});

test('click reveals a translated message, prevents parent activation and respects focus', () => {
    const app = createMouse();
    app.tick();
    const spot = app.targets[0].children[0];
    const [mouse, bubble] = spot.children;
    let prevented = false, stopped = false;
    app.document.activeElement = mouse;
    mouse.dispatch('click', {
        preventDefault() { prevented = true; },
        stopPropagation() { stopped = true; }
    });
    assert.equal(prevented && stopped, true);
    assert.equal(bubble.textContent, "Tu m'as trouvé !");
    assert.equal(bubble.hidden, false);
    app.useEnglish();
    assert.equal(bubble.textContent, 'You found me!');
    assert.equal(mouse['aria-label'], 'Little green mouse');
    app.tick();
    assert.equal(spot.classes.has('visible'), true);
    app.document.activeElement = null;
    mouse.dispatch('blur');
    assert.equal(spot.classes.has('visible'), false);
    assert.equal(bubble.hidden, true);
    assert.equal(bubble.textContent, '');
    assert.equal(app.timers.size, 1);
});

test('mouse does not appear while the page is hidden or no spot is visible', () => {
    const app = createMouse();
    app.document.hidden = true;
    app.tick();
    const spots = app.targets.map(target => target.children[0]);
    assert.ok(spots.every(spot => spot.classes.size === 0));
    app.document.hidden = false;
    for (const spot of spots) spot.rect.width = 0;
    app.tick();
    assert.ok(spots.every(spot => spot.classes.size === 0));
    assert.equal([...app.timers.values()][0].delay, 15000);
});
