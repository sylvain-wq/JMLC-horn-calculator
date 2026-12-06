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
