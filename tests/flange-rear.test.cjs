const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createView() {
    const calls = [];
    const drawing = {};
    for (const name of ['clearRect', 'beginPath', 'arc', 'rect', 'moveTo', 'lineTo', 'closePath', 'fill', 'stroke', 'save', 'restore']) {
        drawing[name] = (...args) => calls.push([name, ...args]);
    }
    const panel = { hidden: true };
    const canvas = { width: 280, height: 280, getContext: () => drawing };
    const context = vm.createContext({
        document: {
            addEventListener() {},
            getElementById: id => ({ flange_rear_view: panel, flangeRearCanvas: canvas })[id]
        }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8'), context);
    return {
        panel, calls, context, drawing,
        draw(flange) {
            context.flange = flange;
            vm.runInContext('hornData = flange ? { flange } : null; drawFlangeRear()', context);
        }
    };
}

test('rear view draws round flange and rotated holes in their actual positions', () => {
    const view = createView();
    const flange = {
        shape: 'round', width: 100, height: 100,
        start: [{ y: 0, z: 25 }, { y: 25, z: 0 }, { y: 0, z: -25 }],
        holes: [{ y: 0, z: 38, radius: 3.3 }, { y: 0, z: -38, radius: 3.3 }]
    };
    view.draw(flange);
    assert.equal(view.panel.hidden, false);
    const arcs = view.calls.filter(c => c[0] === 'arc');
    assert.equal(arcs.length, 3);
    for (const [actual, expected] of arcs.map(c => c.slice(1, 4)).map((c, i) =>
        [c, [[140, 140, 120], [231.2, 140, 7.92], [48.8, 140, 7.92]][i]])) {
        actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < 1e-9));
    }
    assert.deepEqual(view.calls.find(c => c[0] === 'moveTo'), ['moveTo', 200, 140]);
    view.calls.length = 0;
    flange.holes = [{ y: 38, z: 0, radius: 3.3 }];
    view.draw(flange);
    const rotated = view.calls.filter(c => c[0] === 'arc')[1];
    assert.ok(Math.abs(rotated[1] - 140) < 1e-9 && Math.abs(rotated[2] - 48.8) < 1e-9);
});

test('link arrow points from the side flange to the rear inset', () => {
    const view = createView();
    view.context.drawing = view.drawing;
    vm.runInContext('drawFlangeLink(drawing, 210, 250, 640, 480)', view.context);
    const moves = view.calls.filter(c => c[0] === 'moveTo');
    const lines = view.calls.filter(c => c[0] === 'lineTo');
    assert.deepEqual(moves[0], ['moveTo', 210, 250]);
    assert.ok(Math.abs(lines[0][1] - 168.4) < 1e-9);
    assert.equal(lines[0][2], 384);
    assert.deepEqual(lines[1], lines[0]);
    assert.equal(lines.length, 3);
});

test('rear view preserves rectangular proportions and clears when no flange exists', () => {
    const view = createView();
    view.draw({
        shape: 'rectangle', width: 120, height: 80,
        start: [{ y: 10, z: 20 }, { y: -10, z: 20 }, { y: -10, z: -20 }],
        holes: []
    });
    assert.deepEqual(view.calls.find(c => c[0] === 'rect'), ['rect', 20, 60, 240, 160]);
    assert.deepEqual(view.calls.find(c => c[0] === 'moveTo'), ['moveTo', 180, 120]);
    assert.equal(view.calls.filter(c => c[0] === 'arc').length, 0);
    view.calls.length = 0;
    view.draw(null);
    assert.equal(view.panel.hidden, true);
    assert.deepEqual(view.calls, [['clearRect', 0, 0, 280, 280]]);
});

test('throat annotation shows the projected size at the driver-side point in selected units', () => {
    const view = createView();
    for (const name of ['fillRect', 'fillText', 'measureText']) {
        view.drawing[name] = (...args) => {
            view.calls.push([name, ...args]);
            if (name === 'measureText') return { width: 120 };
        };
    }
    view.context.drawing = view.drawing;
    view.context.units = { fromMm: value => value, label: 'mm' };
    vm.runInContext("tr = (fr, en) => fr; drawThroatDimension(drawing, {x: -10, y: 25.4}, {throatShape: 'round'}, units, 2, 200, -10, 240)", view.context);
    assert.ok(view.calls.some(call => call[0] === 'fillText' && call[1] === 'Diamètre de gorge : 50.80 mm'));
    assert.ok(view.calls.some(call => call[0] === 'lineTo' && call[1] === 200 && Math.abs(call[2] - 189.2) < 1e-9));
    view.calls.length = 0;
    view.context.units = { fromMm: value => value / 25.4, label: 'in' };
    vm.runInContext("currentUnit = 'in'; tr = (fr, en) => en; drawThroatDimension(drawing, {x: 0, y: 12.7}, {throatShape: 'rectangle', sectionAngle: 90}, units, 1, 200, 0, 240)", view.context);
    assert.ok(view.calls.some(call => call[0] === 'fillText' && call[1] === 'Throat (90° section) : 1.0000 in'));
});
