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
