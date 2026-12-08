const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createInterface() {
    const elements = new Map();
    const ready = [];
    const builds = [];
    const revoked = [];
    let urls = 0;
    const element = id => {
        if (!elements.has(id)) {
            const listeners = new Map();
            elements.set(id, {
                valueAsNumber: 5, validity: { valid: true }, hidden: false,
                classList: {
                    values: new Set(),
                    contains(name) { return this.values.has(name); },
                    toggle(name, enabled) {
                        if (enabled) this.values.add(name);
                        else this.values.delete(name);
                    }
                },
                addEventListener(type, listener) {
                    if (!listeners.has(type)) listeners.set(type, []);
                    listeners.get(type).push(listener);
                },
                dispatchEvent(event) {
                    if (!event.target) event.target = this;
                    for (const listener of listeners.get(event.type) || []) listener(event);
                },
                removeAttribute(name) { delete this[name]; },
                setAttribute(name, value) { this[name] = value; },
                getContext: () => ({ clearRect() {} }),
                reset() {}
            });
        }
        return elements.get(id);
    };
    const context = vm.createContext({
        console, Date,
        Event: class { constructor(type) { this.type = type; } },
        setTimeout: () => 0, clearTimeout() {},
        document: {
            addEventListener: (type, listener) => ready.push(listener),
            getElementById: element,
            querySelectorAll: () => [],
            querySelector: element
        },
        URL: {
            createObjectURL: () => `blob:${++urls}`,
            revokeObjectURL: url => revoked.push(url)
        },
        HornCalculator: { units: () => ({ toMm: value => value, fromMm: value => value }) },
        DriverExit: { presets: [] },
        HornProfile3D: class {
            clear() {}
            requestDraw() {}
        },
        StepInteriorError: class extends Error {
            constructor(segments) {
                super('La paroi empiète sur le profil intérieur : réduisez l’épaisseur ou modifiez le repli.');
                this.segments = segments;
            }
        },
        StepExporter: {
            snapshot: (data, thickness) => ({ data, thickness }),
            build: (mesh, progress) => new Promise((resolve, reject) => builds.push({ mesh, progress, resolve, reject }))
        }
    });
    for (const file of ['i18n.js', 'ui.js', 'export.js']) {
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8'), context);
    }
    vm.runInContext(`
        currentLanguage = 'en';
        updateReferenceLength = updateMouthShapeSettings = updateThroatWarning = updateDriverExitSettings =
            updateThroatAngleMode = updateShapeWarning = displayResults =
            drawProfile = drawProfile3d = () => {};
        calculateHorn = () => {
            hornData = { params: { f_co: 340 } };
            calculationPending = false;
            updateStepExportControls();
        };
    `, context);
    ready.at(-1)();
    return { context, element, builds, revoked,
        input: id => element(id).dispatchEvent({ type: 'input' }) };
}

test('STEP drilling tolerates whole-solid mass precision but rejects blocked bores or excess removal', async () => {
    const context = vm.createContext({ setTimeout: resolve => resolve() });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'step-export.js'), 'utf8'), context);
    const Exporter = vm.runInContext('StepExporter', context);
    const expected = Math.PI * 3.3 ** 2 * 3;
    for (const { massError, obstruction, valid } of [
        { massError: 0.005, obstruction: 0, valid: true },
        { massError: 0.5, obstruction: 0, valid: false },
        { massError: 0.005, obstruction: 0.01, valid: false }
    ]) {
        class Solid {
            constructor(volume, drilled = false) { this.volume = volume; this.drilled = drilled; }
            get solids() { return [{ delete() {} }]; }
            fuse() { return new Solid(100000); }
            intersect() { return new Solid(this.drilled ? obstruction : expected); }
            cut() { return new Solid(this.volume - expected + massError, true); }
            delete() {}
        }
        const cad = { Solid, measureVolume: shape => shape.volume,
            makeCylinder: () => new Solid(expected), exportSTEP: () => ({}) };
        const oc = { BRepCheck_Analyzer: class { IsValid() { return true; } delete() {} } };
        Exporter.kernel = async () => ({ cad, oc });
        Exporter.circularSolid = () => new Solid(90000);
        Exporter.circularFlange = () => new Solid(11000);
        const build = Exporter.build({ circular: true,
            flange: { x: -3, thickness: 3, holes: [{ radius: 3.3, y: 0, z: 28.5 }] } });
        if (valid) assert.ok((await build).volume > 0);
        else await assert.rejects(build, /Le perçage de la flange est invalide/);
    }
});

test('STEP download remains available until a horn parameter changes', async () => {
    const ui = createInterface();
    const pending = ui.context.exportStep();
    assert.equal(ui.element('export_step_btn').disabled, true);
    await ui.context.exportStep();
    assert.equal(ui.builds.length, 1);
    ui.builds[0].resolve({ blob: {} });
    await pending;
    assert.equal(ui.element('download_step_link').hidden, false);
    assert.match(ui.element('step_export_status').textContent, /STEP ready/);
    assert.equal(ui.element('step_export_status').classList.contains('step-export-error'), false);
    vm.runInContext("currentLanguage = 'fr'; refreshLanguage();", ui.context);
    assert.match(ui.element('step_export_status').textContent, /STEP pr/);
    ui.input('config_form');
    assert.equal(ui.element('download_step_link').hidden, true);
    assert.deepEqual(ui.revoked, ['blob:1']);
});

test('interior conflicts are shown and cleared when parameters change', async () => {
    const ui = createInterface();
    const segments = [[{ x: 1, y: 2 }, { x: 2, y: 3 }]];
    const pending = ui.context.exportStep();
    ui.builds[0].reject(new ui.context.StepInteriorError(segments));
    await pending;
    assert.match(ui.element('step_export_status').textContent, /intrudes into the inner profile/);
    assert.equal(ui.element('step_export_status').classList.contains('step-export-error'), true);
    assert.equal(vm.runInContext('profile3d.conflictSegments.length', ui.context), 1);
    ui.input('wall_thickness');
    assert.equal(ui.element('step_export_status').classList.contains('step-export-error'), false);
    assert.equal(vm.runInContext('profile3d.conflictSegments.length', ui.context), 0);
});

test('STEP button remains visible and requires a valid positive wall thickness', () => {
    const ui = createInterface();
    const button = ui.element('export_step_btn');
    const field = ui.element('wall_thickness');
    for (const [value, valid, disabled] of [[0, true, true], [5, true, false],
        [-1, false, true], [NaN, true, true], [0, true, true]]) {
        field.valueAsNumber = value;
        field.validity.valid = valid;
        ui.context.updateStepExportControls();
        assert.equal(button.hidden, false);
        assert.equal(button.disabled, disabled);
        assert.equal(ui.element('step_export_help').classList.contains('step-export-error'), disabled);
        assert.match(ui.element('step_export_help').textContent,
            disabled ? /thickness greater than zero/ : /ready for STEP export/);
    }
});

test('invalid flange holes disable and block STEP export until corrected', async () => {
    const ui = createInterface();
    vm.runInContext("hornData.flangeHoleError = 'invalid holes'; updateStepExportControls()", ui.context);
    assert.equal(ui.element('export_step_btn').disabled, true);
    await ui.context.exportStep();
    assert.equal(ui.builds.length, 0);
    assert.match(ui.element('step_export_status').textContent, /Correct the flange holes/);
    vm.runInContext('delete hornData.flangeHoleError; updateStepExportControls()', ui.context);
    assert.equal(ui.element('export_step_btn').disabled, false);
});

test('a detected wall crossing disables STEP until the wall is corrected', async () => {
    const ui = createInterface();
    vm.runInContext('hornData.wallCrossingAngle = 30; updateStepExportControls()', ui.context);
    assert.equal(ui.element('export_step_btn').disabled, true);
    assert.match(ui.element('step_export_help').textContent, /wall intersects itself in the 30° section/);
    await ui.context.exportStep();
    assert.equal(ui.builds.length, 0);
    assert.match(ui.element('step_export_status').textContent, /wall intersects itself in the 30° section/);
    vm.runInContext("currentLanguage = 'fr'; updateStepExportControls()", ui.context);
    assert.match(ui.element('step_export_help').textContent, /paroi se croise dans la coupe à 30°/);
    vm.runInContext('hornData.wallCrossingAngle = null; updateStepExportControls()', ui.context);
    assert.equal(ui.element('export_step_btn').disabled, false);
});

test('STEP help identifies missing profiles and calculations in progress', () => {
    const ui = createInterface();
    vm.runInContext('hornData = null; updateStepExportControls()', ui.context);
    assert.match(ui.element('step_export_help').textContent, /valid profile/);
    vm.runInContext('calculationPending = true; updateStepExportControls()', ui.context);
    assert.match(ui.element('step_export_help').textContent, /calculation to finish/);
    assert.equal(ui.element('step_export_help').classList.contains('step-export-error'), false);
});

test('viewer displays errors and clears them after a valid calculation', () => {
    const ui = createInterface();
    ui.context.showStatus('Les trous touchent la gorge ou se chevauchent : modifiez le perçage ou la gorge. Aperçu sans trous ; export STEP désactivé.', 'error');
    assert.equal(ui.element('viewer_error').hidden, false);
    assert.match(ui.element('viewer_error').textContent, /Preview without holes; STEP export disabled/);
    ui.context.showStatus('OK', 'success');
    assert.equal(ui.element('viewer_error').hidden, true);
});

test('viewer keeps the hole warning when an unrelated success is reported', () => {
    const ui = createInterface();
    vm.runInContext("hornData.flangeHoleError = 'Dimensions ou rotation des trous invalides.'", ui.context);
    ui.context.showStatus('Export complete', 'success');
    assert.equal(ui.element('viewer_error').hidden, false);
    assert.match(ui.element('viewer_error').textContent, /Preview without holes; STEP export disabled/);
});

for (const change of ['wall_thickness', 'config_form', 'resetForm', 'clearResults']) {
    test(`STEP generation discards the old model after ${change}`, async () => {
        const ui = createInterface();
        const pending = ui.context.exportStep();
        if (change.endsWith('Form') || change === 'clearResults') ui.context[change]();
        else ui.input(change);
        ui.builds[0].progress('Old generation progress');
        assert.equal(ui.element('step_export_status').hidden, true);
        ui.builds[0].resolve({ blob: {} });
        await pending;
        assert.equal(ui.element('download_step_link').hidden, true);
        assert.equal(ui.element('download_step_link').href, undefined);
        assert.match(ui.element('step_export_status').textContent, /Parameters changed/);
        vm.runInContext("calculateHorn();", ui.context);
        ui.element('wall_thickness').valueAsNumber = 5;
        const retry = ui.context.exportStep();
        ui.builds[1].resolve({ blob: {} });
        await retry;
        assert.equal(ui.element('download_step_link').hidden, false);
    });
}
