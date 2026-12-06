const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createGuide() {
    let active = null;
    function element() {
        const listeners = {};
        const classes = new Set();
        return {
            hidden: false, disabled: false, attrs: {}, classes,
            rect: { left: 20, right: 120, top: 50, bottom: 90, width: 100, height: 40 },
            classList: { add: value => classes.add(value), remove: value => classes.delete(value) },
            setAttribute(name, value) { this.attrs[name] = value; },
            addEventListener(type, fn) { listeners[type] = fn; },
            dispatch(type, event = {}) { listeners[type]?.(event); },
            scrollIntoView() {},
            focus() { active = this; },
            getBoundingClientRect() { return this.rect; }
        };
    }
    const ids = Object.fromEntries(['guide_open', 'guide_panel', 'guide_arrow', 'guide_line',
        'guide_previous', 'guide_next', 'guide_close', 'guide_next_label', 'guide_finish_label',
        'wall_thickness'].map(id => [id, element()]));
    const steps = Array.from({ length: 4 }, element);
    const heading = element(), tabs = element();
    ids.guide_panel.hidden = true;
    ids.guide_panel.rect = { left: 500, right: 900, top: 500, bottom: 700, width: 400, height: 200 };
    ids.guide_panel.querySelectorAll = () => steps;
    const documentEvents = {}, windowEvents = {};
    const document = {
        getElementById: id => ids[id],
        querySelector: selector => selector === '.configurator h2' ? heading : tabs,
        addEventListener(type, fn) { documentEvents[type] = fn; }
    };
    const window = {
        innerWidth: 1000, innerHeight: 800,
        addEventListener(type, fn) { windowEvents[type] = fn; }
    };
    vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'help.js'), 'utf8'),
        { document, window, requestAnimationFrame: fn => fn() });
    documentEvents.DOMContentLoaded();
    return { ids, steps, heading, tabs, documentEvents, windowEvents, active: () => active };
}

test('guide navigates and finishes without changing the configured controls', () => {
    const g = createGuide();
    g.ids.guide_open.dispatch('click');
    assert.equal(g.ids.guide_panel.hidden, false);
    assert.equal(g.ids.guide_open.attrs['aria-expanded'], 'true');
    assert.equal(g.heading.classes.has('guide-target'), true);
    g.ids.guide_next.dispatch('click');
    assert.equal(g.ids.wall_thickness.classes.has('guide-target'), true);
    g.ids.guide_previous.dispatch('click');
    assert.equal(g.heading.classes.has('guide-target'), true);
    for (let i = 0; i < 3; i++) g.ids.guide_next.dispatch('click');
    assert.equal(g.steps[3].hidden, false);
    assert.equal(g.ids.guide_arrow.hidden, true);
    g.ids.guide_next.dispatch('click');
    assert.equal(g.ids.guide_panel.hidden, true);
    assert.equal(g.active(), g.ids.guide_open);
    assert.equal(g.ids.guide_open.attrs['aria-expanded'], 'false');
});

test('guide hides offscreen arrows and Escape removes the highlight', () => {
    const g = createGuide();
    g.ids.guide_open.dispatch('click');
    g.heading.rect.top = -100;
    g.heading.rect.bottom = -60;
    g.windowEvents.scroll();
    assert.equal(g.ids.guide_arrow.hidden, true);
    let prevented = false;
    g.documentEvents.keydown({ key: 'Escape', preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(g.ids.guide_panel.hidden, true);
    assert.equal(g.heading.classes.has('guide-target'), false);
    assert.equal(g.active(), g.ids.guide_open);
});
