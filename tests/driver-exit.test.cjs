const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = vm.createContext({ window: {} });
for (const file of ['driver-exit.js', 'calculator.js', 'profile3d.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context);
}
const { Driver, Calculator, Dual, Directional, Controlled, View } = vm.runInContext(`({
    Driver: DriverExit, Calculator: HornCalculator, Dual: DualHornGeometry,
    Directional: DirectionalHornGeometry, Controlled: ControlledHornGeometry, View: HornProfile3D
})`, context);
const base = { c: 344, f_co: 160, d_throat: 25.4, F: Math.PI, T: 1, L_max: 1029,
    throatShape: 'round', mouthShape: 'pi', turnAngleDegrees: 360, throatAngleDegrees: 2 };
const input = { preset: 'manual', value: 21, convention: 'included' };
function calculate(params) {
    const calculator = new Calculator(params);
    const result = calculator.calculate();
    assert.equal(result.success, true, result.message);
    return calculator;
}
const near = (a, b, tolerance = 1e-8) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);

test('angle conventions are explicit and unknown or ambiguous presets are not silently converted', () => {
    near(Driver.resolve(input).settings.halfAngle, 10.5);
    near(Driver.resolve({ ...input, convention: 'half' }).settings.halfAngle, 21);
    for (const changes of [{ convention: '' }, { convention: 'unknown' }, { value: NaN },
        { value: Infinity }, { value: -1 }, { value: 171 },
        { preset: 'missing' }]) {
        assert.equal(Driver.resolve({ ...input, ...changes }).success, false);
    }
    for (const id of ['faital-hf10ak', 'faital-hf108r', 'bc-de250']) {
        const preset = Driver.presets.find(p => p.id === id);
        assert.equal(Driver.resolve({ preset: id, value: preset.value, convention: preset.convention }).success, false);
    }
    for (const id of ['jbl-2450', 'beyma-cp755nd']) {
        assert.equal(Driver.presets.find(p => p.id === id).value, null);
    }
    const radian = Driver.presets.find(p => p.id === 'radian-850pb');
    near(Driver.resolve({ preset: radian.id, value: radian.value, convention: radian.convention }).settings.halfAngle, 16.6);
});

test('selecting a driver fills its throat diameter in the current unit without overriding later edits', () => {
    const fields = Object.fromEntries(['driver_preset', 'driver_exit_settings', 'driver_exit_angle',
        'driver_exit_convention', 'driver_exit_info', 'diameter_throat',
        'width_throat', 'height_throat'].map(id => [id, {
        value: '', get valueAsNumber() { return this.value === '' ? NaN : Number(this.value); }
    }]));
    const shape = { value: 'round' };
    const ui = vm.createContext({
        document: { addEventListener() {}, getElementById: id => fields[id], querySelector: () => shape },
        DriverExit: Driver, HornCalculator: Calculator, tr: fr => fr, localizeMessage: message => message
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'ui.js'), 'utf8'), ui);
    vm.runInContext(`getHornParams = () => ({
        d_throat: HornCalculator.units(currentUnit).toMm(document.getElementById('diameter_throat').valueAsNumber)
    });`, ui);
    const choose = id => {
        fields.driver_preset.value = id;
        vm.runInContext('updateDriverExitSettings(true)', ui);
    };
    choose('faital-hf10ak');
    near(fields.diameter_throat.valueAsNumber, 25.4);
    assert.equal(fields.driver_exit_convention.value, '');
    fields.diameter_throat.value = '31';
    vm.runInContext('updateDriverExitSettings()', ui);
    near(fields.diameter_throat.valueAsNumber, 31);
    for (const id of ['manual', 'none']) {
        choose(id);
        near(fields.diameter_throat.valueAsNumber, 31);
    }
    vm.runInContext("currentUnit = 'in'", ui);
    choose('faital-hf10ak');
    near(fields.diameter_throat.valueAsNumber, 1);
    choose('radian-850pb');
    near(fields.diameter_throat.valueAsNumber, 2);
    vm.runInContext("currentUnit = 'mm'", ui);
    choose('jbl-2450');
    near(fields.diameter_throat.valueAsNumber, 49);
    assert.ok(Number.isNaN(fields.driver_exit_angle.valueAsNumber));
    shape.value = 'rectangle';
    fields.width_throat.value = '30';
    fields.height_throat.value = '15';
    choose('faital-hf10ak');
    assert.equal(shape.value, 'rectangle');
    near(fields.width_throat.valueAsNumber, 30);
    near(fields.height_throat.valueAsNumber, 15);
});

test('automatic throat compensation keeps the driver plane, T and downstream JMLC coordinates', () => {
    for (const flangeThickness of [0, 3]) {
        for (const T of [0, 1]) {
            const params = { ...base, T, flangeThickness };
            const original = calculate(params);
            const adapted = calculate({ ...params, driverExit: input });
            const { metadata, results } = adapted;
            const joinIndex = results.findIndex(p => p.driverJoin);
            const join = results[joinIndex];
            near(results[0].x, -flangeThickness);
            near(results[0].y, 12.7);
            near(metadata.actualInitialTangent * 180 / Math.PI, 10.5, 0.02);
            near(results[1].dtheta, results[1].angle - results[0].angle);
            near(metadata.effectiveT, T);
            near(metadata.initialWavefrontArea, original.metadata.initialWavefrontArea);
            const originalJoin = original.results.findIndex(p => p.z === metadata.driverExit.referenceJoinZ);
            assert.ok(originalJoin > 0);
            near(join.x, original.results[originalJoin].x);
            near(join.y, original.results[originalJoin].y);
            assert.equal(metadata.driverExit.length, undefined);
            for (let i = 0; i <= joinIndex; i++) {
                assert.ok(Number.isFinite(results[i].x) && results[i].y > 0);
                if (i) {
                    assert.ok(results[i].x > results[i - 1].x);
                    assert.ok(results[i].y >= results[i - 1].y);
                }
            }
            for (let i = joinIndex + 1; i < results.length; i++) {
                const source = original.results[originalJoin + i - joinIndex];
                near(results[i].y, source.y);
                near(results[i].x, source.x);
                near(results[i].S, source.S);
            }
            const controls = metadata.driverExit.controls;
            const axial = metadata.driverExit.axialControls;
            near((controls[1] - controls[0]) / (axial[1] - axial[0]), Math.tan(10.5 * Math.PI / 180));
            near(controls[2] - 2 * controls[1] + controls[0], 0);
            const next = results[joinIndex + 1];
            near((controls[5] - controls[4]) / (axial[5] - axial[4]), (next.y - join.y) / (next.x - join.x));
            const view = new View({ width: 640, height: 480, getContext: () => ({}), addEventListener() {} });
            view.setProfile(results, Math.PI);
            near(Math.atan2(view.vertices[48].z - view.vertices[0].z,
                view.vertices[48].x - view.vertices[0].x) * 180 / Math.PI, 10.5, 0.02);
            for (const point of [results[joinIndex - 1], join, next]) {
                assert.ok(view.vertices.some(vertex => Math.abs(vertex.x + view.centerX - point.x) < 1e-8 &&
                    Math.abs(vertex.z - point.y) < 1e-8 && Math.abs(vertex.y) < 1e-8));
            }
            assert.ok(adapted.getExportPoints(20).profile.some(p => p.driverJoin));
            assert.match(adapted.exportAsText('mm', undefined, 'en'), /Compensated throat.*θ=10.5/);
            assert.match(adapted.exportAsCSV(), /S_reference/);
        }
    }
});

test('compensated mesh wall does not reverse at the native JMLC join', () => {
    const calculator = calculate({ ...base, f_co: 1100, L_max: 105,
        flangeThickness: 3, driverExit: input });
    const join = calculator.results.find(point => point.driverJoin);
    const view = new View({ width: 640, height: 480, getContext: () => ({}), addEventListener() {} });
    view.setProfile(calculator.results, Math.PI, [], null, null, 1.5);
    const joinVertex = view.vertices.findIndex((point, index) => index % 48 === 0 &&
        Math.abs(point.x + view.centerX - join.x) < 1e-8);
    assert.ok(joinVertex >= 48);
    for (let index = joinVertex - 48; index <= joinVertex + 48; index += 48) {
        const a = view.vertices[index - 48], b = view.vertices[index];
        const c = view.vertices[view.outerVertexStart + index - 48];
        const d = view.vertices[view.outerVertexStart + index];
        assert.ok((b.x - a.x) * (d.x - c.x) + (b.z - a.z) * (d.z - c.z) > 0,
            'The outer wall doubles back beside the compensation boundary');
    }
});

test('compensation has no input length, preserves disabled output and fails explicitly on invalid geometry', () => {
    const original = calculate(base);
    const disabled = calculate({ ...base, driverExit: { preset: 'none' } });
    assert.deepEqual(disabled.results, original.results);
    assert.equal(disabled.metadata.driverExit, null);
    const automatic = calculate({ ...base, driverExit: input });
    for (const length of [0.1, 1000]) {
        const legacy = calculate({ ...base, driverExit: { ...input, length } });
        assert.deepEqual(legacy.results, automatic.results);
        assert.equal(legacy.metadata.driverExit.length, undefined);
    }
    const other = calculate({ ...base, f_co: 340, driverExit: input });
    assert.notEqual(other.results.find(p => p.driverJoin).x, automatic.results.find(p => p.driverJoin).x);
    for (const halfAngle of [0, 85]) {
        const edge = calculate({ ...base, driverExit: { ...input, value: halfAngle, convention: 'half' } });
        near(edge.metadata.actualInitialTangent * 180 / Math.PI, halfAngle, 0.02);
    }
    const flat = original.results.slice(0, 3).map((point, index) => ({ ...point, x: index, y: 12.7 }));
    const impossible = Driver.adapt(flat, Driver.resolve(input).settings);
    assert.equal(impossible.success, false);
    assert.match(impossible.message, /Compensation du départ impossible/);
    const calculator = new Calculator({ ...base, driverExit: { ...input, value: 171 } });
    const result = calculator.calculate();
    assert.equal(result.success, false);
    assert.match(result.message, /L’angle physique/);
    assert.equal(calculator.results.length, 0);
});

test('rectangular axes and directional planes preserve the compensated initial tangent', () => {
    const params = { ...base, throatShape: 'rectangle', mouthShape: 'rectangle',
        throatWidth: 25.4, throatHeight: 12.7, horizontalExpansion: 100, verticalExpansion: 100,
        driverExit: input };
    const axes = Calculator.axisParameters(params).map(calculate);
    const points = Dual.pairAxes(axes[0].results, axes[1].results);
    for (const Geometry of [Directional, Controlled]) {
        const geometry = new Geometry(points, params);
        for (const angle of [0, Math.PI / 4, Math.PI / 2]) {
            const a = geometry.project(points[0], angle);
            const b = geometry.project(points[1], angle);
            if (angle !== Math.PI / 4 || Geometry === Directional) {
                near(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI, 10.5, 0.03);
            }
            for (const point of points.filter(p => p.driverJoin || p === points.at(-1))) {
                const section = geometry.project(point, angle);
                assert.ok(Number.isFinite(section.x) && section.y > 0);
            }
        }
    }
});
