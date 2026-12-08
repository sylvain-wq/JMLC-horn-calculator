/**
 * Calculator Core - Moteur de calcul pour corne acoustique
 * Basé sur la calculatrice de J.M. Le Cléac'h (2007)
 */

class HornCalculator {
    static sectionIdentifier(params) {
        return params.sectionPlane === 'custom' ? `angle_${params.sectionAngle}` : params.sectionPlane;
    }

    static axisParameters(params) {
        if (params.throatShape !== 'rectangle') return [params];
        const { throatWidth, throatHeight } = params;
        if (!Number.isFinite(throatWidth) || !Number.isFinite(throatHeight) || throatWidth <= 0 || throatHeight <= 0) {
            throw new RangeError('Dimensions de gorge rectangulaire invalides.');
        }
        return [
            { ...params, d_throat: throatWidth, F: 4 * throatHeight / throatWidth, planarThroat: true },
            { ...params, d_throat: throatHeight, F: 4 * throatWidth / throatHeight, planarThroat: true }
        ];
    }

    static units(unit = 'mm') {
        if (unit !== 'mm' && unit !== 'in') {
            throw new Error(`Unité inconnue : ${unit}`);
        }
        const factor = unit === 'in' ? 25.4 : 1;
        return {
            label: unit,
            areaLabel: `${unit}²`,
            fromMm: value => value / factor,
            toMm: value => value * factor,
            areaFromMm: value => value / (factor * factor),
            lengthDigits: unit === 'in' ? 6 : 2,
            areaDigits: unit === 'in' ? 6 : 0
        };
    }

    constructor(params) {
        this.params = params;
        this.results = [];
        this.roll = null;
        this.metadata = {};
    }

    /**
     * Calcule les paramètres initiaux de la corne
     */
    calculateInitialParams() {
        const { c, f_co, d_throat, T, F, L_max, turnAngleDegrees, throatAngleDegrees = 2 } = this.params;
        const S_throat = F * Math.pow(d_throat / 2, 2);
        const m = 4 * Math.PI * f_co / c;
        const delta_z = turnAngleDegrees === undefined
            ? L_max / 4000
            : Math.min(1, Math.max(L_max / 4000, 1 / m));
        const h0 = d_throat / 2;
        const halfAngle = throatAngleDegrees * Math.PI / 360;
        const R = halfAngle === 0 ? null : h0 / Math.sin(halfAngle);
        // Rationalized spherical-cap height also handles a plane wavefront at 0 degrees.
        const capHeight = h0 * Math.tan(halfAngle / 2);
        const initialWavefrontArea = F * (h0 * h0 + capHeight * capHeight);
        const firstArea = this.calculateWavefrontArea(delta_z, initialWavefrontArea, m, T);
        const initialTangent = (this.calculateHalfLength(firstArea, F) -
            this.calculateHalfLength(initialWavefrontArea, F)) / delta_z;

        return {
            S_throat,
            delta_z,
            m,
            R,
            theta_0: 0,
            effectiveT: T,
            throatAngleDegrees,
            initialWavefrontArea,
            initialTangent
        };
    }

    /**
     * Calcule la surface du wavefront pour une distance z donnée
     * S(z) = S₀ × [cosh(mz/2000) + T×sinh(mz/2000)]²
     */
    calculateWavefrontArea(z, S_throat, m, T) {
        const exponent = (m * z) / 2000;
        const cosh_val = (Math.exp(exponent) + Math.exp(-exponent)) / 2;
        const sinh_val = (Math.exp(exponent) - Math.exp(-exponent)) / 2;
        const bracket = cosh_val + T * sinh_val;
        return S_throat * Math.pow(bracket, 2);
    }

    /**
     * Calcule la demi-largeur du profil
     * h = √(4S/F) / 2
     */
    calculateHalfLength(S, F) {
        return Math.sqrt(4 * S / F) / 2;
    }

    calculateRoll() {
        const points = this.results;
        const end = points[points.length - 1];
        const previous = points[points.length - 2];
        const targetAngle = end.angle - Math.PI;
        if (targetAngle < points[0].angle - 1e-10) return null;
        let index = 0;
        while (index < points.length - 2 && points[index + 1].angle < targetAngle) index++;
        const a = points[index];
        const b = points[index + 1];
        const fraction = Math.max(0, Math.min(1, (targetAngle - a.angle) / (b.angle - a.angle)));
        const join = { x: a.x + fraction * (b.x - a.x), y: a.y + fraction * (b.y - a.y) };
        const endLength = Math.hypot(end.x - previous.x, end.y - previous.y);
        const joinLength = Math.hypot(b.x - a.x, b.y - a.y);
        const chord = Math.hypot(join.x - end.x, join.y - end.y);
        if (!endLength || !joinLength || !Number.isFinite(chord) || chord < 1e-9) return null;

        const cross = (x1, y1, x2, y2) => x1 * y2 - y1 * x2;
        const tolerance = Math.max(1e-9, chord * 1e-9);
        // Start near a semicircle and shorten the Bézier handles if it crosses the existing profile.
        for (const factor of [2 / 3, 0.6, 0.55, 0.5, 0.45, 0.4]) {
            const handle = factor * chord;
            const c1 = { x: end.x + handle * (end.x - previous.x) / endLength,
                         y: end.y + handle * (end.y - previous.y) / endLength };
            const c2 = { x: join.x - handle * (b.x - a.x) / joinLength,
                         y: join.y - handle * (b.y - a.y) / joinLength };
            const roll = [];
            for (let i = 1; i <= 256; i++) {
                const t = i / 256;
                const s = 1 - t;
                const point = {
                    x: s * s * s * end.x + 3 * s * s * t * c1.x + 3 * s * t * t * c2.x + t * t * t * join.x,
                    y: s * s * s * end.y + 3 * s * s * t * c1.y + 3 * s * t * t * c2.y + t * t * t * join.y
                };
                if (!Number.isFinite(point.x) || !Number.isFinite(point.y) || point.y <= 0) break;
                roll.push(point);
            }
            if (roll.length !== 256) continue;

            let intersects = false;
            for (let i = 0; i < roll.length && !intersects; i++) {
                const p = i ? roll[i - 1] : end;
                const q = roll[i];
                const rx = q.x - p.x, ry = q.y - p.y;
                for (let j = 0; j < points.length - 1; j++) {
                    const u = points[j], v = points[j + 1];
                    if (Math.max(p.x, q.x) + tolerance < Math.min(u.x, v.x) ||
                        Math.min(p.x, q.x) - tolerance > Math.max(u.x, v.x) ||
                        Math.max(p.y, q.y) + tolerance < Math.min(u.y, v.y) ||
                        Math.min(p.y, q.y) - tolerance > Math.max(u.y, v.y)) continue;
                    const sx = v.x - u.x, sy = v.y - u.y;
                    const denominator = cross(rx, ry, sx, sy);
                    if (Math.abs(denominator) < 1e-14 * Math.hypot(rx, ry) * Math.hypot(sx, sy)) continue;
                    const ux = u.x - p.x, uy = u.y - p.y;
                    const t = cross(ux, uy, sx, sy) / denominator;
                    const s = cross(ux, uy, rx, ry) / denominator;
                    if (t < 0 || t > 1 || s < 0 || s > 1) continue;
                    const x = p.x + t * rx, y = p.y + t * ry;
                    if ((i === 0 && j === points.length - 2 && Math.hypot(x - end.x, y - end.y) <= tolerance) ||
                        (i === roll.length - 1 && j === index && Math.hypot(x - join.x, y - join.y) <= tolerance)) continue;
                    intersects = true;
                    break;
                }
            }
            if (!intersects) return { points: roll, joinIndex: index };
        }
        return null;
    }

    /**
     * Lance le calcul itératif complet
     */
    calculate() {
        const { F, turnAngleDegrees, throatAngleDegrees = 2 } = this.params;
        this.results = [];
        this.roll = null;
        this.metadata = {};
        let driverSettings = null;
        if (this.params.driverExit) {
            const resolved = DriverExit.resolve(this.params.driverExit);
            if (!resolved.success) return resolved;
            driverSettings = resolved.settings;
        }
        if (!Number.isFinite(throatAngleDegrees) || throatAngleDegrees < 0 || throatAngleDegrees > 40) {
            return { success: false, message: 'L’angle moteur doit être entre 0 et 40°.' };
        }
        if (this.params.flangeThickness !== undefined &&
            (!Number.isFinite(this.params.flangeThickness) || this.params.flangeThickness < 0)) {
            return { success: false, message: 'Dimensions de flange invalides.' };
        }
        const initial = this.calculateInitialParams();

        if (![initial.S_throat, initial.initialWavefrontArea, initial.delta_z, initial.m, initial.effectiveT,
            initial.initialTangent].every(Number.isFinite) ||
            initial.S_throat <= 0 || initial.initialWavefrontArea <= 0 || initial.delta_z <= 0 || initial.m <= 0 ||
            initial.effectiveT < 0 || initial.initialTangent < 0 || initial.initialTangent >= Math.PI / 2 ||
            (initial.R !== null && !Number.isFinite(initial.R)) ||
            !Number.isFinite(F) || F <= 0 || !Number.isFinite(this.params.d_throat) || this.params.d_throat <= 0) {
            return {
                success: false,
                message: 'Cette combinaison de paramètres ne permet pas de calculer le profil. Essayez de réduire le diamètre de gorge ou la fréquence.'
            };
        }
        this.metadata = {
            ...this.params,
            ...initial,
            model: 'JMLC2007',
            timestamp: new Date().toISOString(),
            pointCount: 0
        };
        if (!driverSettings && this.params.driverExit) this.metadata.driverExit = null;

        let x = 0;
        let y = 0;
        const flangeThickness = this.params.flangeThickness || 0;
        let targetAngle = turnAngleDegrees === undefined || flangeThickness > 0
            ? null : initial.theta_0 + turnAngleDegrees * Math.PI / 180;
        const maxIndex = turnAngleDegrees === undefined ? 4003 : 50000;
        let flangeEndX = null;
        let reachedTarget = false;

        for (let pointIndex = 0; pointIndex <= maxIndex; pointIndex++) {
            let z = pointIndex * initial.delta_z;
            let S = this.calculateWavefrontArea(z, initial.initialWavefrontArea, initial.m, initial.effectiveT);
            let h = this.calculateHalfLength(S, F);
            let angle;
            let dtheta;
            let peripheralLength = 0;

            if (pointIndex === 0) {
                angle = initial.theta_0;
                dtheta = 0;
                x = -flangeThickness;
                flangeEndX = x + flangeThickness;
                y = this.params.d_throat / 2;
            } else {
                const prev = this.results[pointIndex - 1];
                if (pointIndex === 1) {
                    peripheralLength = h - prev.h;
                } else if (pointIndex === 2) {
                    peripheralLength = h - prev.h - prev.peripheralLength;
                } else {
                    const earlier = this.results[pointIndex - 2];
                    const localRadius = 3 * prev.y - 3 * earlier.y + this.results[pointIndex - 3].y;
                    if (!(localRadius > 0) || !Number.isFinite(localRadius)) {
                        this.results = [];
                        return { success: false, message: 'Le profil 2007 atteint ou traverse l’axe. Modifiez les paramètres.' };
                    }
                    const extraArea = S - (2 * Math.sqrt(prev.S) - Math.sqrt(earlier.S)) ** 2;
                    // 2*pi*r in the workbook; 2*F*r is the homothetic noncircular adaptation.
                    peripheralLength = extraArea / (2 * F * localRadius);
                }
                dtheta = peripheralLength / initial.delta_z;
                angle = prev.angle + dtheta;
                x = prev.x + initial.delta_z * Math.cos(angle);
                y = prev.y + initial.delta_z * Math.sin(angle);
            }

            if (![S, h, x, y, angle, dtheta].every(Number.isFinite) || y <= 0) {
                this.results = [];
                return {
                    success: false,
                    message: 'Le profil dépasse les limites numériques du calcul. Réduisez la longueur ou modifiez les autres paramètres.'
                };
            }

            if (turnAngleDegrees !== undefined && flangeThickness > 0 && targetAngle === null && pointIndex > 0) {
                const prev = this.results[pointIndex - 1];
                if (x <= prev.x) {
                    this.results = [];
                    return { success: false,
                        message: 'La flange doit entourer la gorge et son profil sur toute son épaisseur.' };
                }
                if (x >= flangeEndX) {
                    const fraction = (flangeEndX - prev.x) / (x - prev.x);
                    const junctionAngle = prev.angle + fraction * (angle - prev.angle);
                    targetAngle = junctionAngle + turnAngleDegrees * Math.PI / 180;
                }
            }

            if (targetAngle !== null && pointIndex > 0 && angle >= targetAngle) {
                const prev = this.results[pointIndex - 1];
                const fraction = (targetAngle - prev.angle) / (angle - prev.angle);
                z = prev.z + fraction * (z - prev.z);
                S = this.calculateWavefrontArea(z, initial.initialWavefrontArea, initial.m, initial.effectiveT);
                h = this.calculateHalfLength(S, F);
                x = prev.x + fraction * (x - prev.x);
                y = prev.y + fraction * (y - prev.y);
                dtheta *= fraction;
                angle = targetAngle;
                reachedTarget = true;
            }

            this.results.push({
                index: pointIndex,
                z: z,
                S: S,
                h: h,
                x: x,
                y: y,
                angle: angle,
                dtheta: dtheta,
                peripheralLength
            });
            if (reachedTarget) break;
        }

        if (turnAngleDegrees !== undefined && !reachedTarget) {
            this.results = [];
            return {
                success: false,
                message: 'L’angle demandé n’a pas été atteint dans la limite de calcul. Modifiez les paramètres.'
            };
        }

        if (driverSettings) {
            const adapted = DriverExit.adapt(this.results, driverSettings);
            if (!adapted.success) {
                this.results = [];
                return adapted;
            }
            this.results = adapted.points;
            this.metadata.driverExit = adapted.metadata;
        }
        this.metadata.actualInitialTangent = Math.atan2(this.results[1].y - this.results[0].y,
            this.results[1].x - this.results[0].x);
        if (this.params.closeRoll) this.roll = this.calculateRoll();
        const geometry = this.roll ? this.results.concat(this.roll.points) : this.results;
        this.metadata.rollPointCount = this.roll ? this.roll.points.length : 0;
        this.metadata.pointCount = this.results.length;
        this.metadata.maxLength = this.results[this.results.length - 1].z;
        this.metadata.minX = Math.min(...geometry.map(p => p.x));
        this.metadata.maxX = Math.max(...geometry.map(p => p.x));
        this.metadata.maxY = Math.max(...geometry.map(p => p.y));
        this.metadata.minY = Math.min(...geometry.map(p => p.y));
        this.metadata.maxSurface = Math.max(...this.results.map(p => p.S));
        this.metadata.minSurface = Math.min(...this.results.map(p => p.S));
        this.metadata.turnAngleDegrees = turnAngleDegrees;

        return {
            success: true,
            message: `Calcul réussi! ${this.results.length} points générés.`,
            data: this.results,
            metadata: this.metadata
        };
    }

    getExportPoints(count = this.results.length + (this.roll ? this.roll.points.length : 0)) {
        const all = this.roll ? this.results.concat(this.roll.points) : this.results;
        const total = all.length;
        if (!total) throw new Error('Aucun point disponible pour l’export.');
        if (!Number.isInteger(count) || count < Math.min(20, total) || count > total) {
            throw new Error(`Le nombre de points doit être entre ${Math.min(20, total)} et ${total}.`);
        }
        if (count === total) return { profile: this.results, roll: this.roll ? this.roll.points : [] };

        const lastProfile = this.results.length - 1;
        const anchors = [0, 1, lastProfile - 1, lastProfile];
        const driverJoin = this.results.findIndex(point => point.driverJoin);
        if (driverJoin > 0) anchors.push(driverJoin - 1, driverJoin, driverJoin + 1);
        if (this.roll) {
            anchors.push(this.roll.joinIndex, this.roll.joinIndex + 1, lastProfile + 1, total - 2, total - 1);
        }
        const selected = new Set(anchors.filter(index => index >= 0 && index < total));
        const ordered = [...selected].sort((a, b) => a - b);
        const heap = [];
        const higher = (a, b) => a.error > b.error || (a.error === b.error && a.end - a.start > b.end - b.start);
        const addSegment = (start, end) => {
            if (end - start < 2) return;
            const a = all[start], b = all[end];
            const dx = b.x - a.x, dy = b.y - a.y;
            const lengthSquared = dx * dx + dy * dy;
            let best = -1, error = -1;
            for (let i = start + 1; i < end; i++) {
                const point = all[i];
                const fraction = lengthSquared ? Math.max(0, Math.min(1,
                    ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared)) : 0;
                const ex = point.x - a.x - fraction * dx;
                const ey = point.y - a.y - fraction * dy;
                const distance = ex * ex + ey * ey;
                if (distance > error || (distance === error &&
                    Math.abs(i * 2 - start - end) < Math.abs(best * 2 - start - end))) {
                    best = i;
                    error = distance;
                }
            }
            const segment = { start, end, best, error };
            heap.push(segment);
            let i = heap.length - 1;
            while (i > 0) {
                const parent = Math.floor((i - 1) / 2);
                if (!higher(heap[i], heap[parent])) break;
                [heap[i], heap[parent]] = [heap[parent], heap[i]];
                i = parent;
            }
        };
        const takeSegment = () => {
            const top = heap[0];
            const last = heap.pop();
            if (heap.length) {
                heap[0] = last;
                let i = 0;
                for (;;) {
                    const left = 2 * i + 1, right = left + 1;
                    let largest = i;
                    if (left < heap.length && higher(heap[left], heap[largest])) largest = left;
                    if (right < heap.length && higher(heap[right], heap[largest])) largest = right;
                    if (largest === i) break;
                    [heap[i], heap[largest]] = [heap[largest], heap[i]];
                    i = largest;
                }
            }
            return top;
        };

        // Preserve the throat, tip, and both sides of the roll's join while simplifying the curve.
        for (let i = 1; i < ordered.length; i++) addSegment(ordered[i - 1], ordered[i]);
        while (selected.size < count) {
            const segment = takeSegment();
            selected.add(segment.best);
            addSegment(segment.start, segment.best);
            addSegment(segment.best, segment.end);
        }
        const indices = [...selected].sort((a, b) => a - b);
        return {
            profile: indices.filter(index => index <= lastProfile).map(index => all[index]),
            roll: indices.filter(index => index > lastProfile).map(index => all[index])
        };
    }

    /**
     * Exporte les données au format texte
     */
    exportAsText(unit = 'mm', count, language = 'fr') {
        const units = HornCalculator.units(unit);
        const selected = this.getExportPoints(count);
        const label = (fr, en) => language === 'en' ? en : fr;
        const selectedCount = selected.profile.length + selected.roll.length;
        const total = this.results.length + (this.roll ? this.roll.points.length : 0);
        const shaped = this.metadata.throatShape === 'rectangle' || ['4', 'rectangle', 'iwata'].includes(this.metadata.mouthShape);
        const digits = !shaped && this.metadata.throatAngleDegrees === undefined && !this.roll && selectedCount === total ? units.lengthDigits : 9;
        const length = value => units.fromMm(value).toFixed(digits);
        const area = value => units.areaFromMm(value).toFixed(units.areaDigits);
        let content = 'JMLC Horn Calculator - Export Data\n';
        content += '====================================\n\n';

        // En-têtes de paramètres
        content += label('PARAMETRES\n', 'PARAMETERS\n');
        content += '-----------\n';
        content += `${label('Modèle de calcul', 'Calculation model')}: JMLC 2007\n`;
        content += `${label('Vitesse du son', 'Speed of sound')}: ${this.metadata.c} m/s\n`;
        content += `${label('Fréquence de coupure', 'Cutoff frequency')}: ${this.metadata.f_co} Hz\n`;
        content += this.metadata.throatShape === 'rectangle'
            ? `${label('Gorge largeur / hauteur', 'Throat width / height')}: ${length(this.metadata.throatWidth)} / ${length(this.metadata.throatHeight)} ${units.label}\n`
            : `${label('Diamètre gorge', 'Throat diameter')}: ${length(this.metadata.d_throat)} ${units.label}\n`;
        content += `${label('Facteur de horn T', 'Horn factor T')}${this.metadata.verticalAxis ? ' H / V' : ''}: ${this.metadata.effectiveT}${this.metadata.verticalAxis ? ` / ${this.metadata.verticalAxis.effectiveT}` : ''}\n`;
        if (shaped) {
            content += `${label('Forme approximative', 'Approximate shape')}: ${this.metadata.mouthShape}\n`;
            if (this.metadata.transitionVariant === 'controlled') {
                content += `${label('Construction non circulaire', 'Noncircular construction')}: ${label(
                    'transition contrôlée C2 expérimentale ; aucun gain acoustique démontré',
                    'experimental controlled C2 transition; no demonstrated acoustic benefit')}\n`;
            } else if (this.metadata.throatShape === 'rectangle' && this.metadata.mouthShape === 'rectangle') {
                content += `${label('Modèle de raccordement', 'Joining model')}: ${this.metadata.geometryModel === 'directional'
                    ? label('profils directionnels expérimentaux', 'experimental directional profiles')
                    : label('interpolation des deux axes', 'two-axis interpolation')}\n`;
            }
            content += `${label('Coupe XY', 'XY section')}: ${this.metadata.sectionPlane === 'custom'
                ? `${this.metadata.sectionAngle}°` : this.metadata.sectionPlane}\n`;
            content += this.metadata.mouthShape === 'iwata'
                ? `${label('Ratio hauteur / largeur', 'Height / width ratio')}: ${this.metadata.iwataRatio}%\n`
                : this.metadata.mouthShape === 'rectangle'
                    ? `${label('Expansion horizontale / verticale', 'Horizontal / vertical expansion')}: ${this.metadata.horizontalExpansion}% / ${this.metadata.verticalExpansion}%\n` : '';
            content += label('Z, S, h et angle proviennent des calculs de référence ; pour les coupes intermédiaires ils peuvent être interpolés. La surface 3D est approximative. Ne pas utiliser sans validation pour fabrication.\n',
                'Z, S, h and angle come from the reference calculations; intermediate section values may be interpolated. The 3D surface is approximate. Do not manufacture without validation.\n');
        } else if (this.metadata.sectionAngle) {
            content += `${label('Coupe XY', 'XY section')}: ${this.metadata.sectionAngle}°\n`;
        }
        content += `${label('Angle moteur (front initial)', 'Driver angle (initial wavefront)')}: ${this.metadata.throatAngleDegrees.toFixed(2)}°\n`;
        const tangent = metadata => (metadata.driverExit ? metadata.actualInitialTangent : metadata.initialTangent) * 180 / Math.PI;
        content += `${label('Tangente du premier segment', 'First segment tangent')}${this.metadata.verticalAxis ? ' H / V' : ''}: ${tangent(this.metadata).toFixed(2)}°${this.metadata.verticalAxis ? ` / ${tangent(this.metadata.verticalAxis).toFixed(2)}°` : ''}\n`;
        if (this.metadata.driverExit) {
            const driver = this.metadata.driverExit;
            content += `${label('Départ compensé', 'Compensated throat')}: ${driver.name}; ${driver.value}° (${driver.convention}); θ=${driver.halfAngle}°\n`;
            content += `${label('Source', 'Source')}: ${driver.source || label('saisie manuelle', 'manual entry')}\n`;
            if (driver.source) {
                content += `${label('Valeur publiée', 'Reported value')}: ${driver.reported}; ${driver.confidence === 'forum' ? label('forum, non vérifié', 'forum, unverified') : label('fiche constructeur', 'manufacturer datasheet')}\n`;
            }
            content += label('Compensation géométrique expérimentale du départ ; convention choisie par l’utilisateur. Z, S, h et repli : références 2007, interpolées dans la zone compensée. Profil aval conservé en place. Aucun gain acoustique démontré.\n',
                'Experimental geometric throat compensation; user-selected convention. Z, S, h and fold: 2007 references, interpolated inside the compensated region. Downstream profile unchanged in place. No demonstrated acoustic benefit.\n');
        }
        if (this.metadata.turnAngleDegrees !== undefined) {
            content += `${this.metadata.driverExit
                ? label('Repli de référence avant compensation', 'Reference fold before throat compensation') : this.metadata.flangeThickness > 0
                ? label('Repli depuis le raccord flange-horn', 'Fold from flange-horn junction')
                : label('Repli depuis la référence angulaire 2007', 'Fold from the 2007 angular reference')}: ${this.metadata.turnAngleDegrees}°\n`;
        }
        if (this.metadata.closeRoll) {
            content += this.roll
                ? label('Rouleau: fermé par un raccord arrondi\n', 'Roll: closed with a rounded connection\n')
                : label('Rouleau: raccord tangent indisponible, profil ouvert\n', 'Roll: tangent connection unavailable, profile open\n');
        }
        content += `${label('Surface gorge', 'Throat area')}: ${area(this.metadata.S_throat)} ${units.areaLabel}\n`;
        content += `${label('Surface du front initial', 'Initial wavefront area')}: ${area(this.metadata.initialWavefrontArea)} ${units.areaLabel}\n`;
        content += `${label('Surface max', 'Maximum area')}${this.metadata.verticalAxis ? ' H / V' : ''}: ${area(this.metadata.maxSurface)}${this.metadata.verticalAxis ? ` / ${area(this.metadata.verticalAxis.maxSurface)}` : ''} ${units.areaLabel}\n`;
        content += `${label('Distance calculée', 'Calculated distance')}${this.metadata.verticalAxis ? ' H / V' : ''}: ${length(this.metadata.maxLength)}${this.metadata.verticalAxis ? ` / ${length(this.metadata.verticalAxis.maxLength)}` : ''} ${units.label}\n`;
        content += `${label('Nombre de points exportés', 'Number of exported points')}: ${selectedCount} / ${total}\n\n`;

        // Données
        content += shaped ? label('COUPE XY APPROXIMATIVE\n', 'APPROXIMATE XY SECTION\n')
            : label('DONNEES XY POUR TOUR A BOIS\n', 'XY DATA FOR WOOD LATHE\n');
        content += '============================\n';
        content += `x (${units.label})\ty (${units.label})\tz (${units.label})\tS (${units.areaLabel})\th (${units.label})\tangle (rad)\n`;
        content += '-----\t-----\t-----\t-------\t------\t-----------\n';

        selected.profile.forEach(point => {
            content += `${length(point.x)}\t${length(point.y)}\t${length(point.z)}\t${area(point.S)}\t${length(point.h)}\t${point.angle.toFixed(6)}\n`;
        });
        if (this.roll) {
            content += `\n${label('ROULEAU - COORDONNEES XY', 'ROLL - XY COORDINATES')} (${units.label})\n`;
            selected.roll.forEach(point => {
                content += `${length(point.x)}\t${length(point.y)}\n`;
            });
        }

        content += `\n\n${label("Date d'export", 'Export date')}: ` + new Date().toLocaleString(language === 'en' ? 'en-US' : 'fr-FR') + '\n';
        return content;
    }

    /**
     * Exporte les données au format CSV
     */
    exportAsCSV(unit = 'mm', count) {
        const units = HornCalculator.units(unit);
        const selected = this.getExportPoints(count);
        const selectedCount = selected.profile.length + selected.roll.length;
        const total = this.results.length + (this.roll ? this.roll.points.length : 0);
        const shaped = this.metadata.throatShape === 'rectangle' || ['4', 'rectangle', 'iwata'].includes(this.metadata.mouthShape);
        const digits = !shaped && this.metadata.throatAngleDegrees === undefined && !this.roll && selectedCount === total ? units.lengthDigits : 9;
        const length = value => units.fromMm(value).toFixed(digits);
        const area = value => units.areaFromMm(value).toFixed(units.areaDigits);
        let content = shaped || this.metadata.sectionAngle
            ? `x_${HornCalculator.sectionIdentifier(this.metadata)} (${units.label}),y_${HornCalculator.sectionIdentifier(this.metadata)} (${units.label}),z_reference (${units.label}),S_reference (${units.areaLabel}),h_reference (${units.label}),angle_reference (rad)\n`
            : this.metadata.driverExit
                ? `x (${units.label}),y (${units.label}),z_reference (${units.label}),S_reference (${units.areaLabel}),h_reference (${units.label}),angle_reference (rad)\n`
            : `x (${units.label}),y (${units.label}),z (${units.label}),S (${units.areaLabel}),h (${units.label}),angle (rad)\n`;

        selected.profile.forEach(point => {
            content += `${length(point.x)},${length(point.y)},${length(point.z)},${area(point.S)},${length(point.h)},${point.angle.toFixed(6)}\n`;
        });
        if (this.roll) {
            selected.roll.forEach(point => {
                content += `${length(point.x)},${length(point.y)},,,,\n`;
            });
        }

        return content;
    }

    /**
     * Retourne les données pour visualisation
     */
    getVisualizationData() {
        return {
            points: this.results,
            rollPoints: this.roll ? this.roll.points : [],
            metadata: this.metadata,
            xCoords: this.results.map(p => p.x),
            yCoords: this.results.map(p => p.y),
            zCoords: this.results.map(p => p.z),
            surfaces: this.results.map(p => p.S)
        };
    }

    /**
     * Retourne un profile 2D simplifié (moitié supérieure)
     */
    getProfilePoints() {
        const points = this.roll ? this.results.concat(this.roll.points) : this.results;
        return points.map(p => ({
            x: p.x,
            y: p.y
        }));
    }
}

// Exporter pour utilisation globale
window.HornCalculator = HornCalculator;
