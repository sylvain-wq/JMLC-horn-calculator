const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({ window: {} });
for (const file of ['calculator.js', 'profile3d.js', 'export.js', 'step-export.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context);
}
const { Calculator, Single, Dual, Directional, Controlled, Flange, View, validateSections, Step } = vm.runInContext(`({
    Calculator: HornCalculator, Single: HornGeometry, Dual: DualHornGeometry,
    Directional: DirectionalHornGeometry, Controlled: ControlledHornGeometry, Flange: MountingFlange,
    View: HornProfile3D, validateSections: validateGeometrySections, Step: StepExporter
})`, context);
const base = {
    c: 344, f_co: 160, d_throat: 25.4, F: Math.PI, T: 1, L_max: 1029,
    turnAngleDegrees: 360, throatShape: 'round', mouthShape: 'pi',
    throatWidth: 50.8, throatHeight: 25.4,
    horizontalExpansion: 120, verticalExpansion: 80, iwataRatio: 60
};
const near = (actual, expected, tolerance = 1e-7) =>
    assert.ok(Math.abs(actual - expected) < tolerance, `${actual} != ${expected}`);
function calculate(params) {
    const calculator = new Calculator(params);
    const result = calculator.calculate();
    assert.equal(result.success, true, result.message);
    return calculator;
}

test('compressed noncircular sections are rejected without imposing a fixed expansion minimum', () => {
    const example = { ...base, f_co: 340, d_throat: 50.8, L_max: 421, throatAngleDegrees: 2,
        mouthShape: 'rectangle', horizontalExpansion: 100, verticalExpansion: 40 };
    for (const changes of [{}, { horizontalExpansion: 40, verticalExpansion: 100 }]) {
        const params = { ...example, ...changes };
        const calculator = calculate(params);
        const geometry = new Single(calculator.results, params);
        assert.throws(() => validateSections(calculator.results, geometry), /géométrie non circulaire se croise/);
        assert.throws(() => Step.snapshot({ points: calculator.results, calculator, params, geometry }, 1.5),
            /géométrie non circulaire se croise/);
    }
    for (const changes of [{ verticalExpansion: 60 }, { turnAngleDegrees: 90 }]) {
        const params = { ...example, ...changes };
        const calculator = calculate(params);
        const geometry = new Single(calculator.results, params);
        assert.doesNotThrow(() => validateSections(calculator.results, geometry));
    }
});

test('wall sections detect the 45% compression overlap even when the inner profile is valid', () => {
    const canvas = { width: 800, height: 600, getContext: () => ({}), addEventListener() {} };
    const view = new View(canvas);
    for (const [expansion, thickness, shouldCross] of [[45, 4, true], [100, 4, false], [45, 0, false]]) {
        const params = { ...base, f_co: 340, d_throat: 50.8, L_max: 421, throatAngleDegrees: 2,
            mouthShape: 'rectangle', horizontalExpansion: 100, verticalExpansion: expansion };
        const calculator = calculate(params);
        const geometry = new Single(calculator.results, params);
        assert.doesNotThrow(() => validateSections(calculator.results, geometry));
        view.setProfile(calculator.results, Math.PI, [], geometry, null, thickness);
        assert.equal(view.wallSectionCrossingAngle() !== null, shouldCross);
        assert.equal(view.wallConflictFaces.size > 0, shouldCross);
        for (const index of view.wallConflictFaces) assert.ok(view.wallFaces.has(index));
        if (shouldCross) {
            const colors = [];
            view.ctx = {
                clearRect() {}, fillRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, closePath() {},
                fill() { colors.push(this.fillStyle); }, stroke() {}, save() {}, restore() {}
            };
            view.draw();
            assert.ok(colors.includes('rgba(255, 75, 75, 0.4)'));
            view.wallSectionCrossingAngle();
            assert.ok(view.wallConflictFaces.size > 0);
        }
    }
    view.clear();
    assert.equal(view.wallConflictFaces.size, 0);
});

test('STEP snapshot rejects a self-intersecting outer wall', () => {
    const params = { ...base, f_co: 340, d_throat: 50.8, L_max: 421, throatAngleDegrees: 2,
        mouthShape: 'rectangle', horizontalExpansion: 100, verticalExpansion: 45 };
    const calculator = calculate(params);
    const geometry = new Single(calculator.results, params);
    context.document = { createElement: () => ({
        width: 800, height: 600, getContext: () => ({}), addEventListener() {}
    }) };
    assert.throws(() => Step.snapshot({ points: calculator.results, calculator, params, geometry }, 4),
        /La paroi se croise/);
});

test('2007 recurrence matches cached coordinates from the published workbook', () => {
    // pavillon_JMLC.xls, entrees_et_calculs!G24:H4027, from petoindominique.fr/gratuit/pavillon_JMLC.zip.
    const calculator = calculate({ ...base, T: 0, L_max: 1628.9121449581428, turnAngleDegrees: undefined });
    const fixtures = [
        [0, 0, 12.7],
        [1, 0.40722803614021735, 12.700008993908613],
        [2, 0.8144560714858875, 12.700035975647172],
        [3, 1.2216841052423844, 12.700080945926045],
        [100, 40.72267081775349, 12.790048386855332],
        [1000, 407.0526335162831, 22.804870250432455],
        [2000, 811.2995270609765, 69.08239916606885],
        [3000, 1185.3304158277924, 220.90127400582426],
        [4003, 1278.701299606896, 571.7913489718048]
    ];
    assert.equal(calculator.results.length, 4004);
    near(calculator.metadata.initialWavefrontArea, 506.74606903789487);
    near(calculator.results[4003].angle, 2.3719341380610337);
    for (const [index, x, y] of fixtures) {
        near(calculator.results[index].x, x);
        near(calculator.results[index].y, y);
    }
});

test('native motor angle changes the initial cap without changing T or the throat dimensions', () => {
    for (const T of [0, Math.SQRT1_2, 1]) {
        const ends = [];
        for (const throatAngleDegrees of [0, 2, 20, 40]) {
            const calculator = calculate({ ...base, T, throatAngleDegrees });
            const { metadata, results } = calculator;
            assert.equal(metadata.effectiveT, T);
            near(results[0].x, 0);
            assert.equal(results[0].y, 12.7);
            if (throatAngleDegrees === 0) {
                assert.equal(metadata.R, null);
                near(metadata.initialWavefrontArea, metadata.S_throat);
            } else {
                near(metadata.R * Math.sin(throatAngleDegrees * Math.PI / 360), 12.7);
                assert.ok(metadata.initialWavefrontArea > metadata.S_throat);
            }
            near(results.at(-1).angle, 2 * Math.PI);
            near(Math.atan2(results[1].y - results[0].y, results[1].x - results[0].x), metadata.initialTangent);
            assert.match(calculator.exportAsText('mm', undefined, 'en'), /Calculation model: JMLC 2007/);
            assert.match(calculator.exportAsText('mm', undefined, 'en'), /Driver angle \(initial wavefront\)/);
            const csv = calculator.exportAsCSV('in').trim().split('\n');
            near(Number(csv[1].split(',')[1]) * 25.4, 12.7);
            ends.push(results.at(-1).z);
        }
        assert.ok(new Set(ends).size === ends.length);
    }
    for (const throatAngleDegrees of [-1, 40.01, NaN, Infinity]) {
        const result = new Calculator({ ...base, throatAngleDegrees }).calculate();
        assert.equal(result.success, false);
        assert.match(result.message, /angle moteur/);
    }
});

for (const throatShape of ['round', 'rectangle']) {
    for (const mouthShape of ['pi', '4', 'rectangle', 'iwata']) {
        test(`2007 geometry preserves ${throatShape} throat and produces finite ${mouthShape} mouth sections`, () => {
            const params = { ...base, throatShape, mouthShape, throatAngleDegrees: 20 };
            const axes = Calculator.axisParameters(params).map(calculate);
            const points = axes.length === 2 ? Dual.pairAxes(axes[0].results, axes[1].results) : axes[0].results;
            const geometry = axes.length === 2 ? new Dual(points, params)
                : mouthShape === 'pi' ? null : new Single(points, params);
            if (axes.length === 2) {
                near(Math.atan2(points[1].vertical.y - points[0].vertical.y,
                    points[1].vertical.x - points[0].vertical.x), axes[1].metadata.initialTangent);
            }
            for (const axis of axes) {
                assert.equal(axis.metadata.effectiveT, params.T);
                assert.ok(axis.results.every(p => [p.x, p.y, p.S, p.angle].every(Number.isFinite) && p.y > 0));
                near(axis.results.at(-1).angle, 2 * Math.PI);
                if (throatShape === 'rectangle') near(axis.metadata.S_throat, params.throatWidth * params.throatHeight);
            }
            const vertex = (p, angle) => geometry ? geometry.vertex(p, angle)
                : { x: p.x, y: p.y * Math.sin(angle), z: p.y * Math.cos(angle) };
            const first = points[0];
            near(vertex(first, 0).z, throatShape === 'round' ? 12.7 : 25.4);
            near(vertex(first, Math.PI / 2).y, 12.7);
            if (throatShape === 'rectangle') {
                const corner = vertex(first, Math.PI / 4);
                near(corner.z, 25.4);
                near(corner.y, 12.7);
            }
            for (let i = 0; i < points.length; i += Math.max(1, Math.floor(points.length / 30))) {
                for (const degrees of [0, 30, 45, 70, 90]) {
                    const angle = degrees * Math.PI / 180;
                    const p = geometry ? geometry.project(points[i], angle) : points[i];
                    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.y > 0);
                }
            }
        });
    }
}

test('rectangular directional profiles use the 2007 reference and retain their cardinal sections', () => {
    const params = { ...base, throatShape: 'rectangle', mouthShape: 'rectangle', throatAngleDegrees: 0 };
    const axes = Calculator.axisParameters(params).map(calculate);
    const points = Dual.pairAxes(axes[0].results, axes[1].results);
    const geometry = new Directional(points, params);
    for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
        const radius = geometry.throatRadius(angle);
        const reference = calculate({ ...params, d_throat: radius * 2,
            F: params.throatWidth * params.throatHeight / (radius * radius) });
        const start = geometry.project(points[0], angle);
        const firstSegment = geometry.project(points[1], angle);
        const end = geometry.project(points.at(-1), angle);
        near(start.y, radius);
        near(firstSegment.x, reference.results[1].x);
        near(firstSegment.y, reference.results[1].y);
        near(end.x, reference.results.at(-1).x);
        const section = geometry.section(points.at(-1));
        const scale = 1 / Math.hypot(
            Math.cos(angle) / (section.horizontal / points.at(-1).y),
            Math.sin(angle) / (section.vertical / points.at(-1).vertical.y));
        near(end.y, reference.results.at(-1).y * scale);
    }
});

test('a square throat retains identical 2007 axes and an exact square opening', () => {
    const params = { ...base, throatShape: 'rectangle', mouthShape: '4', throatHeight: 50.8 };
    const axes = Calculator.axisParameters(params).map(calculate);
    const points = Dual.pairAxes(axes[0].results, axes[1].results);
    const geometry = new Dual(points, params);
    for (const point of points) {
        near(point.x, point.vertical.x);
        near(point.y, point.vertical.y);
    }
    const corner = geometry.vertex(points[0], Math.PI / 4);
    near(corner.y, 25.4);
    near(corner.z, 25.4);
});

test('2007 profiles keep the driver plane, flange junction and fold reference continuous', () => {
    for (const throatShape of ['round', 'rectangle']) {
        const params = { ...base, throatShape, mouthShape: throatShape === 'round' ? 'pi' : 'rectangle',
            flangeThickness: 10, throatAngleDegrees: 15 };
        const axes = Calculator.axisParameters(params).map(calculate);
        const points = axes.length === 2 ? Dual.pairAxes(axes[0].results, axes[1].results) : axes[0].results;
        const geometry = axes.length === 2 ? new Directional(points, params) : null;
        const flange = new Flange(throatShape, 160, 160, 10, points, geometry,
            throatShape === 'round' ? { name: 'custom', count: 3, circle: 120, diameter: 6, rotation: 0 }
                : { name: 'corners', count: 4, offsetX: 60, offsetY: 60, diameter: 6 });
        assert.equal(flange.holes.length, throatShape === 'round' ? 3 : 4);
        for (const p of flange.start) near(p.x, -10);
        for (const p of flange.end) near(p.x, 0);
        for (const axis of axes) {
            const i = axis.results.findIndex(p => p.x >= 0);
            const p = axis.results[i - 1], q = axis.results[i];
            const joinAngle = p.angle + (-p.x / (q.x - p.x)) * (q.angle - p.angle);
            near(axis.results.at(-1).angle - joinAngle, 2 * Math.PI);
        }
    }
});

test('controlled transitions preserve throat and equivalent aperture for every noncircular combination', () => {
    for (const throatShape of ['round', 'rectangle']) {
        for (const mouthShape of ['pi', '4', 'rectangle', 'iwata']) {
            if (throatShape === 'round' && mouthShape === 'pi') continue;
            const params = { ...base, throatShape, mouthShape, transitionVariant: 'controlled' };
            const axes = Calculator.axisParameters(params).map(calculate);
            const points = axes.length === 2 ? Dual.pairAxes(axes[0].results, axes[1].results) : axes[0].results;
            const geometry = new Controlled(points, params);
            const legacy = axes.length === 2 ? new Dual(points, params) : new Single(points, params);
            const first = points[0], mouth = geometry.mouthPoint;
            for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
                const actual = geometry.vertex(first, angle), expected = legacy.vertex(first, angle);
                for (const key of ['x', 'y', 'z']) near(actual[key], expected[key]);
            }
            const aperture = geometry.section(mouth), previous = legacy.section(mouth);
            near(aperture.horizontal, previous.horizontal, 1e-6);
            near(aperture.vertical, previous.vertical, 1e-6);
            for (const index of [1, Math.floor(points.indexOf(mouth) / 2), points.indexOf(mouth), points.length - 1]) {
                const point = points[index], section = geometry.section(point);
                let area = 0, last = geometry.vertex(point, 0);
                const count = 2048;
                for (let i = 1; i <= count; i++) {
                    const next = geometry.vertex(point, 2 * Math.PI * i / count);
                    area += last.z * next.y - next.z * last.y;
                    last = next;
                }
                assert.ok(Math.abs(area / 2 / section.area - 1) < 1e-5, `${throatShape}/${mouthShape}: projected area`);
                for (const angle of [0, Math.PI / 6, Math.PI / 4, Math.PI / 2]) {
                    const projected = geometry.project(point, angle);
                    assert.ok(Number.isFinite(projected.x) && projected.y > 0);
                    const parameter = Math.atan2(Math.sin(angle) / section.vertical, Math.cos(angle) / section.horizontal);
                    const vertex = geometry.vertex(point, parameter);
                    near(projected.x, vertex.x);
                    near(projected.y, Math.hypot(vertex.y, vertex.z));
                }
            }
            const exported = axes[0].exportAsText('mm', undefined, 'en');
            assert.match(exported, /experimental controlled C2 transition; no demonstrated acoustic benefit/);
        }
    }
});

test('controlled transitions join with vanishing first and second deformation derivatives', () => {
    const params = { ...base, mouthShape: 'iwata' };
    const points = calculate(params).results;
    const geometry = new Controlled(points, params);
    const transition = t => geometry.section({
        y: geometry.startRadius + t * (geometry.maxRadius - geometry.startRadius),
        z: t * geometry.mouthPoint.z
    }).transition;
    const h = 0.0001;
    near(transition(0), 0);
    near(transition(1), 1);
    assert.ok(Math.abs((transition(h) - transition(0)) / h) < 1e-6);
    assert.ok(Math.abs((transition(1) - transition(1 - h)) / h) < 1e-6);
    assert.ok(Math.abs((transition(2 * h) - 2 * transition(h) + transition(0)) / h ** 2) < 0.01);
    assert.ok(Math.abs((transition(1) - 2 * transition(1 - h) + transition(1 - 2 * h)) / h ** 2) < 0.01);
});

test('controlled rollback keeps the target contour and aspect instead of morphing back toward the throat', () => {
    const params = { ...base, mouthShape: 'iwata', iwataRatio: 60 };
    const points = calculate(params).results;
    const geometry = new Controlled(points, params);
    const legacy = new Single(points, params);
    const mouth = geometry.section(geometry.mouthPoint);
    for (const point of points.filter(p => p.z >= geometry.mouthPoint.z)) {
        const section = geometry.section(point);
        near(section.transition, 1);
        near(section.horizontal / point.y, mouth.horizontal / geometry.mouthPoint.y);
        near(section.vertical / section.horizontal, 0.6);
        near(geometry.project(point, Math.PI / 2).x, point.x);
    }
    assert.ok(legacy.section(points.at(-1)).transition < 0.99);
    assert.throws(() => new Controlled(points.map(p => ({ ...p, z: NaN })), params), /Distance de profil/);
    assert.throws(() => new Controlled(points, { ...params, closeRoll: true }), /fermeture du rouleau/);
});
