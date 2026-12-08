const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({
    currentUnit: 'mm',
    HornCalculator: { units: () => ({ fromMm: value => value }) },
    tr: (fr, en) => en
});
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'directivity.js'), 'utf8'), context);
const frequencies = [];
context.recordFrequency = frequency => frequencies.push(frequency);
vm.runInContext(`
    const originalLevelDb = IdealAperture.levelDb;
    let call = 0;
    IdealAperture.levelDb = (...args) => {
        if (call++ % 210 === 0) recordFrequency(args[0]);
        return originalLevelDb(...args);
    };
`, context);

function render(cutoff, plane) {
    frequencies.length = 0;
    const labels = [];
    const ctx = {
        fillRect() {}, putImageData() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
        strokeRect() {}, fillText(text, x, y) { labels.push({ text, x, y }); },
        createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) })
    };
    const canvas = { width: 580, height: 300, getContext: () => ctx, setAttribute() {} };
    context.drawDirectivity(canvas, {
        params: { f_co: cutoff, c: 344, mouthShape: 'pi', F: Math.PI },
        points: [{ y: 200 }]
    }, 'Directivity', plane);
    return labels.filter(label => label.y === 264);
}

test('directivity maps and logarithmic labels increase together from left to right', () => {
    for (const plane of [0, 45, 90]) {
        const labels = render(100, plane);
        assert.equal(frequencies.length, 390);
        assert.equal(frequencies[0], 100);
        assert.equal(frequencies.at(-1), 20000);
        assert.ok(frequencies.every((frequency, index) => !index || frequency > frequencies[index - 1]));
        assert.ok(Math.abs(frequencies[195] - 100 * (20000 / 100) ** (195 / 389)) < 1e-8);
        assert.equal(labels[0].text, '100');
        assert.equal(labels.at(-1).text, '20k');
        assert.ok(labels[0].x < labels.at(-1).x);
    }
});

test('a 20 kHz cutoff displays a single frequency across the map', () => {
    const labels = render(20000, 0);
    assert.ok(frequencies.every(frequency => frequency === 20000));
    assert.equal(labels.length, 1);
    assert.equal(labels[0].text, '20k');
});

test('polar curves use eight logarithmic frequencies through 20 kHz, normalized on axis', () => {
    const aperture = vm.runInContext('IdealAperture', context);
    for (const cutoff of [160, 340, 5000]) {
        const curves = aperture.polarCurves(cutoff, 400, 344, 'round');
        assert.equal(curves.length, 8);
        assert.equal(curves[0].frequency, cutoff);
        assert.equal(curves.at(-1).frequency, 20000);
        curves.forEach((curve, index) => {
            if (index) assert.ok(Math.abs(curve.frequency / curves[index - 1].frequency - (20000 / cutoff) ** (1 / 7)) < 1e-12);
            assert.equal(curve.points[0].angle, -90);
            assert.equal(curve.points.at(-1).angle, 90);
            assert.ok(Math.abs(curve.points.find(point => point.angle === 0).levelDb) < 1e-12);
            const left = curve.points.find(point => point.angle === -30);
            const right = curve.points.find(point => point.angle === 30);
            assert.equal(left.levelDb, right.levelDb);
        });
    }
    const single = aperture.polarCurves(20000, 400, 344, 'round');
    assert.equal(single.length, 1);
    assert.equal(single[0].frequency, 20000);
    assert.throws(() => aperture.polarCurves(20001, 400, 344, 'round'), /Invalid ideal aperture/);
});

test('polar planes share the aperture model but differ for unequal rectangular dimensions', () => {
    const aperture = vm.runInContext('IdealAperture', context);
    const horizontal = aperture.polarCurves(160, 400, 344, 'rectangle', 0, 100);
    const vertical = aperture.polarCurves(160, 400, 344, 'rectangle', 90, 100);
    const h = horizontal[5].points.find(point => point.angle === 30).levelDb;
    const v = vertical[5].points.find(point => point.angle === 30).levelDb;
    assert.ok(h < v);
    const expected = vm.runInContext('originalLevelDb', context)(
        horizontal[5].frequency, 30, 400, 344, 'rectangle', 0, 100);
    assert.equal(h, expected);
    assert.throws(() => aperture.polarCurves(0, 400, 344, 'round'), /Invalid ideal aperture/);
});

test('polar rendering preserves proportions below the plot, including the roll', () => {
    const labels = [], paths = [], frequencyLabels = [], hornStrokes = [];
    let activePath = [];
    let moves = [];
    const record = (x, y) => {
        assert.ok(Number.isFinite(x) && Number.isFinite(y));
        activePath.push([x, y]);
    };
    const ctx = {
        fillRect() {}, beginPath() { activePath = []; moves = []; },
        moveTo(x, y) { moves.push(activePath.length); record(x, y); }, lineTo: record,
        arc(x, y, r) { assert.ok([x, y, r].every(Number.isFinite)); },
        stroke() {
            if (this.strokeStyle === '#a4cf2f') hornStrokes.push({ points: activePath.slice(), moves: moves.slice() });
        }, closePath() {}, fill() { paths.push(activePath.slice()); },
        fillText(text, x, y) {
            labels.push(text);
            if (text.endsWith('Hz')) frequencyLabels.push({ x, y });
        }
    };
    let description = '';
    const canvas = { width: 640, height: 530, getContext: () => ctx,
        setAttribute(name, value) { description = value; } };
    const projectedPlanes = [];
    const data = {
        params: { f_co: 5000, c: 344, mouthShape: 'rectangle', F: 4 },
        referencePoints: [{ x: 0, y: 10 }, { x: 40, y: 25 }, { x: 100, y: 60 }],
        geometry: {
            mouthPoint: { y: 60 }, section: () => ({ horizontal: 60, vertical: 30 }),
            project(point, plane) {
                projectedPlanes.push(plane);
                return { x: point.x, y: point.y / 2 };
            }
        }
    };
    context.drawPolarDirectivity(canvas, data, 'Vertical polar plot', 90);
    assert.ok(projectedPlanes.every(plane => plane === Math.PI / 2));
    assert.equal(paths.length, 1);
    const horn = paths[0];
    assert.equal(horn.length, 6);
    assert.deepEqual(hornStrokes[0].moves, [0, 3]);
    assert.equal(hornStrokes[0].points.length, 6);
    for (let index = 0; index < 3; index++) {
        assert.ok(Math.abs(horn[index][0] + horn[5 - index][0] - 640) < 1e-9);
        assert.equal(horn[index][1], horn[5 - index][1]);
        assert.ok(horn[index][1] >= 334 && horn[index][1] <= 422);
        assert.ok(Math.abs(horn[index][0] - 320) <= 75);
    }
    assert.ok(Math.abs((horn[2][0] - 320) / (horn[0][0] - 320) - 6) < 1e-9);
    assert.ok(Math.abs((horn[0][1] - horn[1][1]) / (horn[0][1] - horn[2][1]) - 0.4) < 1e-9);
    assert.equal(horn[2][1], 334);
    assert.equal(horn[3][1], 334);
    assert.ok(Math.abs((horn[0][1] - horn[2][1]) / (horn[2][0] - 320) - 100 / 30) < 1e-9);
    assert.ok(canvas.height > horn[0][1] + 60);
    assert.equal(canvas.height, 530);
    assert.ok(labels.includes('20 kHz'));
    assert.ok(labels.includes('Designed horn section'));
    assert.match(description, /20000/);
    assert.equal(frequencyLabels.length, 8);
    for (let index = 0; index < 4; index++) {
        assert.equal(frequencyLabels[index].y, frequencyLabels[0].y);
        assert.equal(frequencyLabels[index + 4].y, frequencyLabels[0].y + 28);
        assert.equal(frequencyLabels[index].x, frequencyLabels[index + 4].x);
        assert.ok(frequencyLabels[index].y > Math.max(...horn.map(point => point[1])) + 20);
    }

    data.referenceRoll = { points: [{ x: 120, y: 50 }, { x: 110, y: 45 }] };
    paths.length = 0;
    context.drawPolarDirectivity(canvas, data, 'Vertical polar plot', 90);
    const rolledHorn = paths[0];
    assert.equal(rolledHorn.length, 10);
    assert.deepEqual(hornStrokes.at(-1).moves, [0, 5]);
    assert.equal(hornStrokes.at(-1).points.length, 10);
    assert.equal(Math.min(...rolledHorn.map(point => point[1])), 334);
    assert.ok(rolledHorn.every(point => point[1] >= 334 && point[1] <= 422 &&
        Math.abs(point[0] - 320) <= 75));
    assert.ok(rolledHorn[2][1] > rolledHorn[3][1]);
    assert.ok(Math.abs((rolledHorn[0][1] - rolledHorn[2][1]) / (rolledHorn[2][0] - 320) - 100 / 30) < 1e-9);
});
