/**
 * Export - Gestion des exports de données
 */

async function exportStep() {
    const field = document.getElementById('wall_thickness');
    if (stepExportBusy) return;
    if (!hornData || hornData.flangeHoleError || Number.isFinite(hornData.wallCrossingAngle) ||
        calculationPending || !field.validity.valid || !Number.isFinite(field.valueAsNumber) ||
        field.valueAsNumber <= 0) {
        setStepStatus('❌ Attendez un profil valide et entrez une épaisseur supérieure à zéro.', 'error');
        return;
    }
    stepExportBusy = true;
    setStepStatus('');
    const revision = stepExportRevision;
    updateStepExportControls();
    try {
        const thickness = HornCalculator.units(currentUnit).toMm(field.valueAsNumber);
        const mesh = StepExporter.snapshot(hornData, thickness);
        const filename = `horn_3d_${hornData.params.f_co}Hz_${Date.now()}.step`;
        const { blob } = await StepExporter.build(mesh, message => {
            if (revision === stepExportRevision) setStepStatus(message);
        });
        if (revision !== stepExportRevision) {
            setStepStatus('⚠️ Les paramètres ont changé pendant la génération. Relancez l’export STEP.');
            return;
        }
        stepDownloadUrl = URL.createObjectURL(blob);
        const link = document.getElementById('download_step_link');
        link.href = stepDownloadUrl;
        link.download = filename;
        link.hidden = false;
        setStepStatus('✅ STEP prêt : un seul solide. Cliquez sur le lien de téléchargement.');
    } catch (error) {
        if (revision !== stepExportRevision) {
            setStepStatus('⚠️ Les paramètres ont changé pendant la génération. Relancez l’export STEP.');
            return;
        }
        if (error instanceof StepInteriorError) {
            profile3d.conflictSegments = error.segments;
            profile3d.requestDraw();
            drawProfile();
        }
        setStepStatus(`❌ Export STEP impossible : ${error.message || String(error)}`, 'error');
        console.error(error);
    } finally {
        stepExportBusy = false;
        updateStepExportControls();
    }
}

function exportHasCrossings(selected) {
    const points = selected.profile.concat(selected.roll);
    const segments = [];
    for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        segments.push({ a, b, index: i, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x),
            minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y) });
    }
    segments.sort((a, b) => a.minX - b.minX);
    const cross = (x1, y1, x2, y2) => x1 * y2 - y1 * x2;
    const join = selected.roll.length ? points[points.length - 1] : null;
    const tolerance = 1e-8 * Math.max(1, ...points.map(p => Math.max(Math.abs(p.x), Math.abs(p.y))));
    for (let i = 0; i < segments.length; i++) {
        const a = segments[i];
        for (let j = i + 1; j < segments.length && segments[j].minX <= a.maxX; j++) {
            const b = segments[j];
            if (Math.abs(a.index - b.index) <= 1 || a.maxY < b.minY || b.maxY < a.minY) continue;
            const rx = a.b.x - a.a.x, ry = a.b.y - a.a.y;
            const sx = b.b.x - b.a.x, sy = b.b.y - b.a.y;
            const denominator = cross(rx, ry, sx, sy);
            if (!denominator) continue;
            const dx = b.a.x - a.a.x, dy = b.a.y - a.a.y;
            const t = cross(dx, dy, sx, sy) / denominator;
            const u = cross(dx, dy, rx, ry) / denominator;
            if (t <= 0 || t >= 1 || u <= 0 || u >= 1) continue;
            const x = a.a.x + t * rx, y = a.a.y + t * ry;
            if (join && (a.index === points.length - 2 || b.index === points.length - 2) &&
                Math.hypot(x - join.x, y - join.y) <= tolerance) continue;
            return true;
        }
    }
    return false;
}

function validateGeometrySections(points, geometry, rollPoints = []) {
    // Include all selectable cuts, mesh-resolution cut angles and throat corners.
    const angles = new Set([0, 90, 45,
        ...Array.from({ length: 91 }, (_, angle) => angle),
        ...Array.from({ length: 13 }, (_, index) => index * 7.5)]);
    if (geometry.params.throatShape === 'rectangle') {
        angles.add(Math.atan2(geometry.params.throatHeight, geometry.params.throatWidth) * 180 / Math.PI);
    }
    for (const angle of angles) {
        const plane = angle * Math.PI / 180;
        if (exportHasCrossings({
            profile: points.map(point => geometry.project(point, plane)),
            roll: rollPoints.map(point => geometry.project(point, plane))
        })) {
            throw new RangeError(`La géométrie non circulaire se croise à ${Number(angle.toFixed(2))}° : réduisez la compression horizontale/verticale ou le repli.`);
        }
    }
}

function exportShapeSuffix() {
    const params = hornData.exportCalculator.params;
    if (hornData.geometry) return `_${params.mouthShape}${params.transitionVariant === 'controlled' ? '_controlled' : ''}${params.driverExit ? '_driver' : ''}_${HornCalculator.sectionIdentifier(params)}`;
    if (params.driverExit) return '_driver';
    return params.sectionAngle ? `_${HornCalculator.sectionIdentifier(params)}` : '';
}

function exportShapeDescription() {
    const params = hornData.exportCalculator.params;
    const driver = hornData.exportCalculator.metadata.driverExit;
    const adapter = driver ? tr(
        ` Départ compensé expérimental : ${driver.name}, θ=${driver.halfAngle}°. Profil JMLC aval conservé en place. Z, S, h et repli : références 2007 ; aucun gain acoustique démontré.`,
        ` Experimental compensated throat: ${driver.name}, θ=${driver.halfAngle}°. Downstream JMLC profile unchanged in place. Z, S, h and fold: 2007 references; no demonstrated acoustic benefit.`) : '';
    if (!hornData.geometry) {
        return tr(`Coupe ${params.sectionAngle}° ; profil identique à tous les angles par symétrie circulaire.`,
            `${params.sectionAngle}° section; profile identical at every angle by circular symmetry.`) + adapter;
    }
    const plane = params.sectionPlane === 'custom' ? `${params.sectionAngle}°`
        : params.sectionPlane === 'horizontal' ? tr('horizontale', 'horizontal')
        : params.sectionPlane === 'vertical' ? tr('verticale', 'vertical') : tr('diagonale à 45°', 'diagonal at 45°');
    const details = params.mouthShape === 'iwata'
        ? `${tr('ratio hauteur/largeur', 'height/width ratio')} ${params.iwataRatio}%`
        : params.mouthShape === 'rectangle'
            ? `${tr('expansions horizontale/verticale', 'horizontal/vertical expansion')} ${params.horizontalExpansion}% / ${params.verticalExpansion}%`
            : tr('bouche symétrique', 'symmetric mouth');
    const throat = params.throatShape === 'rectangle'
        ? tr('gorge rectangulaire', 'rectangular throat') : tr('gorge ronde', 'round throat');
    const model = params.transitionVariant === 'controlled'
        ? tr(', transition contrôlée C2 expérimentale ; aucun gain acoustique démontré',
            ', experimental controlled C2 transition; no demonstrated acoustic benefit')
        : params.throatShape === 'rectangle' && params.mouthShape === 'rectangle'
        ? params.geometryModel === 'directional'
            ? tr(', profils directionnels expérimentaux', ', experimental directional profiles')
            : tr(', interpolation des deux axes', ', two-axis interpolation')
        : '';
    return tr(`Forme ${params.mouthShape} approximative, ${throat}, coupe ${plane}, ${details}${model}. S et h : calculs de référence interpolés. Non validé pour fabrication.`,
        `Approximate ${params.mouthShape} shape, ${throat}, ${plane} section, ${details}${model}. S and h: interpolated reference calculations. Not validated for manufacturing.`) + adapter;
}

/**
 * Exporte les données dans le format spécifié
 */
function exportData(format = 'txt') {
    if (!hornData) {
        showStatus('❌ Aucune donnée à exporter : vérifiez les paramètres.', 'error');
        return;
    }

    try {
        const calculator = hornData.exportCalculator;
        const count = getExportCount();
        let content = '';
        let filename = '';
        let mimeType = '';

        if (format === 'txt') {
            content = calculator.exportAsText(currentUnit, count, currentLanguage);
            filename = `horn_acoustique${exportShapeSuffix()}_${Date.now()}.txt`;
            mimeType = 'text/plain;charset=utf-8';
        } else if (format === 'csv') {
            content = calculator.exportAsCSV(currentUnit, count);
            filename = `horn_acoustique${exportShapeSuffix()}_${Date.now()}.csv`;
            mimeType = 'text/csv;charset=utf-8';
        }

        // Créer et télécharger le fichier
        const blob = new Blob([content], { type: mimeType });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = filename;
        link.click();

        showStatus(`✅ Fichier "${filename}" téléchargé avec succès!`, 'success');

    } catch (error) {
        showStatus(`❌ Erreur d'export: ${error.message}`, 'error');
        console.error(error);
    }
}

/**
 * Exporte les données au format DXF (pour tour CNC)
 * Format simplifié pour compatibilité
 */
function exportAsDXF() {
    if (!hornData) {
        showStatus('❌ Aucune donnée à exporter!', 'error');
        return;
    }

    try {
        const selected = hornData.exportCalculator.getExportPoints(getExportCount());
        const points = selected.profile.concat(selected.roll);
        const units = HornCalculator.units(currentUnit);
        
        // En-têtes DXF minimal
        let dxf = `${hornData.geometry || hornData.exportCalculator.params.sectionAngle || hornData.exportCalculator.metadata.driverExit ? `999\n${exportShapeDescription()}\n` : ''}0
SECTION
2
HEADER
9
$ACADVER
1
AC1015
9
$INSUNITS
70
${currentUnit === 'in' ? 1 : 4}
0
ENDSEC
0
SECTION
2
ENTITIES
`;

        // Dessiner le profil supérieur
        dxf += `0\nLWPOLYLINE\n8\nProfile\n90\n${points.length}\n70\n0\n`;
        points.forEach(point => {
            dxf += `10\n${units.fromMm(point.x)}\n20\n${units.fromMm(point.y)}\n`;
        });

        // Dessiner le profil inférieur (symétrique)
        dxf += `0\nLWPOLYLINE\n8\nProfile_Mirror\n90\n${points.length}\n70\n0\n`;
        points.slice().reverse().forEach(point => {
            dxf += `10\n${units.fromMm(point.x)}\n20\n${units.fromMm(-point.y)}\n`;
        });

        // Fin du fichier
        dxf += `0
ENDSEC
0
EOF`;

        // Télécharger
        const blob = new Blob([dxf], { type: 'application/dxf' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `horn_acoustique${exportShapeSuffix()}_${Date.now()}.dxf`;
        link.click();

        showStatus('✅ Fichier DXF exporté avec succès!', 'success');

    } catch (error) {
        showStatus(`❌ Erreur d'export DXF: ${error.message}`, 'error');
        console.error(error);
    }
}

/**
 * Exporte les données au format SVG
 */
function exportAsSVG() {
    if (!hornData) {
        showStatus('❌ Aucune donnée à exporter!', 'error');
        return;
    }

    try {
        const selected = hornData.exportCalculator.getExportPoints(getExportCount());
        const points = selected.profile.concat(selected.roll);
        const units = HornCalculator.units(currentUnit);
        const { minX, maxX, maxY, minY } = hornData.exportCalculator.metadata;

        // Paramètres SVG
        const margin = 50;
        const scale = 1; // 1:1 scale
        const maxAbsY = Math.max(Math.abs(minY), Math.abs(maxY));
        const width = (maxX - minX) * scale + 2 * margin;
        const height = 2 * maxAbsY * scale + 2 * margin;
        const centerY = height / 2;

        let svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${units.fromMm(width)}${units.label}" height="${units.fromMm(height)}${units.label}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
  ${hornData.geometry || hornData.exportCalculator.params.sectionAngle || hornData.exportCalculator.metadata.driverExit ? `<desc>${exportShapeDescription().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</desc>` : ''}
  <defs>
    <style>
      .profile { fill: none; stroke: #667eea; stroke-width: 1; }
      .fill { fill: rgba(102, 126, 234, 0.1); stroke: #667eea; stroke-width: 1; }
      .axis { stroke: #999; stroke-width: 0.5; }
      .text { font-size: 12px; fill: #333; }
    </style>
  </defs>
  
  <!-- Axes -->
  <line class="axis" x1="${margin}" y1="${centerY}" x2="${width - margin}" y2="${centerY}"/>
  <line class="axis" x1="${margin}" y1="${margin}" x2="${margin}" y2="${height - margin}"/>
  
  <!-- Labels axes -->
  <text class="text" x="${width - margin - 10}" y="${height - margin + 20}">X (${units.label})</text>
  <text class="text" x="${margin - 20}" y="${margin - 10}">Y (${units.label})</text>
  
  <!-- Profil supérieur -->
  <polyline class="profile" points="`;

        points.forEach(point => {
            const x = margin + (point.x - minX) * scale;
            const y = centerY - point.y * scale;
            svg += `${x},${y} `;
        });

        svg += `" />
  
  <!-- Profil inférieur (symétrique) -->
  <polyline class="profile" points="`;

        points.forEach(point => {
            const x = margin + (point.x - minX) * scale;
            const y = centerY + point.y * scale;
            svg += `${x},${y} `;
        });

        svg += `" />
  
  <!-- Zone de remplissage -->
  <path class="fill" d="`;

        // Profil supérieur
        points.forEach((point, idx) => {
            const x = margin + (point.x - minX) * scale;
            const y = centerY - point.y * scale;
            svg += idx === 0 ? `M ${x},${y} ` : `L ${x},${y} `;
        });

        // Profil inférieur (inversion)
        points.slice().reverse().forEach(point => {
            const x = margin + (point.x - minX) * scale;
            const y = centerY + point.y * scale;
            svg += `L ${x},${y} `;
        });

        svg += `Z" />
  
  <!-- Titre -->
  <text class="text" x="${width / 2}" y="${margin - 20}" text-anchor="middle" font-weight="bold" font-size="16">
    ${tr('Profil de horn acoustique', 'Acoustic horn profile')}
  </text>
  <text class="text" x="${width / 2}" y="${margin}" text-anchor="middle" font-size="12">
    f_co = ${hornData.params.f_co} Hz | ${tr('D_gorge', 'D_throat')} = ${units.fromMm(hornData.params.d_throat).toFixed(units.lengthDigits)} ${units.label}
  </text>
</svg>`;

        // Télécharger
        const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `horn_acoustique${exportShapeSuffix()}_${Date.now()}.svg`;
        link.click();

        showStatus('✅ Fichier SVG exporté avec succès!', 'success');

    } catch (error) {
        showStatus(`❌ Erreur d'export SVG: ${error.message}`, 'error');
        console.error(error);
    }
}

/**
 * Copie les données XY dans le presse-papiers
 */
function copyToClipboard() {
    if (!hornData) {
        showStatus('❌ Aucune donnée à copier!', 'error');
        return;
    }

    try {
        const calculator = hornData.exportCalculator;
        const content = calculator.exportAsText(currentUnit, getExportCount(), currentLanguage);
        
        navigator.clipboard.writeText(content).then(() => {
            showStatus('✅ Données copiées dans le presse-papiers!', 'success');
        }).catch(err => {
            showStatus('❌ Erreur de copie: ' + err.message, 'error');
        });

    } catch (error) {
        showStatus(`❌ Erreur: ${error.message}`, 'error');
        console.error(error);
    }
}

/**
 * Imprime le rapport
 */
function printReport() {
    if (!hornData) {
        showStatus('❌ Aucune donnée à imprimer!', 'error');
        return;
    }

    try {
        const calculator = hornData.exportCalculator;
        const { params, metadata } = calculator;
        const selected = calculator.getExportPoints(getExportCount());
        const points = selected.profile;
        const units = HornCalculator.units(currentUnit);
        const total = calculator.results.length + (calculator.roll ? calculator.roll.points.length : 0);
        const digits = !hornData.geometry && params.throatAngleDegrees === undefined && !calculator.roll &&
            selected.profile.length + selected.roll.length === total ? units.lengthDigits : 9;
        const length = value => units.fromMm(value).toFixed(digits);
        const area = value => units.areaFromMm(value).toFixed(units.areaDigits);

        let printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <title>${tr('Rapport de horn acoustique', 'Acoustic horn report')}</title>
            <style>
                body { font-family: Arial, sans-serif; margin: 20px; }
                h1 { color: #667eea; }
                table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
                th { background: #667eea; color: white; }
                @media print { body { margin: 0; } }
            </style>
        </head>
        <body>
            <h1>${tr('Rapport de horn acoustique JMLC', 'JMLC acoustic horn report')}</h1>
            <p>${tr('Généré le', 'Generated on')}: ${new Date().toLocaleString(currentLanguage === 'en' ? 'en-US' : 'fr-FR')}</p>
            ${hornData.geometry || params.sectionAngle || metadata.driverExit ? `<p>${exportShapeDescription()}</p>` : ''}
            
            <h2>${tr("Paramètres d'entrée", 'Input parameters')}</h2>
            <table>
                <tr><th>${tr('Paramètre', 'Parameter')}</th><th>${tr('Valeur', 'Value')}</th></tr>
                <tr><td>${tr('Vitesse du son', 'Speed of sound')}</td><td>${params.c} m/s</td></tr>
                <tr><td>${tr('Fréquence de coupure', 'Cutoff frequency')}</td><td>${params.f_co} Hz</td></tr>
                <tr><td>${params.throatShape === 'rectangle' ? tr('Gorge largeur / hauteur', 'Throat width / height') : tr('Diamètre gorge', 'Throat diameter')}</td><td>${params.throatShape === 'rectangle' ? `${length(params.throatWidth)} / ${length(params.throatHeight)}` : length(params.d_throat)} ${units.label}</td></tr>
                <tr><td>${tr('Modèle de calcul', 'Calculation model')}</td><td>JMLC 2007</td></tr>
                <tr><td>${tr('Facteur de horn (T)', 'Horn factor (T)')}</td><td>${metadata.effectiveT.toFixed(6)}</td></tr>
                <tr><td>${tr('Angle moteur (front initial)', 'Driver angle (initial wavefront)')}</td><td>${metadata.throatAngleDegrees.toFixed(2)}°</td></tr>
                <tr><td>${tr('Tangente du premier segment', 'First segment tangent')}${metadata.verticalAxis ? ' H / V' : ''}</td><td>${((metadata.driverExit ? metadata.actualInitialTangent : metadata.initialTangent) * 180 / Math.PI).toFixed(2)}°${metadata.verticalAxis ? ` / ${((metadata.verticalAxis.driverExit ? metadata.verticalAxis.actualInitialTangent : metadata.verticalAxis.initialTangent) * 180 / Math.PI).toFixed(2)}°` : ''}</td></tr>
                ${metadata.driverExit ? `<tr><td>${tr('Départ compensé', 'Compensated throat')}</td><td>${metadata.driverExit.name}: ${metadata.driverExit.value}° (${metadata.driverExit.convention}); θ=${metadata.driverExit.halfAngle.toFixed(2)}°. ${metadata.driverExit.source ? `${tr('Source', 'Source')}: ${metadata.driverExit.source}. ${tr('Valeur publiée', 'Reported value')}: ${metadata.driverExit.reported}. ${metadata.driverExit.confidence === 'forum' ? tr('Forum : non vérifié.', 'Forum: unverified.') : ''}` : tr('Saisie manuelle.', 'Manual entry.')} ${tr('Convention appliquée choisie par l’utilisateur.', 'Applied convention selected by the user.')}</td></tr>` : ''}
                <tr><td>${tr('Forme bouche (F)', 'Mouth shape (F)')}</td><td>${hornData.geometry ? `${params.mouthShape} (${tr('facteur de référence H', 'horizontal reference factor')} F=${params.F.toFixed(4)})` : params.F.toFixed(4)}</td></tr>
                <tr><td>${tr('Longueur de référence', 'Reference length')}</td><td>${length(params.L_max)} ${units.label}</td></tr>
            </table>
            
            <h2>${tr('Résultats calculés', 'Calculated results')}</h2>
            <table>
                <tr><th>${tr('Paramètre', 'Parameter')}</th><th>${tr('Valeur', 'Value')}</th></tr>
                <tr><td>${tr('Surface de gorge', 'Throat area')}</td><td>${area(metadata.S_throat)} ${units.areaLabel}</td></tr>
                <tr><td>${tr('Surface du front initial', 'Initial wavefront area')}</td><td>${area(metadata.initialWavefrontArea)} ${units.areaLabel}</td></tr>
                <tr><td>${tr('Coeff. Flare', 'Flare coefficient')}</td><td>${metadata.m.toFixed(4)}</td></tr>
                <tr><td>${tr('Rayon de courbure', 'Curvature radius')}${metadata.verticalAxis ? ' H / V' : ''}</td><td>${metadata.R === null ? tr('∞ (front plan)', '∞ (flat wavefront)') : `${length(metadata.R)} ${units.label}`}${metadata.verticalAxis ? ` / ${metadata.verticalAxis.R === null ? '∞' : `${length(metadata.verticalAxis.R)} ${units.label}`}` : ''}</td></tr>
                <tr><td>${tr('Rouleau', 'Roll')}</td><td>${calculator.roll ? tr('Fermé par un raccord arrondi', 'Closed with a rounded connection') : params.closeRoll ? tr('Raccord indisponible : profil ouvert', 'Connection unavailable: profile open') : tr('Non', 'No')}</td></tr>
                <tr><td>${tr('Dimension hors tout (Y)', 'Overall size (Y)')}</td><td>${length(2 * Math.max(Math.abs(metadata.minY), Math.abs(metadata.maxY)))} ${units.label}</td></tr>
                <tr><td>${tr('Longueur hors tout (X)', 'Overall length (X)')}</td><td>${length(metadata.maxX - metadata.minX)} ${units.label}</td></tr>
                <tr><td>${tr('Surface max', 'Maximum area')}${metadata.verticalAxis ? ' H / V' : ''}</td><td>${area(metadata.maxSurface)}${metadata.verticalAxis ? ` / ${area(metadata.verticalAxis.maxSurface)}` : ''} ${units.areaLabel}</td></tr>
                <tr><td>${tr('Points exportés', 'Exported points')}</td><td>${selected.profile.length + selected.roll.length}</td></tr>
                <tr><td>${tr('Points de profil calculés', 'Calculated profile points')}</td><td>${metadata.pointCount}</td></tr>
            </table>
            
            <h2>${tr('Données XY du profil', 'Profile XY data')}</h2>
            <table>
                <tr><th>z (${units.label})</th><th>S (${units.areaLabel})</th><th>h (${units.label})</th><th>x (${units.label})</th><th>y (${units.label})</th></tr>
        `;

        points.forEach(point => {
            printContent += `
                <tr>
                    <td>${length(point.z)}</td>
                    <td>${area(point.S)}</td>
                    <td>${length(point.h)}</td>
                    <td>${length(point.x)}</td>
                    <td>${length(point.y)}</td>
                </tr>
            `;
        });

        printContent += `
            </table>
        `;
        if (calculator.roll) {
            printContent += `<h2>${tr('Coordonnées XY du rouleau', 'Roll XY coordinates')}</h2><table><tr><th>x (${units.label})</th><th>y (${units.label})</th></tr>`;
            selected.roll.forEach(point => {
                printContent += `<tr><td>${length(point.x)}</td><td>${length(point.y)}</td></tr>`;
            });
            printContent += '</table>';
        }
        printContent += `
        </body>
        </html>
        `;

        const printWindow = window.open('', '_blank');
        printWindow.document.write(printContent);
        printWindow.document.close();
        setTimeout(() => printWindow.print(), 250);

        showStatus('✅ Rapport préparé pour impression!', 'success');

    } catch (error) {
        showStatus(`❌ Erreur: ${error.message}`, 'error');
        console.error(error);
    }
}
