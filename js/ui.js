/**
 * UI - Gestion de l'interface utilisateur et des onglets
 */

let hornData = null;
let chart = null;
let profileContext = null;
let currentUnit = 'mm';
let profile3d = null;
let calculationTimer = null;
let calculationPending = false;
let statusTimer = null;
let exportFollowMaximum = true;
let statusSource = '';
let rectangleRatioEdited = false;
let savedRollChoice = null;
let stepExportBusy = false;
let stepStatusSource = '';
let stepDownloadUrl = null;
let stepExportRevision = 0;

function setStepStatus(message, type = '') {
    stepStatusSource = message;
    const status = document.getElementById('step_export_status');
    status.textContent = localizeMessage(message);
    status.hidden = !message;
    status.classList.toggle('step-export-error', type === 'error');
    if (!message) {
        stepExportRevision++;
        if (profile3d?.conflictSegments?.length) {
            profile3d.conflictSegments = [];
            profile3d.requestDraw();
            if (hornData) drawProfile();
        }
        if (stepDownloadUrl) URL.revokeObjectURL(stepDownloadUrl);
        stepDownloadUrl = null;
        const link = document.getElementById('download_step_link');
        link.hidden = true;
        link.removeAttribute('href');
    }
}

function stepExportBlockReason() {
    const field = document.getElementById('wall_thickness');
    if (calculationPending) return 'Attendez la fin du calcul avant d’exporter le STEP.';
    if (!hornData) return 'Un profil valide est nécessaire pour exporter le STEP.';
    if (!field.validity.valid || !Number.isFinite(field.valueAsNumber) || field.valueAsNumber <= 0) {
        return 'Pour exporter un modèle STEP, choisissez une épaisseur de paroi supérieure à zéro.';
    }
    if (hornData.flangeHoleError) return 'Corrigez les trous de la flange avant d’exporter le STEP.';
    if (Number.isFinite(hornData.wallCrossingAngle)) {
        return `La paroi se croise dans la coupe à ${hornData.wallCrossingAngle}° : réduisez l’épaisseur, la compression ou le repli.`;
    }
    return '';
}

function updateStepExportControls() {
    const button = document.getElementById('export_step_btn');
    const help = document.getElementById('step_export_help');
    const reason = stepExportBlockReason();
    button.disabled = !!reason || stepExportBusy;
    help.textContent = stepExportBusy
        ? tr('Génération du STEP en cours.', 'STEP generation in progress.')
        : reason ? localizeMessage(reason) : tr('Le profil et l’épaisseur sont prêts pour l’export STEP.',
            'The profile and wall thickness are ready for STEP export.');
    help.classList.toggle('step-export-error', !!reason && !calculationPending && !stepExportBusy);
}

function updateExportControls() {
    updateStepExportControls();
    const field = document.getElementById('export_point_count');
    const info = document.getElementById('export_info');
    const count = field.valueAsNumber;
    const valid = !!hornData && !field.disabled && field.validity.valid && Number.isInteger(count);
    document.getElementById('export_btn').disabled = !valid;
    document.getElementById('export_csv_btn').disabled = !valid;
    if (!hornData || field.disabled) {
        info.textContent = '';
    } else if (!valid) {
        info.textContent = localizeMessage(`⚠️ Entrez un nombre entier entre ${field.min} et ${field.max}.`);
    } else {
        const crossed = (count < Number(field.max) || hornData.geometry) &&
            exportHasCrossings(hornData.exportCalculator.getExportPoints(count));
        info.textContent = crossed
            ? count < Number(field.max)
                ? tr(`⚠️ ${count} / ${field.max} points : le profil exporté se croise. Augmentez le nombre de points avant l’usinage.`,
                    `⚠️ ${count} / ${field.max} points: the exported profile crosses itself. Increase the point count before machining.`)
                : tr(`⚠️ ${count} / ${field.max} points : la coupe se croise. Modifiez les paramètres ; ne l’utilisez pas pour fabrication.`,
                    `⚠️ ${count} / ${field.max} points: the section crosses itself. Change the parameters; do not manufacture it.`)
            : localizeMessage(`✓ ${count} / ${field.max} points prêts à exporter`);
    }
}

function getExportCount() {
    const field = document.getElementById('export_point_count');
    if (!hornData || field.disabled || !field.validity.valid || !Number.isInteger(field.valueAsNumber)) {
        throw new Error('Choisissez un nombre de points valide et attendez la fin du calcul.');
    }
    return field.valueAsNumber;
}

function setExportMaximum() {
    const field = document.getElementById('export_point_count');
    const slider = document.getElementById('export_point_slider');
    const calculator = hornData.exportCalculator;
    const maximum = calculator.results.length + (calculator.roll ? calculator.roll.points.length : 0);
    field.max = maximum;
    field.min = Math.min(20, maximum);
    slider.max = field.max;
    slider.min = field.min;
    if (exportFollowMaximum || field.valueAsNumber > maximum) {
        field.value = maximum;
        exportFollowMaximum = true;
    }
    field.disabled = false;
    slider.disabled = false;
    if (field.validity.valid) slider.value = field.value;
    updateExportControls();
}

function driverExitInput() {
    const preset = document.getElementById('driver_preset').value;
    return preset === 'none' ? null : {
        preset, value: document.getElementById('driver_exit_angle').valueAsNumber,
        convention: document.getElementById('driver_exit_convention').value
    };
}

function updateDriverExitSettings(fill = false) {
    const id = document.getElementById('driver_preset').value;
    const enabled = id !== 'none';
    const preset = DriverExit.presets.find(item => item.id === id);
    document.getElementById('driver_exit_settings').hidden = !enabled;
    for (const field of ['driver_exit_angle', 'driver_exit_convention']) {
        document.getElementById(field).disabled = !enabled;
    }
    if (fill && enabled) {
        document.getElementById('driver_exit_angle').value = preset ? preset.value === null ? '' : preset.value : 10;
        document.getElementById('driver_exit_convention').value = preset ? preset.convention : 'half';
        if (preset?.diameter) {
            document.getElementById('diameter_throat').value = HornCalculator.units(currentUnit).fromMm(preset.diameter);
        }
    }
    const info = document.getElementById('driver_exit_info');
    if (!enabled) {
        info.textContent = '';
        return;
    }
    const resolved = DriverExit.resolve(driverExitInput());
    info.textContent = resolved.success
        ? `θ = ${resolved.settings.halfAngle.toFixed(2)}° ; 2θ = ${(2 * resolved.settings.halfAngle).toFixed(2)}°.`
        : localizeMessage(resolved.message);
    if (preset?.value === null) {
        info.textContent += tr(' Valeur publiée ambiguë : saisissez un angle numérique vérifié.',
            ' Ambiguous reported value: enter a verified numeric angle.');
    }
    const enteredAngle = document.getElementById('driver_exit_angle').valueAsNumber;
    if (preset && (((preset.value !== null || Number.isFinite(enteredAngle)) && preset.value !== enteredAngle) ||
        (preset.convention && preset.convention !== document.getElementById('driver_exit_convention').value))) {
        info.textContent += tr(' Valeur ou convention modifiée manuellement.', ' Value or convention overridden manually.');
    }
    if (preset?.diameter && (document.querySelector('input[name="throat_shape"]:checked').value !== 'round' ||
        Math.abs(getHornParams().d_throat - preset.diameter) > 1e-6)) {
        info.textContent += tr(` Attention : sortie ronde de ${preset.diameter} mm ; vérifiez votre gorge.`,
            ` Warning: ${preset.diameter} mm round exit; check your throat.`);
    }
}

function getHornParams() {
    const units = HornCalculator.units(currentUnit);
    const mouthShape = document.querySelector('input[name="mouth_shape"]:checked').value;
    const throatShape = document.querySelector('input[name="throat_shape"]:checked').value;
    const throatWidth = units.toMm(parseFloat(document.getElementById('width_throat').value));
    const throatHeight = units.toMm(parseFloat(document.getElementById('height_throat').value));
    return {
        c: parseFloat(document.getElementById('speed_sound').value),
        f_co: parseFloat(document.getElementById('freq_cutoff').value),
        d_throat: throatShape === 'round'
            ? units.toMm(parseFloat(document.getElementById('diameter_throat').value)) : throatWidth,
        T: parseFloat(document.getElementById('horn_type').value),
        F: Math.PI,
        mouthShape,
        throatShape,
        throatWidth,
        throatHeight,
        driverExit: driverExitInput(),
        horizontalExpansion: Number(document.getElementById('horizontal_expansion').value),
        verticalExpansion: Number(document.getElementById('vertical_expansion').value),
        iwataRatio: Number(document.getElementById('iwata_ratio').value),
        transitionVariant: document.getElementById('shape_variant').disabled
            ? 'current' : document.getElementById('shape_variant').value,
        geometryModel: document.getElementById('geometry_model').disabled
            ? 'axis' : document.getElementById('geometry_model').value,
        sectionPlane: document.getElementById('section_plane').value,
        sectionAngle: document.getElementById('section_angle').valueAsNumber,
        L_max: units.toMm(parseFloat(document.getElementById('max_length').value)),
        planarThroat: document.getElementById('flange_enabled').checked,
        flangeThickness: document.getElementById('flange_enabled').checked
            ? units.toMm(document.getElementById('flange_thickness').valueAsNumber) : 0,
        turnAngleDegrees: parseFloat(document.getElementById('turn_angle').value),
        closeRoll: document.querySelector('input[name="close_roll"]:checked').value === 'yes',
        throatAngleDegrees: parseFloat(document.getElementById('throat_angle').value)
    };
}

function updateMouthShapeSettings() {
    const shape = document.querySelector('input[name="mouth_shape"]:checked').value;
    const rectangularThroat = document.querySelector('input[name="throat_shape"]:checked').value === 'rectangle';
    const rectangle = shape === 'rectangle';
    const iwata = shape === 'iwata';
    document.querySelectorAll('input[name="mouth_shape"]').forEach(input => {
        input.parentElement.classList.toggle('selected', input.checked);
    });
    document.getElementById('rectangle_settings').hidden = !rectangle;
    document.getElementById('iwata_settings').hidden = !iwata;
    const noncircular = shape !== 'pi' || rectangularThroat;
    const variant = document.getElementById('shape_variant');
    variant.disabled = !noncircular;
    document.getElementById('shape_variant_settings').hidden = !noncircular;
    const legacyJoining = rectangle && rectangularThroat && variant.value !== 'controlled';
    document.getElementById('geometry_model_settings').hidden = !legacyJoining;
    document.getElementById('geometry_model').disabled = !legacyJoining;
    document.getElementById('geometry_note').hidden = shape === 'pi' && !rectangularThroat;
    document.getElementById('round_throat_settings').hidden = rectangularThroat;
    document.getElementById('rect_throat_settings').hidden = !rectangularThroat;
    document.getElementById('diameter_throat').disabled = rectangularThroat;
    for (const id of ['width_throat', 'height_throat']) {
        document.getElementById(id).disabled = !rectangularThroat;
    }
    for (const id of ['horizontal_expansion', 'vertical_expansion', 'rectangle_ratio']) {
        document.getElementById(id).disabled = !rectangle;
    }
    document.getElementById('iwata_ratio').disabled = !iwata;
    const closeRoll = document.querySelector('input[name="close_roll"][value="yes"]');
    const controlled = noncircular && variant.value === 'controlled';
    const disableRoll = rectangularThroat || controlled;
    if (disableRoll && !closeRoll.disabled) {
        savedRollChoice = closeRoll.checked;
        document.querySelector('input[name="close_roll"][value="no"]').checked = true;
    } else if (!disableRoll && closeRoll.disabled) {
        if (savedRollChoice) closeRoll.checked = true;
        savedRollChoice = null;
    }
    closeRoll.disabled = disableRoll;
    document.getElementById('roll_dual_notice').hidden = !rectangularThroat;
    document.getElementById('roll_controlled_notice').hidden = !controlled || rectangularThroat;
    updateDriverExitSettings();
    updateFlangeSettings();
}

function updateFlangeSettings() {
    const enabled = document.getElementById('flange_enabled').checked;
    const rectangular = document.querySelector('input[name="throat_shape"]:checked').value === 'rectangle';
    const pattern = document.getElementById(rectangular ? 'bolt_rect_pattern' : 'bolt_pattern').value;
    const boltEnabled = enabled && pattern !== 'none';
    const boltCustom = boltEnabled && !rectangular && pattern === 'custom';
    const boltRect = boltEnabled && rectangular;
    const twoHoles = document.getElementById('bolt_rect_count').value === '2';
    const axisPair = document.getElementById('bolt_axis_pair').value;
    document.getElementById('flange_settings').hidden = !enabled;
    document.getElementById('flange_export_warning').hidden = !enabled;
    document.getElementById('flange_round_settings').hidden = rectangular;
    document.getElementById('flange_rect_settings').hidden = !rectangular;
    document.getElementById('flange_diameter').disabled = !enabled || rectangular;
    document.getElementById('flange_width').disabled = !enabled || !rectangular;
    document.getElementById('flange_height').disabled = !enabled || !rectangular;
    document.getElementById('flange_thickness').disabled = !enabled;
    document.getElementById('bolt_round_pattern_settings').hidden = rectangular;
    document.getElementById('bolt_rect_pattern_settings').hidden = !rectangular;
    document.getElementById('bolt_pattern').disabled = !enabled || rectangular;
    document.getElementById('bolt_rect_pattern').disabled = !enabled || !rectangular;
    document.getElementById('bolt_settings').hidden = !boltEnabled;
    document.getElementById('bolt_custom_settings').hidden = !boltCustom;
    document.getElementById('bolt_circle').disabled = !boltCustom;
    document.getElementById('bolt_count').disabled = !boltCustom;
    document.getElementById('bolt_axis_settings').hidden = !boltRect;
    document.getElementById('bolt_rect_count').disabled = !boltRect;
    const axisPairEnabled = boltRect && twoHoles && pattern === 'axes';
    const cornerPairEnabled = boltRect && twoHoles && pattern === 'corners';
    document.getElementById('bolt_axis_pair_settings').hidden = !axisPairEnabled;
    document.getElementById('bolt_axis_pair').disabled = !axisPairEnabled;
    document.getElementById('bolt_corner_pair_settings').hidden = !cornerPairEnabled;
    document.getElementById('bolt_corner_pair').disabled = !cornerPairEnabled;
    document.getElementById('bolt_offset_x').disabled = !boltRect || (axisPairEnabled && axisPair === 'vertical');
    document.getElementById('bolt_offset_y').disabled = !boltRect || (axisPairEnabled && axisPair === 'horizontal');
    document.getElementById('bolt_diameter').disabled = !boltEnabled;
    document.getElementById('bolt_rotation_settings').hidden = rectangular;
    document.getElementById('bolt_rotation').disabled = !boltEnabled || rectangular;
    document.getElementById('bolt_rotation_value').textContent = document.getElementById('bolt_rotation').value;
}

function updateShapeWarning() {
    const warning = document.getElementById('shape_warning');
    const crossings = hornData && hornData.crossingPlanes;
    warning.hidden = !crossings || !crossings.length;
    if (warning.hidden) {
        warning.textContent = '';
        return;
    }
    const planes = crossings.map(plane => plane === 'horizontal' ? tr('horizontale', 'horizontal')
        : plane === 'vertical' ? tr('verticale', 'vertical')
        : plane === 'diagonal' ? tr('diagonale', 'diagonal') : `${hornData.params.sectionAngle}°`).join(', ');
    warning.textContent = tr(`⚠️ La coupe ${planes} se croise. Modifiez les paramètres ; ne fabriquez pas cette géométrie.`,
        `⚠️ The ${planes} section crosses itself. Change the parameters; do not manufacture this geometry.`);
}

function changeLengthUnit(unit) {
    if (unit === currentUnit) return;
    const oldUnits = HornCalculator.units(currentUnit);
    const newUnits = HornCalculator.units(unit);
    for (const [id, min, max] of [['diameter_throat', 0.01, 500], ['width_throat', 0.01, 500],
        ['height_throat', 0.01, 500], ['max_length', 0.01, 20000],
        ['flange_diameter', 0.01, 20000], ['flange_width', 0.01, 20000],
        ['flange_height', 0.01, 20000], ['flange_thickness', 0.01, 20000],
        ['bolt_diameter', 0.01, 100], ['bolt_circle', 0.01, 20000],
        ['bolt_offset_x', 0.01, 20000], ['bolt_offset_y', 0.01, 20000]]) {
        const field = document.getElementById(id);
        const value = field.value === '' ? null : oldUnits.toMm(Number(field.value));
        field.min = newUnits.fromMm(min);
        field.max = newUnits.fromMm(max);
        if (value !== null) field.value = newUnits.fromMm(value);
    }
    currentUnit = unit;
    updateDriverExitSettings();
    const wallField = document.getElementById('wall_thickness');
    if (wallField.value !== '') wallField.value = newUnits.fromMm(oldUnits.toMm(Number(wallField.value)));
    document.querySelectorAll('.length-unit').forEach(el => { el.textContent = newUnits.label; });
    document.querySelectorAll('.area-unit').forEach(el => { el.textContent = newUnits.areaLabel; });
    updateThroatWarning();
    if (hornData) {
        displayResults();
        drawProfile();
    }
}

function updateThroatWarning() {
    const warning = document.getElementById('throat_warning');
    const throatFields = document.querySelector('input[name="throat_shape"]:checked').value === 'round'
        ? ['diameter_throat'] : ['width_throat', 'height_throat'];
    const fields = ['speed_sound', 'freq_cutoff', ...throatFields, 'max_length', 'throat_angle']
        .map(id => document.getElementById(id));
    if (fields.some(field => !field.value || !field.validity.valid)) {
        warning.hidden = true;
        warning.textContent = '';
        return;
    }

    const initials = HornCalculator.axisParameters(getHornParams()).map(params => new HornCalculator(params).calculateInitialParams());
    const tooLarge = initials.some(initial => !Number.isFinite(initial.initialTangent) || initial.initialTangent >= Math.PI / 2);
    warning.hidden = !tooLarge;
    warning.textContent = tooLarge
        ? tr('⚠️ La gorge est trop grande pour cette fréquence et ces paramètres : réduisez ses dimensions ou la fréquence. Cette limite est mathématique, pas un critère acoustique.',
            '⚠️ The throat is too large for this frequency and these parameters: reduce its dimensions or the frequency. This is a mathematical limit, not an acoustic criterion.')
        : '';
}

/**
 * Affiche un message de statut
 */
function showStatus(message, type = 'success') {
    const el = document.getElementById('status_message');
    clearTimeout(statusTimer);
    statusSource = message;
    el.textContent = localizeMessage(message);
    el.className = `status-message ${type}`;
    updateViewerError(type === 'error' ? message : '');
    
    if (type !== 'error') {
        statusTimer = setTimeout(() => {
            el.className = 'status-message';
        }, 5000);
    }
}

function updateViewerError(message = '') {
    const viewerError = document.getElementById('viewer_error');
    const text = hornData?.flangeHoleError
        ? `⚠️ ${hornData.flangeHoleError} Aperçu sans trous ; export STEP désactivé.` : message;
    viewerError.hidden = !text;
    viewerError.textContent = localizeMessage(text);
}

/**
 * Calcule la corne acoustique
 */
function calculateHorn() {
    calculationPending = false;
    clearResults();
    updateShapeWarning();
    const rollWarning = document.getElementById('roll_warning');
    rollWarning.hidden = true;
    rollWarning.textContent = '';
    try {
        // Récupérer les paramètres
        const params = getHornParams();
        const { c, f_co, d_throat, L_max, turnAngleDegrees, throatAngleDegrees } = params;

        // Validation
        if (!Number.isFinite(c) || c < 320 || c > 360) {
            showStatus('⚠️ La vitesse du son doit être entre 320 et 360 m/s', 'error');
            return;
        }
        if (!Number.isFinite(f_co) || f_co < 20 || f_co > 20000) {
            showStatus('⚠️ La fréquence de coupure doit être entre 20 et 20 000 Hz', 'error');
            return;
        }
        const units = HornCalculator.units(currentUnit);
        const bounds = (min, max) => `${Number(units.fromMm(min).toPrecision(10))} et ${Number(units.fromMm(max).toPrecision(10))} ${units.label}`;
        const throatFields = params.throatShape === 'round' ? ['diameter_throat'] : ['width_throat', 'height_throat'];
        if (!Number.isFinite(d_throat) || throatFields.some(id => {
            const field = document.getElementById(id);
            return field.value === '' || !field.validity.valid || !Number.isFinite(field.valueAsNumber);
        })) {
            showStatus(tr(`⚠️ Les dimensions de la gorge doivent être entre ${bounds(0.01, 500)}`,
                `⚠️ Throat dimensions must be between ${bounds(0.01, 500)}`), 'error');
            return;
        }
        if (!Number.isFinite(L_max) || !document.getElementById('max_length').validity.valid) {
            showStatus(`⚠️ La longueur de référence doit être entre ${bounds(0.01, 20000)}`, 'error');
            return;
        }
        if (!Number.isFinite(turnAngleDegrees) ||         turnAngleDegrees < 45 || turnAngleDegrees > 360) {
            showStatus('⚠️ L’angle de repli doit être entre 45 et 360°', 'error');
            return;
        }
        if (params.sectionPlane === 'custom' &&
            (!Number.isFinite(params.sectionAngle) || params.sectionAngle < 0 || params.sectionAngle > 90)) {
            showStatus(tr('⚠️ L’angle de coupe doit être entre 0 et 90°.',
                '⚠️ The section angle must be between 0 and 90°.'), 'error');
            return;
        }
        if (!Number.isFinite(throatAngleDegrees) || throatAngleDegrees < 0 || throatAngleDegrees > 40) {
            showStatus('⚠️ L’angle moteur doit être entre 0 et 40°.', 'error');
            return;
        }
        const shapeFields = params.mouthShape === 'rectangle'
            ? ['horizontal_expansion', 'vertical_expansion', ...(rectangleRatioEdited ? ['rectangle_ratio'] : [])]
            : params.mouthShape === 'iwata' ? ['iwata_ratio'] : [];
        if (shapeFields.some(id => {
            const field = document.getElementById(id);
            return field.value === '' || !field.validity.valid || !Number.isFinite(field.valueAsNumber);
        })) {
            showStatus(tr('⚠️ Vérifiez les proportions de la bouche et leurs limites.',
                '⚠️ Check the mouth proportions and their limits.'), 'error');
            return;
        }
        if (document.getElementById('flange_enabled').checked) {
            const flangeFields = params.throatShape === 'round'
                ? ['flange_diameter', 'flange_thickness']
                : ['flange_width', 'flange_height', 'flange_thickness'];
            const rectangular = params.throatShape === 'rectangle';
            const pattern = document.getElementById(rectangular ? 'bolt_rect_pattern' : 'bolt_pattern').value;
            if (pattern !== 'none') flangeFields.push('bolt_diameter', ...(rectangular
                ? ['bolt_offset_x', 'bolt_offset_y'].filter(id => !document.getElementById(id).disabled)
                : ['bolt_rotation']));
            if (!rectangular && pattern === 'custom' &&
                ['bolt_circle', 'bolt_count'].some(id => {
                    const field = document.getElementById(id);
                    return field.value === '' || !field.validity.valid || !Number.isFinite(field.valueAsNumber);
                })) {
                showStatus(tr('⚠️ Vérifiez le diamètre du cercle et le nombre entier de trous (1 à 100).',
                    '⚠️ Check the bolt circle diameter and whole number of holes (1 to 100).'), 'error');
                return;
            }
            if (flangeFields.some(id => {
                const field = document.getElementById(id);
                return field.value === '' || !field.validity.valid || !Number.isFinite(field.valueAsNumber);
            })) {
                showStatus(tr('⚠️ Vérifiez les dimensions de la flange.', '⚠️ Check the flange dimensions.'), 'error');
                return;
            }
        }

        // Créer le calculateur
        const axes = HornCalculator.axisParameters(params).map(axis => new HornCalculator(axis));
        const calculator = axes[0];

        // Lancer le calcul
        const result = calculator.calculate();

        if (result.success) {
            if (axes.length === 2) {
                const verticalResult = axes[1].calculate();
                if (!verticalResult.success) {
                    showStatus(`❌ ${tr('Axe vertical', 'Vertical axis')}: ${verticalResult.message}`, 'error');
                    return;
                }
                calculator.metadata.verticalAxis = axes[1].metadata;
            }
            hornData = {
                calculator: calculator,
                params: calculator.params,
                metadata: calculator.metadata,
                points: calculator.results,
                referencePoints: calculator.results,
                referenceRoll: calculator.roll,
                axisMetadata: axes.length === 2 ? axes.map(axis => axis.metadata) : null
            };
            if (shapeFields.length || params.mouthShape === '4' || axes.length === 2) {
                hornData.referencePoints = axes.length === 2
                    ? DualHornGeometry.pairAxes(calculator.results, axes[1].results) : calculator.results;
                hornData.geometry = params.transitionVariant === 'controlled'
                    ? new ControlledHornGeometry(hornData.referencePoints, params) : axes.length === 2
                    ? params.geometryModel === 'directional'
                        ? new DirectionalHornGeometry(hornData.referencePoints, params)
                        : new DualHornGeometry(hornData.referencePoints, params)
                    : new HornGeometry(hornData.referencePoints, params);
                if (params.mouthShape === 'rectangle') {
                    let mouth = hornData.geometry.section(hornData.geometry.mouthPoint);
                    if (rectangleRatioEdited) {
                        const desired = document.getElementById('rectangle_ratio').valueAsNumber / 100;
                        const expansion = params.verticalExpansion * desired / (mouth.vertical / mouth.horizontal);
                        if (!Number.isFinite(expansion) || expansion < 25 || expansion > 300) {
                            clearResults();
                            showStatus(tr('⚠️ Ce ratio nécessite une expansion verticale hors des limites de 25 à 300 %.',
                                '⚠️ This ratio requires vertical expansion outside the 25–300% limits.'), 'error');
                            return;
                        }
                        params.verticalExpansion = expansion;
                        for (const axis of axes) {
                            axis.params.verticalExpansion = expansion;
                            axis.metadata.verticalExpansion = expansion;
                        }
                        document.getElementById('vertical_expansion').value = expansion;
                        mouth = hornData.geometry.section(hornData.geometry.mouthPoint);
                    }
                    document.getElementById('rectangle_ratio').value = Number((100 * mouth.vertical / mouth.horizontal).toPrecision(10));
                    rectangleRatioEdited = false;
                }
                validateGeometrySections(hornData.referencePoints, hornData.geometry,
                    hornData.referenceRoll ? hornData.referenceRoll.points : []);
                const project = plane => ({
                    profile: hornData.referencePoints.map(point => hornData.geometry.project(point, plane)),
                    roll: hornData.referenceRoll
                        ? hornData.referenceRoll.points.map(point => hornData.geometry.project(point, plane)) : []
                });
                const horizontal = project('horizontal');
                const vertical = project('vertical');
                const diagonal = project('diagonal');
                hornData.crossingPlanes = [];
                if (exportHasCrossings(horizontal)) hornData.crossingPlanes.push('horizontal');
                if (exportHasCrossings(vertical)) hornData.crossingPlanes.push('vertical');
                if (exportHasCrossings(diagonal)) hornData.crossingPlanes.push('diagonal');
                hornData.baseCrossingPlanes = hornData.crossingPlanes.slice();
                const selected = params.sectionPlane === 'horizontal' ? horizontal
                    : params.sectionPlane === 'vertical' ? vertical
                        : params.sectionPlane === 'custom' ? project(params.sectionAngle * Math.PI / 180) : diagonal;
                if (params.sectionPlane === 'custom' && exportHasCrossings(selected)) hornData.crossingPlanes.push('custom');
                calculator.results = selected.profile;
                if (hornData.referenceRoll) {
                    calculator.roll = {
                        ...hornData.referenceRoll,
                        points: selected.roll
                    };
                }
                hornData.points = calculator.results;
                const projected = calculator.roll ? calculator.results.concat(calculator.roll.points) : calculator.results;
                calculator.metadata.minX = projected.reduce((min, point) => Math.min(min, point.x), Infinity);
                calculator.metadata.maxX = projected.reduce((max, point) => Math.max(max, point.x), -Infinity);
                calculator.metadata.minY = projected.reduce((min, point) => Math.min(min, point.y), Infinity);
                calculator.metadata.maxY = projected.reduce((max, point) => Math.max(max, point.y), -Infinity);
                updateShapeWarning();
            }
            if (document.getElementById('flange_enabled').checked) {
                const rectangular = params.throatShape === 'rectangle';
                const value = id => units.toMm(document.getElementById(id).valueAsNumber);
                const width = value(rectangular ? 'flange_width' : 'flange_diameter');
                const height = rectangular ? value('flange_height') : width;
                if (width <= (rectangular ? params.throatWidth : params.d_throat) ||
                    height <= (rectangular ? params.throatHeight : params.d_throat)) {
                    throw new RangeError(tr('La flange doit être plus grande que la gorge.',
                        'The flange must be larger than the throat.'));
                }
                const pattern = document.getElementById(rectangular ? 'bolt_rect_pattern' : 'bolt_pattern').value;
                const bolts = pattern === 'none' ? null : {
                    name: pattern, diameter: value('bolt_diameter'),
                    ...(rectangular ? {
                        offsetX: value('bolt_offset_x'), offsetY: value('bolt_offset_y'),
                        count: Number(document.getElementById('bolt_rect_count').value),
                        pair: document.getElementById(pattern === 'axes' ? 'bolt_axis_pair' : 'bolt_corner_pair').value
                    } : { rotation: document.getElementById('bolt_rotation').valueAsNumber }),
                    ...(!rectangular && pattern === 'custom' ? {
                        circle: value('bolt_circle'),
                        count: document.getElementById('bolt_count').valueAsNumber
                    } : {})
                };
                try {
                    hornData.flange = new MountingFlange(params.throatShape, width, height, value('flange_thickness'),
                        hornData.referencePoints, hornData.geometry, bolts);
                } catch (error) {
                    if (!(error instanceof FlangeHoleError)) throw error;
                    hornData.flange = new MountingFlange(params.throatShape, width, height, value('flange_thickness'),
                        hornData.referencePoints, hornData.geometry);
                    hornData.flangeHoleError = error.message;
                }
            }
            hornData.exportCalculator = createSectionCalculator(document.getElementById('export_angle').valueAsNumber);
            if (params.closeRoll && !calculator.roll) {
                rollWarning.textContent = tr('⚠️ Impossible de fermer l’extrémité sans intersection avec ces paramètres : le profil reste ouvert.',
                    '⚠️ The end cannot be closed without intersections with these parameters: the profile remains open.');
                rollWarning.hidden = false;
            }

            // Afficher les résultats
            displayResults();
            drawProfile3d();
            drawProfile();
            if (hornData.flangeHoleError) {
                showStatus(`⚠️ ${hornData.flangeHoleError} Aperçu sans trous ; export STEP désactivé.`, 'error');
            } else {
                showStatus(`✅ ${result.message}`, 'success');
            }
            
            setExportMaximum();
        } else {
            showStatus(`❌ Erreur: ${result.message}`, 'error');
        }

    } catch (error) {
        clearResults();
        updateShapeWarning();
        showStatus(`❌ Erreur de calcul: ${error.message}`, 'error');
        console.error(error);
    }
}

function drawProfile3d() {
    updateStepExportControls();
    const field = document.getElementById('wall_thickness');
    const warning = document.getElementById('wall_thickness_error');
    const thickness = HornCalculator.units(currentUnit).toMm(field.valueAsNumber);
    warning.hidden = field.validity.valid && Number.isFinite(thickness) && thickness >= 0;
    if (!warning.hidden) {
        warning.textContent = tr('Entrez une épaisseur de paroi supérieure ou égale à zéro.',
            'Enter a wall thickness greater than or equal to zero.');
        profile3d.clear();
        return;
    }
    if (!hornData) return;
    hornData.wallCrossingAngle = null;
    const points = hornData.referencePoints || hornData.points;
    const roll = hornData.geometry ? hornData.referenceRoll : hornData.calculator.roll;
    try {
        profile3d.setProfile(points, hornData.params.F, roll ? roll.points : [], hornData.geometry, hornData.flange, thickness);
    } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        profile3d.clear();
        warning.hidden = false;
        warning.textContent = localizeMessage(error.message);
        console.error(error);
        return;
    }
    if (hornData.geometry && thickness > 0) {
        hornData.wallCrossingAngle = profile3d.wallSectionCrossingAngle();
        if (hornData.wallCrossingAngle !== null) {
            warning.hidden = false;
            warning.textContent = tr(
                `La paroi se croise dans la coupe à ${hornData.wallCrossingAngle}°. Réduisez l’épaisseur, la compression ou le repli ; export STEP désactivé.`,
                `The wall intersects itself in the ${hornData.wallCrossingAngle}° section. Reduce the thickness, compression or fold; STEP export is disabled.`);
        }
    }
    updateStepExportControls();
    profile3d.requestDraw();
}

function sectionAtAngle(angle) {
    if (!Number.isInteger(angle) || angle < 0 || angle > 90) {
        throw new RangeError(tr('L’angle de coupe doit être entre 0 et 90°.',
            'The section angle must be between 0 and 90°.'));
    }
    return {
        sectionAngle: angle,
        sectionPlane: angle === 0 ? 'horizontal' : angle === 45 ? 'diagonal' : angle === 90 ? 'vertical' : 'custom'
    };
}

function createSectionCalculator(angle) {
    const section = sectionAtAngle(angle);
    const calculator = new HornCalculator({ ...hornData.params, ...section });
    const plane = section.sectionPlane === 'custom' ? angle * Math.PI / 180 : section.sectionPlane;
    const project = point => hornData.geometry ? hornData.geometry.project(point, plane) : point;
    calculator.results = hornData.geometry ? hornData.referencePoints.map(project) : hornData.referencePoints;
    calculator.roll = hornData.referenceRoll
        ? { ...hornData.referenceRoll, points: hornData.geometry
            ? hornData.referenceRoll.points.map(project) : hornData.referenceRoll.points }
        : null;
    const points = calculator.roll ? calculator.results.concat(calculator.roll.points) : calculator.results;
    calculator.metadata = { ...hornData.metadata, ...section };
    calculator.metadata.minX = points.reduce((min, point) => Math.min(min, point.x), Infinity);
    calculator.metadata.maxX = points.reduce((max, point) => Math.max(max, point.x), -Infinity);
    calculator.metadata.minY = points.reduce((min, point) => Math.min(min, point.y), Infinity);
    calculator.metadata.maxY = points.reduce((max, point) => Math.max(max, point.y), -Infinity);
    return calculator;
}

function updateViewSection() {
    if (!hornData || calculationPending) return;
    try {
        const calculator = createSectionCalculator(document.getElementById('section_angle').valueAsNumber);
        hornData.calculator = calculator;
        hornData.params = calculator.params;
        hornData.metadata = calculator.metadata;
        hornData.points = calculator.results;
        if (hornData.geometry) {
            hornData.crossingPlanes = hornData.baseCrossingPlanes.slice();
            if (calculator.params.sectionPlane === 'custom' &&
                exportHasCrossings({ profile: calculator.results, roll: calculator.roll ? calculator.roll.points : [] })) {
                hornData.crossingPlanes.push('custom');
            }
            updateShapeWarning();
        }
        displayResults();
        drawProfile();
    } catch (error) {
        clearResults();
        showStatus(`❌ Erreur de calcul: ${error.message}`, 'error');
        console.error(error);
    }
}

function updateExportSection() {
    if (!hornData || calculationPending) return;
    try {
        hornData.exportCalculator = createSectionCalculator(document.getElementById('export_angle').valueAsNumber);
        setExportMaximum();
    } catch (error) {
        clearResults();
        showStatus(`❌ Erreur de calcul: ${error.message}`, 'error');
        console.error(error);
    }
}

/**
 * Affiche les résultats dans les tableaux et graphiques
 */
function displayResults() {
    if (!hornData) return;

    const { metadata, points } = hornData;
    const axes = hornData.axisMetadata;
    const units = HornCalculator.units(currentUnit);
    const length = (value, digits = 1) => units.fromMm(value).toFixed(currentUnit === 'in' ? Math.max(digits, 4) : digits);
    const area = value => units.areaFromMm(value).toFixed(currentUnit === 'in' ? 4 : 0);
    const bounds = viewBounds();

    // Tableau des paramètres
    const paramsHTML = `
        <tr><td>${tr('Surface de gorge', 'Throat area')}</td><td>${area(metadata.S_throat)} ${units.areaLabel}</td></tr>
        <tr><td>${tr('Surface du front initial', 'Initial wavefront area')}</td><td>${area(metadata.initialWavefrontArea)} ${units.areaLabel}</td></tr>
        <tr><td>${tr('Coeff. Flare (m)', 'Flare coefficient (m)')}</td><td>${metadata.m.toFixed(4)}</td></tr>
        <tr><td>${tr('Modèle de calcul', 'Calculation model')}</td><td>JMLC 2007</td></tr>
        <tr><td>${tr('Facteur de horn (T)', 'Horn factor (T)')}</td><td>${metadata.effectiveT.toFixed(4)}</td></tr>
        <tr><td>${tr('Rayon de courbure', 'Curvature radius')}${axes ? ' H / V' : ''}</td><td>${(axes || [metadata]).map(axis => axis.R === null ? tr('∞ (front plan)', '∞ (flat wavefront)') : `${length(axis.R)} ${units.label}`).join(' / ')}</td></tr>
        <tr><td>${tr('Angle moteur (front initial)', 'Driver angle (initial wavefront)')}</td><td>${metadata.throatAngleDegrees.toFixed(2)}°</td></tr>
        <tr><td>${tr('Tangente du premier segment', 'First segment tangent')}${axes ? ' H / V' : ''}</td><td>${(axes || [metadata]).map(axis => `${((axis.driverExit ? axis.actualInitialTangent : axis.initialTangent) * 180 / Math.PI).toFixed(2)}°`).join(' / ')}</td></tr>
        ${metadata.driverExit ? `<tr><td>${tr('Départ compensé', 'Compensated throat')}</td><td>θ = ${metadata.driverExit.halfAngle.toFixed(2)}°</td></tr>` : ''}
        <tr><td>${tr('Repli atteint', 'Fold reached')}</td><td>${metadata.turnAngleDegrees.toFixed(0)}°</td></tr>
        ${hornData.calculator.roll ? `<tr><td>${tr('Rouleau', 'Roll')}</td><td>${tr('Fermé', 'Closed')}</td></tr>` : ''}
        <tr><td>${tr("Pas d'itération", 'Iteration step')}</td><td>${length(metadata.delta_z, currentUnit === 'in' ? 6 : 4)} ${units.label}</td></tr>
        <tr><td>${tr('Distance calculée (Z)', 'Calculated distance (Z)')}${axes ? ' H / V' : ''}</td><td>${(axes || [metadata]).map(axis => length(axis.maxLength)).join(' / ')} ${units.label}</td></tr>
        <tr><td>${tr('Dimension hors tout (Y)', 'Overall size (Y)')}</td><td>${length(2 * bounds.maxAbsY)} ${units.label}</td></tr>
        <tr><td>${tr('Longueur hors tout (X)', 'Overall length (X)')}</td><td>${length(bounds.maxX - bounds.minX)} ${units.label}</td></tr>
        <tr><td>${tr('Surface min', 'Minimum area')}</td><td>${area(metadata.minSurface)} ${units.areaLabel}</td></tr>
        <tr><td>${tr('Surface max', 'Maximum area')}${axes ? ' H / V' : ''}</td><td>${(axes || [metadata]).map(axis => area(axis.maxSurface)).join(' / ')} ${units.areaLabel}</td></tr>
        <tr><td>${tr('Nombre de points', 'Number of points')}</td><td>${metadata.pointCount}</td></tr>
    `;
    document.getElementById('params_table').innerHTML = paramsHTML;

    // Tableau des données
    if (document.getElementById('data_tab').classList.contains('active')) updateDataTable();

    // Graphique Chart.js
    if (document.getElementById('chart_tab').classList.contains('active')) updateChart();
    if (document.getElementById('directivity_tab').classList.contains('active')) updateDirectivity();
}

let directivityRotation = 0;
let directivityTimer = null;

function drawRotatingDirectivity() {
    const fold = directivityRotation % 180;
    const plane = fold > 90 ? 180 - fold : fold;
    drawDirectivity(document.getElementById('directivity_diagonal'), hornData,
        `${tr('Plan en rotation', 'Rotating plane')} : ${directivityRotation}°`, plane, directivityRotation);
}

function updateDirectivity() {
    if (!hornData) return;
    const horizontal = document.getElementById('directivity_horizontal');
    const vertical = document.getElementById('directivity_vertical');
    const aperture = drawDirectivity(horizontal, hornData, tr('Plan horizontal', 'Horizontal plane'));
    drawDirectivity(vertical, hornData, tr('Plan vertical', 'Vertical plane'), 90);
    drawPolarDirectivity(document.getElementById('polar_horizontal'), hornData,
        tr('Polaire horizontale', 'Horizontal polar plot'));
    drawPolarDirectivity(document.getElementById('polar_vertical'), hornData,
        tr('Polaire verticale', 'Vertical polar plot'), 90);
    drawRotatingDirectivity();
    if (!directivityTimer) {
        directivityTimer = setInterval(() => {
            if (!hornData || !document.getElementById('directivity_tab').classList.contains('active')) {
                clearInterval(directivityTimer);
                directivityTimer = null;
                return;
            }
            directivityRotation = (directivityRotation + 10) % 360;
            drawRotatingDirectivity();
        }, 1000);
    }
    const units = HornCalculator.units(currentUnit);
    document.getElementById('directivity_aperture').textContent =
        `${tr('Largeur équivalente', 'Equivalent width')} : ${aperture.width.toFixed(currentUnit === 'in' ? 4 : 2)} ${units.label}` +
        (hornData.geometry ? ` · ${tr('Hauteur équivalente', 'Equivalent height')} : ${aperture.height.toFixed(currentUnit === 'in' ? 4 : 2)} ${units.label}` : '');
}

/**
 * Met à jour le tableau des données
 */
function updateDataTable() {
    if (!hornData) return;

    const units = HornCalculator.units(currentUnit);
    const digits = hornData.params.throatAngleDegrees !== undefined || hornData.calculator.roll ? 9 : units.lengthDigits;
    const length = value => units.fromMm(value).toFixed(digits);
    const area = value => units.areaFromMm(value).toFixed(currentUnit === 'in' ? 6 : 0);
    let html = '';
    hornData.points.forEach((point, idx) => {
        html += `
            <tr>
                <td>${idx + 1}</td>
                <td>${length(point.z)}</td>
                <td>${area(point.S)}</td>
                <td>${length(point.h)}</td>
                <td>${length(point.x)}</td>
                <td>${length(point.y)}</td>
            </tr>
        `;
    });
    if (hornData.calculator.roll) {
        hornData.calculator.roll.points.forEach(point => {
            html += `<tr><td>${tr('Rouleau', 'Roll')}</td><td>—</td><td>—</td><td>—</td><td>${length(point.x)}</td><td>${length(point.y)}</td></tr>`;
        });
    }
    document.getElementById('data_table').innerHTML = html;
    filterDataTable();
}

function filterDataTable() {
    const searchTerm = document.getElementById('search_data').value.toLowerCase();
    document.querySelectorAll('#data_table tr').forEach(row => {
        row.style.display = row.textContent.toLowerCase().includes(searchTerm) ? '' : 'none';
    });
}

/**
 * Met à jour le graphique Chart.js
 */
function updateChart() {
    if (!hornData) return;

    const points = hornData.points;
    const units = HornCalculator.units(currentUnit);
    const data = {
        labels: points.map(p => units.fromMm(p.z).toFixed(currentUnit === 'in' ? 6 : 0)),
        datasets: [
            {
                label: `${tr('Coordonnée Y', 'Y coordinate')} (${units.label}) - ${tr('Profil', 'Profile')}`,
                data: points.map(p => units.fromMm(p.y)),
                borderColor: '#a5cf2d',
                backgroundColor: 'rgba(165, 207, 45, 0.1)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.4,
                yAxisID: 'y1',
                pointRadius: 2,
                pointHoverRadius: 5
            },
            {
                label: `${tr('Surface du front', 'Wavefront area')} (${units.areaLabel} × 0.01)`,
                data: points.map(p => units.areaFromMm(p.S) / 100),
                borderColor: '#d3dfbc',
                borderWidth: 2,
                borderDash: [5, 5],
                yAxisID: 'y2',
                type: 'line',
                pointRadius: 1,
                pointHoverRadius: 4
            }
        ]
    };

    const ctx = document.getElementById('hornChart').getContext('2d');
    if (chart) chart.destroy();

    chart = new Chart(ctx, {
        type: 'line',
        data: data,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        padding: 15,
                        color: '#eeeeeb',
                        font: { size: 12 }
                    }
                },
                title: {
                    display: true,
                    text: tr('Évolution du horn acoustique', 'Acoustic horn profile'),
                    color: '#eeeeeb',
                    font: { size: 14, weight: 'bold' }
                }
            },
            scales: {
                x: {
                    ticks: { color: '#a7ada5' },
                    grid: { color: '#343a34' },
                    title: {
                        display: true,
                        text: `${tr('Distance axiale Z', 'Axial distance Z')} (${units.label})`,
                        color: '#eeeeeb',
                        font: { weight: 'bold' }
                    }
                },
                y1: {
                    type: 'linear',
                    position: 'left',
                    grid: { color: '#343a34' },
                    title: {
                        display: true,
                        text: `${tr('Coordonnée Y', 'Y coordinate')} (${units.label})`,
                        color: '#a5cf2d',
                        font: { weight: 'bold' }
                    },
                    ticks: { color: '#a5cf2d' }
                },
                y2: {
                    type: 'linear',
                    position: 'right',
                    title: {
                        display: true,
                        text: `${tr('Surface', 'Area')} (${units.areaLabel} × 0.01)`,
                        color: '#d3dfbc',
                        font: { weight: 'bold' }
                    },
                    ticks: { color: '#d3dfbc' },
                    grid: { drawOnChartArea: false }
                }
            }
        }
    });
}

/**
 * Dessine le profil 2D de la corne
 */
function viewBounds() {
    const { minX, maxX, minY, maxY } = hornData.metadata;
    const flange = hornData.flange;
    const angle = hornData.params.sectionAngle * Math.PI / 180;
    return {
        minX: flange ? Math.min(minX, flange.x) : minX,
        maxX: flange ? Math.max(maxX, flange.x + flange.thickness) : maxX,
        maxAbsY: Math.max(Math.abs(minY), Math.abs(maxY), flange ? flange.section(angle).outer : 0)
    };
}

function drawFlangeRear() {
    const flange = hornData?.flange;
    const panel = document.getElementById('flange_rear_view');
    const canvas = document.getElementById('flangeRearCanvas');
    const ctx = canvas.getContext('2d');
    panel.hidden = !flange;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!flange) return;

    const cx = canvas.width / 2, cy = canvas.height / 2;
    const scale = Math.min((canvas.width - 40) / flange.width, (canvas.height - 40) / flange.height);
    ctx.fillStyle = '#b89e64';
    ctx.strokeStyle = '#f3d48b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (flange.shape === 'round') ctx.arc(cx, cy, flange.width * scale / 2, 0, 2 * Math.PI);
    else ctx.rect(cx - flange.width * scale / 2, cy - flange.height * scale / 2,
        flange.width * scale, flange.height * scale);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0c0e0d';
    ctx.strokeStyle = '#a5cf2d';
    ctx.beginPath();
    flange.start.forEach((point, index) => {
        const x = cx + point.z * scale, y = cy - point.y * scale;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#78d9e8';
    for (const hole of flange.holes) {
        ctx.beginPath();
        ctx.arc(cx + hole.z * scale, cy - hole.y * scale, hole.radius * scale, 0, 2 * Math.PI);
        ctx.fill();
        ctx.stroke();
    }
}

function drawFlangeLink(ctx, startX, startY, width, height) {
    const endX = width * 0.26 + 2;
    const endY = height * 0.8;
    const angle = Math.atan2(endY - startY, endX - startX);
    ctx.save();
    ctx.strokeStyle = '#f3d48b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.moveTo(endX - 9 * Math.cos(angle - Math.PI / 6), endY - 9 * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(endX, endY);
    ctx.lineTo(endX - 9 * Math.cos(angle + Math.PI / 6), endY - 9 * Math.sin(angle + Math.PI / 6));
    ctx.stroke();
    ctx.restore();
}

function drawThroatDimension(ctx, point, params, units, scale, profileLeft, minX, centerY) {
    const size = units.fromMm(2 * Math.abs(point.y)).toFixed(currentUnit === 'in' ? 4 : 2);
    const label = params.throatShape === 'round'
        ? tr('Diamètre de gorge', 'Throat diameter')
        : tr(`Gorge (coupe ${params.sectionAngle}°)`, `Throat (${params.sectionAngle}° section)`);
    const text = `${label} : ${size} ${units.label}`;
    const x = profileLeft + (point.x - minX) * scale;
    const y = centerY - Math.abs(point.y) * scale;
    ctx.save();
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const textWidth = ctx.measureText(text).width;
    ctx.fillStyle = '#0c0e0d';
    ctx.fillRect(10, 25, textWidth + 10, 22);
    ctx.fillStyle = '#eeeeeb';
    ctx.fillText(text, 15, 36);
    ctx.strokeStyle = '#eeeeeb';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(15 + textWidth / 2, 48);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.5, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
    return text;
}

function drawProfile() {
    if (!hornData) return;
    drawFlangeRear();

    const canvas = document.getElementById('profileCanvas');
    const ctx = canvas.getContext('2d');
    const points = hornData.calculator.roll
        ? hornData.points.concat(hornData.calculator.roll.points) : hornData.points;
    const hornPoints = hornData.flange
        ? hornData.flange.hornSection(hornData.points).concat(hornData.calculator.roll ? hornData.calculator.roll.points : [])
        : points;

    // Dimensions du canvas
    const width = canvas.width;
    const height = canvas.height;
    const left = hornData.flange ? 180 : 40;
    const right = width - 65;
    const top = 35;
    const bottom = height - 58;

    // Calculer les min/max pour l'échelle
    const bounds = viewBounds();
    const wall = profile3d.outerVertexStart !== null
        ? profile3d.wallSection(hornData.params.sectionAngle * Math.PI / 180) : [];
    let { minX, maxX, maxAbsY } = bounds;
    for (const segment of wall) {
        for (const point of segment) {
            minX = Math.min(minX, point.x);
            maxX = Math.max(maxX, point.x);
            maxAbsY = Math.max(maxAbsY, Math.abs(point.y));
        }
    }
    const overallLength = bounds.maxX - bounds.minX;
    const overallWidth = 2 * bounds.maxAbsY;
    const drawingLength = maxX - minX;
    const drawingWidth = 2 * maxAbsY;

    // Calculer les facteurs d'échelle
    const scaleX = (right - left) / (drawingLength || 1);
    const scaleY = (bottom - top) / (drawingWidth || 1);
    const scale = Math.min(scaleX, scaleY);
    const profileLeft = left + (right - left - drawingLength * scale) / 2;
    const dimensionLeft = profileLeft + (bounds.minX - minX) * scale;
    const dimensionRight = profileLeft + (bounds.maxX - minX) * scale;
    const centerY = (top + bottom) / 2;
    const profileTop = centerY - bounds.maxAbsY * scale;
    const profileBottom = centerY + bounds.maxAbsY * scale;

    // Nettoyer le canvas
    ctx.fillStyle = '#0c0e0d';
    ctx.fillRect(0, 0, width, height);

    // Axes
    ctx.strokeStyle = '#687066';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(left, centerY);
    ctx.lineTo(right, centerY);
    if (minX <= 0 && maxX >= 0) {
        const zeroX = profileLeft - minX * scale;
        ctx.moveTo(zeroX, top);
        ctx.lineTo(zeroX, bottom);
    }
    ctx.stroke();

    // Grille
    ctx.strokeStyle = '#343a34';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= 10; i++) {
        const y = top + (bottom - top) * i / 10;
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
    }

    // Dessiner le profil (moitié supérieure)
    ctx.strokeStyle = '#a5cf2d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    
    hornPoints.forEach((point, idx) => {
        const x = profileLeft + (point.x - minX) * scale;
        const y = centerY - point.y * scale;
        
        if (idx === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    ctx.stroke();

    // Dessiner la moitié inférieure (symétrique)
    ctx.strokeStyle = '#a5cf2d';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    
    hornPoints.forEach((point, idx) => {
        const x = profileLeft + (point.x - minX) * scale;
        const y = centerY + point.y * scale;
        
        if (idx === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });
    ctx.stroke();

    // Remplissage de la zone
    ctx.fillStyle = 'rgba(165, 207, 45, 0.1)';
    ctx.beginPath();
    points.forEach((point, idx) => {
        const x = profileLeft + (point.x - minX) * scale;
        const y = centerY - point.y * scale;
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    points.slice().reverse().forEach(point => {
        const x = profileLeft + (point.x - minX) * scale;
        const y = centerY + point.y * scale;
        ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fill();

    if (hornData.flange) {
        const flange = hornData.flange;
        const section = flange.section(hornData.params.sectionAngle * Math.PI / 180);
        const inner = flange.profileSection(hornData.points);
        const back = profileLeft + (flange.x - minX) * scale;
        const front = profileLeft + (flange.x + flange.thickness - minX) * scale;
        ctx.fillStyle = 'rgba(243, 212, 139, 0.3)';
        ctx.strokeStyle = '#f3d48b';
        ctx.lineWidth = 1.5;
        for (const sign of [-1, 1]) {
            ctx.beginPath();
            ctx.moveTo(back, centerY + sign * inner[0].y * scale);
            ctx.lineTo(back, centerY + sign * section.outer * scale);
            ctx.lineTo(front, centerY + sign * section.outer * scale);
            for (let i = inner.length - 1; i >= 0; i--) {
                ctx.lineTo(profileLeft + (inner[i].x - minX) * scale, centerY + sign * inner[i].y * scale);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
        if (flange.holes.length) {
            const angle = hornData.params.sectionAngle * Math.PI / 180;
            ctx.save();
            ctx.strokeStyle = '#78d9e8';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            for (const hole of flange.projectedHoles(angle)) {
                for (const edge of hole) {
                    ctx.moveTo(back, centerY - edge * scale);
                    ctx.lineTo(front, centerY - edge * scale);
                }
            }
            ctx.stroke();
            ctx.restore();
        }
    }

    // Dessiner la gorge (cercle de départ)
    if (points.length > 0 && !hornData.flange) {
        const firstPoint = points[0];
        const throatRadius = Math.abs(firstPoint.y);
        ctx.fillStyle = 'rgba(243, 212, 139, 0.15)';
        ctx.strokeStyle = '#f3d48b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const x = profileLeft + (firstPoint.x - minX) * scale;
        const y = centerY;
        ctx.arc(x, y, (throatRadius * scale) / 10, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.fill();
    }

    if (wall.length) {
        ctx.strokeStyle = '#ffb35c';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (const [a, b] of wall) {
            ctx.moveTo(profileLeft + (a.x - minX) * scale, centerY - a.y * scale);
            ctx.lineTo(profileLeft + (b.x - minX) * scale, centerY - b.y * scale);
        }
        ctx.stroke();
    }

    if (profile3d.conflictSegments?.length) {
        ctx.save();
        ctx.strokeStyle = '#ff4b4b';
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        for (const [a, b] of profile3d.conflictSegments) {
            for (const sign of [-1, 1]) {
                ctx.moveTo(profileLeft + (a.x - minX) * scale, centerY + sign * a.y * scale);
                ctx.lineTo(profileLeft + (b.x - minX) * scale, centerY + sign * b.y * scale);
            }
        }
        ctx.stroke();
        ctx.restore();
    }

    const dimensionY = height - 32;
    const dimensionX = width - 35;
    ctx.strokeStyle = '#d7dcd3';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(dimensionLeft, profileBottom + 5);
    ctx.lineTo(dimensionLeft, dimensionY + 5);
    ctx.moveTo(dimensionRight, profileBottom + 5);
    ctx.lineTo(dimensionRight, dimensionY + 5);
    ctx.moveTo(dimensionLeft, dimensionY);
    ctx.lineTo(dimensionRight, dimensionY);
    ctx.moveTo(dimensionRight + 5, profileTop);
    ctx.lineTo(dimensionX + 5, profileTop);
    ctx.moveTo(dimensionRight + 5, profileBottom);
    ctx.lineTo(dimensionX + 5, profileBottom);
    ctx.moveTo(dimensionX, profileTop);
    ctx.lineTo(dimensionX, profileBottom);
    ctx.stroke();

    const widthLabel = hornData.geometry
        ? (hornData.params.sectionPlane === 'horizontal' ? tr('Largeur', 'Width')
            : hornData.params.sectionPlane === 'vertical' ? tr('Hauteur', 'Height')
                : hornData.params.sectionPlane === 'custom' ? tr(`Coupe ${hornData.params.sectionAngle}°`, `${hornData.params.sectionAngle}° section`)
                    : tr('Diagonale', 'Diagonal'))
        : hornData.params.F === Math.PI ? tr('Diamètre', 'Diameter') : tr('Largeur', 'Width');
    const units = HornCalculator.units(currentUnit);
    const lengthText = `${tr('Longueur X', 'Length X')} : ${units.fromMm(overallLength).toFixed(currentUnit === 'in' ? 4 : 2)} ${units.label}`;
    const widthText = `${widthLabel} Y : ${units.fromMm(overallWidth).toFixed(currentUnit === 'in' ? 4 : 2)} ${units.label}`;
    ctx.fillStyle = '#eeeeeb';
    ctx.font = 'bold 14px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lengthText, (dimensionLeft + dimensionRight) / 2, height - 13);
    ctx.save();
    ctx.translate(width - 13, centerY);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(widthText, 0, 0);
    ctx.restore();
    if (hornData.flange) {
        const flange = hornData.flange;
        const outer = flange.section(hornData.params.sectionAngle * Math.PI / 180).outer;
        drawFlangeLink(ctx, profileLeft + (flange.x - minX) * scale, centerY + outer * scale, width, height);
    }
    const throatText = drawThroatDimension(ctx, points[0], hornData.params, units, scale, profileLeft, minX, centerY);
    canvas.setAttribute('aria-label', `${tr('Profil 2D', '2D profile')} : ${lengthText}, ${widthText}, ${throatText}`);
}

function clearResults() {
    hornData = null;
    updateStepExportControls();
    setStepStatus('');
    if (profile3d) profile3d.clear();
    document.getElementById('params_table').innerHTML = 
        `<tr><td colspan="2" style="text-align: center; color: #999;">${tr('Aucun profil valide', 'No valid profile')}</td></tr>`;
    document.getElementById('data_table').innerHTML = 
        `<tr><td colspan="6" style="text-align: center; color: #999;">${tr('Aucun profil valide', 'No valid profile')}</td></tr>`;

    if (chart) {
        chart.destroy();
        chart = null;
    }

    const canvas = document.getElementById('profileCanvas');
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    canvas.setAttribute('aria-label', tr('Profil 2D du horn', '2D horn profile'));
    drawFlangeRear();
    for (const id of ['directivity_horizontal', 'directivity_vertical', 'directivity_diagonal',
        'polar_horizontal', 'polar_vertical']) {
        const directivity = document.getElementById(id);
        directivity.getContext('2d').clearRect(0, 0, directivity.width, directivity.height);
        directivity.setAttribute('aria-label', tr('Aucun profil valide', 'No valid profile'));
    }
    document.getElementById('directivity_aperture').textContent = '';
    document.getElementById('export_btn').disabled = true;
    document.getElementById('export_csv_btn').disabled = true;
    document.getElementById('export_point_count').disabled = true;
    document.getElementById('export_point_slider').disabled = true;
    document.getElementById('export_info').textContent = '';
}

/**
 * Réinitialise le formulaire
 */
function resetForm() {
    clearTimeout(calculationTimer);
    calculationPending = false;
    rectangleRatioEdited = false;
    savedRollChoice = null;
    exportFollowMaximum = true;
    document.getElementById('config_form').reset();
    document.getElementById('section_plane').value = 'horizontal';
    document.getElementById('export_angle').value = 0;
    document.getElementById('export_angle_val').textContent = 0;
    updateSectionAngleFromPlane();
    document.querySelector(`input[name="length_unit"][value="${currentUnit}"]`).checked = true;
    const units = HornCalculator.units(currentUnit);
    
    document.getElementById('speed_sound').value = 344;
    document.getElementById('freq_cutoff').value = 340;
    document.getElementById('diameter_throat').value = units.fromMm(50.8);
    document.getElementById('width_throat').value = units.fromMm(50.8);
    document.getElementById('height_throat').value = units.fromMm(25.4);
    document.getElementById('flange_diameter').value = units.fromMm(100);
    document.getElementById('flange_width').value = units.fromMm(100);
    document.getElementById('flange_height').value = units.fromMm(75);
    document.getElementById('flange_thickness').value = units.fromMm(10);
    document.getElementById('bolt_circle').value = units.fromMm(76);
    document.getElementById('bolt_offset_x').value = units.fromMm(40);
    document.getElementById('bolt_offset_y').value = units.fromMm(30);
    document.getElementById('bolt_rect_count').value = '4';
    document.getElementById('bolt_axis_pair').value = 'horizontal';
    document.getElementById('bolt_corner_pair').value = 'positive';
    document.getElementById('bolt_diameter').value = units.fromMm(6.6);
    document.getElementById('wall_thickness').value = 0;
    document.getElementById('wall_thickness_error').hidden = true;
    setStepStatus('');
    document.getElementById('horn_type').value = '1';
    document.getElementById('throat_angle').value = 2;
    document.querySelector('input[name="mouth_shape"][value="pi"]').checked = true;
    updateMouthShapeSettings();
    updateReferenceLength();
    document.getElementById('turn_angle').value = 360;
    document.getElementById('turn_angle_val').textContent = 360;

    updateThroatWarning();
    calculateHorn();
}

/**
 * Gestion des onglets
 */
function updateSectionAngleFromPlane() {
    const plane = document.getElementById('section_plane').value;
    document.querySelector('#section_plane option[value="custom"]').hidden = plane !== 'custom';
    const angle = { horizontal: 0, diagonal: 45, vertical: 90 }[plane];
    if (angle !== undefined) {
        document.getElementById('section_angle').value = angle;
        document.getElementById('section_angle_val').textContent = angle;
    }
}

function refreshLanguage() {
    updateDriverExitSettings();
    updateThroatWarning();
    updateShapeWarning();
    const warning = document.getElementById('roll_warning');
    if (!warning.hidden) {
        warning.textContent = tr('⚠️ Impossible de fermer l’extrémité sans intersection avec ces paramètres : le profil reste ouvert.',
            '⚠️ The end cannot be closed without intersections with these parameters: the profile remains open.');
    }
    if (hornData) {
        displayResults();
        drawProfile3d();
        drawProfile();
    } else {
        clearResults();
    }
    updateExportControls();
    document.getElementById('status_message').textContent = localizeMessage(statusSource);
    if (!document.getElementById('viewer_error').hidden) updateViewerError(statusSource);
    document.getElementById('step_export_status').textContent = localizeMessage(stepStatusSource);
}

function updateReferenceLength() {
    const f_co = parseFloat(document.getElementById('freq_cutoff').value);
    if (!Number.isFinite(f_co) || f_co < 20 || f_co > 20000) return;
    const L_max = (11600 / Math.pow(2.275, Math.log(f_co / 20) / Math.log(2))) /
                  Math.pow(1.1375, Math.log(300 / 380) / Math.log(2));
    const lengthMm = L_max < 100 ? Number(L_max.toFixed(2)) : Math.round(L_max);
    document.getElementById('max_length').value = HornCalculator.units(currentUnit).fromMm(lengthMm);
}

document.addEventListener('DOMContentLoaded', () => {
    const driverSelect = document.getElementById('driver_preset');
    for (const preset of DriverExit.presets) {
        const option = document.createElement('option');
        option.value = preset.id;
        option.textContent = `${preset.name} — ${preset.reported}`;
        driverSelect.appendChild(option);
    }
    driverSelect.addEventListener('input', () => updateDriverExitSettings(true));
    for (const id of ['driver_exit_angle', 'driver_exit_convention']) {
        document.getElementById(id).addEventListener('input', () => updateDriverExitSettings());
    }
    profile3d = new HornProfile3D(document.getElementById('profile3dCanvas'));
    document.getElementById('export_point_count').addEventListener('input', event => {
        exportFollowMaximum = event.target.valueAsNumber === Number(event.target.max);
        if (event.target.validity.valid) document.getElementById('export_point_slider').value = event.target.value;
        updateExportControls();
    });
    document.getElementById('export_point_slider').addEventListener('input', event => {
        const field = document.getElementById('export_point_count');
        field.value = event.target.value;
        exportFollowMaximum = field.valueAsNumber === Number(field.max);
        updateExportControls();
    });
    document.getElementById('reset_3d').addEventListener('click', () => profile3d.resetView());
    document.getElementById('wall_thickness').addEventListener('input', () => {
        setStepStatus('');
        drawProfile3d();
        drawProfile();
    });
    document.getElementById('export_step_btn').addEventListener('click', exportStep);
    document.getElementById('flange_enabled').addEventListener('input', updateFlangeSettings);
    document.getElementById('bolt_pattern').addEventListener('input', event => {
        const pattern = MountingFlange.boltPatterns[event.target.value];
        if (pattern) document.getElementById('bolt_diameter').value =
            HornCalculator.units(currentUnit).fromMm(pattern.clearance);
        updateFlangeSettings();
    });
    document.getElementById('bolt_rect_pattern').addEventListener('input', updateFlangeSettings);
    document.getElementById('bolt_rect_count').addEventListener('input', updateFlangeSettings);
    document.getElementById('bolt_axis_pair').addEventListener('input', updateFlangeSettings);
    document.getElementById('bolt_corner_pair').addEventListener('input', updateFlangeSettings);
    document.getElementById('bolt_rotation').addEventListener('input', updateFlangeSettings);
    document.getElementById('section_plane').addEventListener('input', () => {
        updateSectionAngleFromPlane();
        updateViewSection();
    });
    document.getElementById('section_angle').addEventListener('input', event => {
        const angle = event.target.valueAsNumber;
        document.getElementById('section_angle_val').textContent = angle;
        document.getElementById('section_plane').value =
            angle === 0 ? 'horizontal' : angle === 45 ? 'diagonal' : angle === 90 ? 'vertical' : 'custom';
        updateSectionAngleFromPlane();
        updateViewSection();
    });
    document.getElementById('export_angle').addEventListener('input', event => {
        document.getElementById('export_angle_val').textContent = event.target.value;
        updateExportSection();
    });
    document.querySelectorAll('input[name="mouth_shape"], input[name="throat_shape"]').forEach(input => {
        input.addEventListener('input', updateMouthShapeSettings);
    });
    document.getElementById('shape_variant').addEventListener('input', updateMouthShapeSettings);
    document.querySelectorAll('input[name="length_unit"]').forEach(input => {
        input.addEventListener('input', () => changeLengthUnit(input.value));
    });
    document.getElementById('turn_angle').addEventListener('input', (e) => {
        document.getElementById('turn_angle_val').textContent = e.target.value;
    });
    document.getElementById('freq_cutoff').addEventListener('input', updateReferenceLength);
    document.getElementById('config_form').addEventListener('input', event => {
        calculationPending = true;
        setStepStatus('');
        updateStepExportControls();
        rectangleRatioEdited = event.target.id === 'rectangle_ratio';
        updateDriverExitSettings();
        updateThroatWarning();
        clearTimeout(calculationTimer);
        document.getElementById('export_btn').disabled = true;
        document.getElementById('export_csv_btn').disabled = true;
        document.getElementById('export_point_count').disabled = true;
        document.getElementById('export_point_slider').disabled = true;
        document.getElementById('export_info').textContent = '';
        showStatus('Mise à jour du profil…', 'info');
        calculationTimer = setTimeout(calculateHorn, 200);
    });
    document.getElementById('config_form').addEventListener('change', updateThroatWarning);

    // Event listeners pour les onglets
    document.querySelectorAll('.tab-button').forEach(button => {
        button.addEventListener('click', (e) => {
            const tabName = e.target.dataset.tab;
            
            // Désactiver tous les onglets
            document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
            
            // Activer l'onglet cliqué
            e.target.classList.add('active');
            document.getElementById(`${tabName}_tab`).classList.add('active');

            // Redessiner le profil si l'onglet profil est cliqué
            if (tabName === 'profile' && hornData) {
                setTimeout(() => drawProfile(), 100);
            }
            if (tabName === 'profile3d' && hornData) {
                drawProfile3d();
            }
            if (tabName === 'chart' && hornData) updateChart();
            if (tabName === 'data' && hornData) updateDataTable();
            if (tabName === 'directivity' && hornData) updateDirectivity();
        });
    });

    // Recherche dans les données
    document.getElementById('search_data').addEventListener('input', filterDataTable);

    // Initialiser les valeurs affichées
    document.getElementById('freq_cutoff').dispatchEvent(new Event('input'));
    updateMouthShapeSettings();
    calculateHorn();
});
