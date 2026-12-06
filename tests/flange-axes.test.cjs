const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'profile3d.js'), 'utf8'), context);
const MountingFlange = vm.runInContext('MountingFlange', context);
const points = [{ x: 0, y: 20 }, { x: 5, y: 25 }, { x: 10, y: 22 }, { x: 15, y: 22 }];
const geometry = {
    vertex: (point, angle) => ({
        x: point.x, y: point.y * 0.6 * Math.sin(angle), z: point.y * Math.cos(angle)
    })
};
const make = (offsetX, offsetY, diameter = 6, width = 100, height = 80) =>
    new MountingFlange('rectangle', width, height, 10, points, geometry,
        { name: 'axes', offsetX, offsetY, diameter });

test('four holes use independent offsets from the centre on the flange axes', () => {
    const flange = make(32, 20);
    assert.deepEqual(Array.from(flange.holes, h => [h.z, h.y, h.radius]), [
        [32, 0, 3], [-32, 0, 3], [0, 20, 3], [0, -20, 3]
    ]);
    assert.deepEqual(Array.from(flange.projectedHoles(0), pair => Array.from(pair)), [
        [29, 35], [-35, -29], [-3, 3], [-3, 3]
    ]);
});

test('axis holes reject invalid offsets, bore contact and flange edge contact', () => {
    for (const [x, y] of [[0, 20], [NaN, 20], [32, -1], [28, 20], [32, 18], [47, 20], [32, 37]]) {
        assert.throws(() => make(x, y), /invalides|touchent|dépassent/);
    }
    assert.throws(() => new MountingFlange('round', 100, 100, 10, points, geometry,
        { name: 'axes', offsetX: 32, offsetY: 20, diameter: 6 }), /invalides/);
});

test('axis holes cannot overlap each other even around a small throat', () => {
    const tiny = [{ x: 0, y: 0.1 }, { x: 10, y: 0.1 }];
    assert.throws(() => new MountingFlange('rectangle', 100, 80, 5, tiny, null,
        { name: 'axes', offsetX: 3.1, offsetY: 3.1, diameter: 6 }), /chevauchent/);
});

const layout = (name, count, pair, offsetX = 32, offsetY = 20) =>
    new MountingFlange('rectangle', 100, 80, 10, points, geometry,
        { name, count, pair, offsetX, offsetY, diameter: 6 });
const coordinates = flange => Array.from(flange.holes, hole => [hole.z, hole.y]);

test('two axis holes use only the selected horizontal or vertical offset', () => {
    assert.deepEqual(coordinates(layout('axes', 2, 'horizontal', 32, NaN)), [[32, 0], [-32, 0]]);
    assert.deepEqual(coordinates(layout('axes', 2, 'vertical', NaN, 20)), [[0, 20], [0, -20]]);
});

test('corner holes use four corners or the selected diagonal', () => {
    assert.deepEqual(coordinates(layout('corners', 4, 'positive')), [
        [32, 20], [-32, 20], [-32, -20], [32, -20]
    ]);
    assert.deepEqual(coordinates(layout('corners', 2, 'positive')), [[32, 20], [-32, -20]]);
    assert.deepEqual(coordinates(layout('corners', 2, 'negative')), [[-32, 20], [32, -20]]);
    assert.deepEqual(Array.from(layout('corners', 4, 'positive').projectedHoles(Math.PI / 2),
        pair => Array.from(pair, value => Math.round(value))), [[17, 23], [17, 23], [-23, -17], [-23, -17]]);
});

test('corner clearance uses distance to the bore envelope and checks every hole pair', () => {
    assert.equal(layout('corners', 4, 'positive', 27.2, 17.2).holes.length, 4);
    assert.throws(() => layout('corners', 4, 'positive', 27, 17), /touchent/);
    assert.throws(() => layout('corners', 4, 'positive', 32, 3), /chevauchent/);
    assert.equal(layout('corners', 2, 'positive', 32, 3).holes.length, 2);
    assert.throws(() => layout('corners', 4, 'positive', 47, 20), /dépassent/);
    assert.throws(() => layout('corners', 2, 'negative', 32, 37), /dépassent/);
    for (const [name, count, pair] of [
        ['axes', 3, 'horizontal'], ['corners', 0, 'positive'],
        ['axes', 2, 'positive'], ['corners', 2, 'horizontal']
    ]) assert.throws(() => layout(name, count, pair), /invalides/);
    assert.throws(() => layout('corners', 2, 'positive', NaN, 20), /invalides/);
});
