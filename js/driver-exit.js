class DriverExit {
    static forum = 'https://www.avsforum.com/threads/compression-driver-exit-seos-horn-flare-angle-question.3318474/';
    static presets = [
        ['bc-de250', 'B&C DE250', 14.6, 25], ['bc-de10', 'B&C DE10', 7.7, 25],
        ['bc-de12', 'B&C DE12', 24, 25], ['bc-de400tn', 'B&C DE400TN', 20.7, 25],
        ['bc-de400', 'B&C DE400', 31, 25], ['bc-de500', 'B&C DE500', 17, 25],
        ['bc-de200', 'B&C DE200', 9.9, 25], ['bc-de85tn', 'B&C DE85TN', 34.5, 50],
        ['bc-de750tn', 'B&C DE750TN', 22, 50], ['bc-de920tn', 'B&C DE920TN', 11, 36],
        ['bc-de950tn', 'B&C DE950TN', 17, 50],
        ['bms-4550', 'BMS 4550', 14, 25.4], ['bms-4552', 'BMS 4552', 24, 25.4],
        ['bms-4554', 'BMS 4554', 26.7, 36], ['bms-4555', 'BMS 4555', 30, 38],
        ['beyma-cp750nd', 'Beyma CP750Nd', 24, 50.8], ['beyma-cp850nd', 'Beyma CP850Nd', 7, 50.8],
        ['beyma-cp755nd', 'Beyma CP755Nd', null, 36, null, '12°60′'],
        ['beyma-smc65nd', 'Beyma SMC65Nd', 15, 36], ['beyma-cp385nd', 'Beyma CP385Nd', 16.5, 25.4, null, '16°30′'],
        ['beyma-smc225nd', 'Beyma SMC225Nd', 13 + 1 / 60, 25.4, null, '13°1′'],
        ['celestion-1745', 'Celestion CDX1-1745', 20.16, 25, 'included'],
        ['celestion-1730', 'Celestion CDX1-1730', 20.16, 25],
        ['celestion-1731', 'Celestion CDX1-1731', 20.16, 25],
        ['celestion-1746', 'Celestion CDX1-1746', 7.6, 25],
        ['jbl-2450', 'JBL 2450', null, 49, null, '10+°'],
        ['radian-950', 'Radian 950', 20.3, 50.8]
    ].map(([id, name, value, diameter, convention = '', reported]) => ({
        id, name, value, diameter, convention: convention || '', reported: reported || `${value}°`,
        source: DriverExit.forum, confidence: 'forum'
    })).concat([
        { id: 'faital-hf10ak', name: 'FaitalPro HF10AK', value: 21, convention: '', reported: '21°',
            source: 'https://faitalpro.com/en/products/HF_Drivers/product_details/index.php?id=502010110',
            confidence: 'manufacturer', diameter: 25.4 },
        { id: 'faital-hf108r', name: 'FaitalPro HF108R', value: 31, convention: '', reported: '31°',
            source: 'https://faitalpro.com/en/products/HF_Drivers/product_details/index.php?id=502010175',
            confidence: 'manufacturer', diameter: 25.4 },
        { id: 'radian-850pb', name: 'Radian 850PB', value: 33.2, convention: 'included', reported: '33.2°',
            source: 'https://www.toutlehautparleur.com/media/catalog/product/datasheet/radian/850PB.pdf',
            confidence: 'manufacturer', diameter: 50.8 }
    ]).sort((a, b) => a.name.localeCompare(b.name, 'en'));

    static resolve(input) {
        if (!input || input.preset === 'none') return { success: true, settings: null };
        const preset = this.presets.find(item => item.id === input.preset);
        if (input.preset !== 'manual' && !preset) {
            return { success: false, message: 'Modèle de chambre de compression inconnu.' };
        }
        if (!['half', 'included'].includes(input.convention)) {
            return { success: false, message: 'Confirmez la convention de l’angle physique : demi-angle ou angle total.' };
        }
        const halfAngle = input.convention === 'included' ? input.value / 2 : input.value;
        if (!Number.isFinite(input.value) || !Number.isFinite(halfAngle) || halfAngle < 0 || halfAngle > 85) {
            return { success: false, message: 'L’angle physique doit correspondre à un demi-angle entre 0 et 85°.' };
        }
        return { success: true, settings: {
            preset: input.preset, value: input.value, convention: input.convention,
            halfAngle, name: preset ? preset.name : 'manual',
            source: preset ? preset.source : '', confidence: preset ? preset.confidence : 'manual',
            reported: preset ? preset.reported : '', reportedConvention: preset ? preset.convention : ''
        } };
    }

    static adapt(points, settings) {
        const start = points[0];
        const slope = Math.tan(settings.halfAngle * Math.PI / 180);
        const curvatures = [];
        for (let i = 1; i < points.length - 1; i++) {
            const previous = points[i - 1], join = points[i], next = points[i + 1];
            const beforeX = join.x - previous.x, afterX = next.x - join.x;
            if (!(beforeX > 0) || !(afterX > 0)) break;
            const endSlope = (next.y - join.y) / afterX;
            const previousSlope = (join.y - previous.y) / beforeX;
            curvatures[i] = 2 * (endSlope - previousSlope) / (beforeX + afterX);
        }
        curvatures[0] = curvatures[1];
        const coefficients = p => [p[0], 5 * (p[1] - p[0]), 10 * (p[2] - 2 * p[1] + p[0]),
            10 * (p[3] - 3 * p[2] + 3 * p[1] - p[0]),
            5 * (p[4] - 4 * p[3] + 6 * p[2] - 4 * p[1] + p[0]),
            p[5] - 5 * p[4] + 10 * p[3] - 10 * p[2] + 5 * p[1] - p[0]];
        const evaluate = (c, t) => ({
            value: ((((c[5] * t + c[4]) * t + c[3]) * t + c[2]) * t + c[1]) * t + c[0],
            first: (((5 * c[5] * t + 4 * c[4]) * t + 3 * c[3]) * t + 2 * c[2]) * t + c[1],
            second: ((20 * c[5] * t + 12 * c[4]) * t + 6 * c[3]) * t + 2 * c[2]
        });
        const referenceCurvature = x => {
            let low = 0, high = curvatures.length - 1;
            while (low + 1 < high) {
                const mid = Math.floor((low + high) / 2);
                if (points[mid].x < x) low = mid;
                else high = mid;
            }
            const fraction = Math.max(0, Math.min(1, (x - points[low].x) / (points[high].x - points[low].x)));
            return curvatures[low] + fraction * (curvatures[high] - curvatures[low]);
        };
        let joinIndex = -1, controls, axialControls, bestScore = Infinity;
        const consider = i => {
            const join = points[i], next = points[i + 1];
            const length = join.x - start.x;
            const rise = join.y - start.y;
            const endSlope = (next.y - join.y) / (next.x - join.x);
            const curvature = curvatures[i];
            if (!(rise > 0) || endSlope < 0) return;
            const endHandle = Math.min(length / 5, endSlope > 0 ? rise / (5 * endSlope) : Infinity,
                curvature > 0 ? 4 * endSlope / (5 * curvature) : Infinity);
            const third = join.y - 2 * endSlope * endHandle + 1.25 * curvature * endHandle * endHandle;
            const startHandle = Math.min(length / 5, slope > 0 ? (third - start.y) / (2 * slope) : Infinity);
            if (!(startHandle > 0) || !(endHandle > 0)) return;
            const p = [start.y, start.y + slope * startHandle, start.y + 2 * slope * startHandle,
                third, join.y - endSlope * endHandle, join.y];
            // Ordered radial controls prevent narrowing; native X coordinates remain fixed.
            if (!p.every(Number.isFinite) || !p.every((value, j) => !j || value >= p[j - 1])) return;
            const px = [0, startHandle, 2 * startHandle, length - 2 * endHandle, length - endHandle, length];
            const cx = coefficients(px), cy = coefficients(p);
            let score = 0, previousError = curvatures[0] ** 2, previousX = 0;
            // Choose the join by minimum change in d²y/dx², not a prescribed neck length.
            for (let j = 1; j <= 64 && score < bestScore; j++) {
                const t = (1 - Math.cos(Math.PI * j / 64)) / 2;
                const x = evaluate(cx, t), y = evaluate(cy, t);
                const derivative = (y.second * x.first - y.first * x.second) / x.first ** 3;
                const error = (derivative - referenceCurvature(start.x + x.value)) ** 2;
                score += (previousError + error) * (x.value - previousX) / 2;
                previousError = error;
                previousX = x.value;
            }
            if (score < bestScore) {
                bestScore = score;
                joinIndex = i;
                controls = p;
                axialControls = px;
            }
        };
        const stride = Math.max(1, Math.ceil((curvatures.length - 1) / 128));
        const candidates = new Set([curvatures.length - 1]);
        for (let i = 1; i < curvatures.length; i += stride) candidates.add(i);
        for (const i of candidates) if (i > 0) consider(i);
        const coarseJoin = joinIndex;
        if (coarseJoin > 0) {
            for (let i = Math.max(1, coarseJoin - stride); i < Math.min(curvatures.length, coarseJoin + stride); i++) {
                if (!candidates.has(i)) consider(i);
            }
        }
        if (joinIndex < 0) {
            return { success: false, message: 'Compensation du départ impossible pour cet angle et ce profil JMLC. Réduisez l’angle ou modifiez les paramètres du horn.' };
        }
        const join = points[joinIndex];
        const length = join.x - start.x;
        const samples = 128;
        const cx = coefficients(axialControls), cy = coefficients(controls);
        let previousAngle = start.angle;
        const prefix = Array.from({ length: samples + 1 }, (_, index) => {
            const t = (1 - Math.cos(Math.PI * index / samples)) / 2;
            const x = evaluate(cx, t).value;
            const fraction = index === samples ? 1 : x / length;
            const point = { index, x: index === samples ? join.x : start.x + x,
                y: index === samples ? join.y : evaluate(cy, t).value };
            for (const key of ['z', 'S', 'h', 'angle', 'peripheralLength']) {
                point[key] = start[key] + fraction * (join[key] - start[key]);
            }
            point.dtheta = point.angle - previousAngle;
            previousAngle = point.angle;
            if (index === samples) point.driverJoin = true;
            return point;
        });
        const tail = points.slice(joinIndex + 1).map((point, index) => ({
            ...point, index: samples + 1 + index
        }));
        return { success: true, points: prefix.concat(tail),
            metadata: { ...settings, referenceJoinZ: join.z, controls, axialControls,
                criterion: 'minimum-second-derivative-change', score: bestScore } };
    }
}
