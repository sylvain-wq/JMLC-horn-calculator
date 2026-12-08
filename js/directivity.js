class IdealAperture {
    static polarCurves(cutoff, apertureMm, speed, shape, planeDegrees = 0, heightMm = apertureMm) {
        if (!Number.isFinite(cutoff) || cutoff <= 0 || cutoff > 20000) {
            throw new RangeError('Invalid ideal aperture parameters');
        }
        const count = cutoff === 20000 ? 1 : 8;
        return Array.from({ length: count }, (_, index) => {
            const frequency = index === count - 1 ? 20000 : cutoff * Math.pow(20000 / cutoff, index / (count - 1));
            return {
                frequency,
                points: Array.from({ length: 721 }, (_, sample) => {
                    const angle = -90 + sample / 4;
                    return { angle, levelDb: this.levelDb(frequency, angle, apertureMm, speed, shape, planeDegrees, heightMm) };
                })
            };
        });
    }

    static sinc(x) {
        return Math.abs(x) < 1e-8 ? 1 : Math.sin(x) / x;
    }

    static besselJ1(x) {
        const sign = x < 0 ? -1 : 1;
        x = Math.abs(x);
        if (x < 12) {
            let term = x / 2;
            let sum = term;
            for (let k = 1; k < 100; k++) {
                term *= -(x * x / 4) / (k * (k + 1));
                sum += term;
                if (Math.abs(term) < 1e-16 * Math.max(1, Math.abs(sum))) break;
            }
            return sign * sum;
        }
        const inverse = 1 / x;
        const inverse2 = inverse * inverse;
        const p = 1 + inverse2 * (15 / 128 - inverse2 * 14175 / 98304);
        const q = inverse * (3 / 8 - inverse2 * (315 / 3072 - inverse2 * 1091475 / 3932160));
        const phase = x - 3 * Math.PI / 4;
        return sign * Math.sqrt(2 / (Math.PI * x)) * (p * Math.cos(phase) - q * Math.sin(phase));
    }

    static levelDb(frequency, angleDegrees, apertureMm, speed, shape, planeDegrees = 0, heightMm = apertureMm) {
        if (!Number.isFinite(frequency) || frequency <= 0 ||
            !Number.isFinite(angleDegrees) || Math.abs(angleDegrees) > 90 ||
            !Number.isFinite(apertureMm) || apertureMm <= 0 ||
            !Number.isFinite(speed) || speed <= 0 || !['round', 'square', 'rectangle'].includes(shape) ||
            !Number.isFinite(heightMm) || heightMm <= 0 ||
            !Number.isFinite(planeDegrees) || planeDegrees < 0 || planeDegrees > 90) {
            throw new RangeError('Invalid ideal aperture parameters');
        }
        const x = Math.PI * frequency * (apertureMm / 1000) *
            Math.sin(angleDegrees * Math.PI / 180) / speed;
        let amplitude;
        if (shape === 'round') {
            amplitude = Math.abs(x) < 1e-8 ? 1 : 2 * IdealAperture.besselJ1(x) / x;
        } else {
            const plane = planeDegrees * Math.PI / 180;
            amplitude = IdealAperture.sinc(x * Math.cos(plane)) *
                IdealAperture.sinc(x * heightMm / apertureMm * Math.sin(plane));
        }
        return amplitude === 0 ? -Infinity : 20 * Math.log10(Math.abs(amplitude));
    }
}

const DIRECTIVITY_BANDS = [
    [127, 0, 0], [255, 0, 0], [255, 192, 0], [255, 255, 153],
    [204, 255, 255], [153, 204, 255], [51, 102, 255], [0, 85, 204]
];

function directivityAperture(data) {
    const reference = data.referencePoints || data.points;
    const mouth = data.geometry ? data.geometry.mouthPoint
        : reference.reduce((largest, point) => Math.abs(point.y) > Math.abs(largest.y) ? point : largest);
    const section = data.geometry ? data.geometry.section(mouth) : null;
    const aperture = section ? 2 * section.horizontal : 2 * Math.abs(mouth.y);
    const heightMm = section ? 2 * section.vertical : aperture;
    const shape = data.params.mouthShape === 'pi' ? 'round'
        : section ? 'rectangle' : data.params.F === Math.PI ? 'round' : 'square';
    return { aperture, heightMm, shape };
}

function polarHornSection(data, planeDegrees) {
    const reference = data.referencePoints || data.points;
    const roll = data.geometry ? data.referenceRoll : data.referenceRoll || data.calculator?.roll;
    const points = reference.concat(roll ? roll.points : []).map(point =>
        data.geometry ? data.geometry.project(point, planeDegrees * Math.PI / 180) : point);
    const minX = points.reduce((min, point) => Math.min(min, point.x), Infinity);
    const maxX = points.reduce((max, point) => Math.max(max, point.x), -Infinity);
    const mouth = points.reduce((largest, point) => Math.abs(point.y) > Math.abs(largest.y) ? point : largest);
    return { points, minX, maxX, mouth };
}

function drawPolarHorn(ctx, section, centerX, top, scale) {
    const { points, maxX } = section;
    ctx.beginPath();
    points.forEach((point, index) => {
        const x = centerX + point.y * scale;
        const y = top + (maxX - point.x) * scale;
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    });
    for (let index = points.length - 1; index >= 0; index--) {
        const point = points[index];
        ctx.lineTo(centerX - point.y * scale, top + (maxX - point.x) * scale);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(164, 207, 47, 0.12)';
    ctx.fill();
    ctx.beginPath();
    for (const side of [1, -1]) {
        points.forEach((point, index) => {
            const x = centerX + side * point.y * scale;
            const y = top + (maxX - point.x) * scale;
            if (index === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
    }
    ctx.strokeStyle = '#a4cf2f';
    ctx.lineWidth = 1.5;
    ctx.stroke();
}

function drawPolarDirectivity(canvas, data, title, planeDegrees = 0) {
    const ctx = canvas.getContext('2d');
    const { aperture, heightMm, shape } = directivityAperture(data);
    const curves = IdealAperture.polarCurves(data.params.f_co, aperture, data.params.c, shape, planeDegrees, heightMm);
    const colors = ['#56b4e9', '#e69f00', '#009e73', '#cc79a7', '#f0e442',
        '#a6cee3', '#fb9a99', '#b2df8a'];
    const centerX = canvas.width / 2, centerY = 300, radius = 240, floor = -24;
    const horn = polarHornSection(data, planeDegrees);
    const hornScale = Math.min(150 / (2 * Math.abs(horn.mouth.y)), 88 / (horn.maxX - horn.minX || 1));
    const hornTop = 334;
    const legendTop = 468;
    canvas.height = 530;
    ctx.fillStyle = '#0c0e0d';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#eeeeeb';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px Arial';
    ctx.fillText(title, centerX, 24);
    ctx.font = '12px Arial';
    ctx.lineWidth = 1;
    for (let db = 0; db > floor; db -= 4) {
        const r = radius * (db - floor) / -floor;
        ctx.strokeStyle = 'rgba(238, 238, 235, 0.25)';
        ctx.beginPath();
        ctx.arc(centerX, centerY, r, Math.PI, 2 * Math.PI);
        ctx.stroke();
    }
    for (let angle = -90; angle <= 90; angle += 30) {
        const radians = angle * Math.PI / 180;
        ctx.strokeStyle = 'rgba(238, 238, 235, 0.18)';
        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + radius * Math.sin(radians), centerY - radius * Math.cos(radians));
        ctx.stroke();
        ctx.fillText(`${angle}°`, centerX + (radius + 24) * Math.sin(radians),
            centerY - (radius + 24) * Math.cos(radians) + 4);
    }
    curves.forEach((curve, index) => {
        ctx.strokeStyle = colors[index];
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        curve.points.forEach((point, sample) => {
            const r = radius * (Math.max(floor, Math.min(0, point.levelDb)) - floor) / -floor;
            const radians = point.angle * Math.PI / 180;
            const x = centerX + r * Math.sin(radians), y = centerY - r * Math.cos(radians);
            if (sample === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        ctx.stroke();
        const x = 25 + index % 4 * 154, y = legendTop + Math.floor(index / 4) * 28;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 20, y);
        ctx.stroke();
        ctx.fillStyle = '#eeeeeb';
        ctx.textAlign = 'left';
        const frequency = curve.frequency >= 1000
            ? `${Number((curve.frequency / 1000).toPrecision(3))} kHz`
            : `${Number(curve.frequency.toPrecision(3))} Hz`;
        ctx.fillText(frequency, x + 26, y + 4);
    });
    ctx.textAlign = 'center';
    for (let db = 0; db > floor; db -= 4) {
        const y = centerY - radius * (db - floor) / -floor + 14;
        ctx.fillStyle = '#0c0e0d';
        ctx.fillRect(centerX + 4, y - 11, 42, 14);
        ctx.fillStyle = '#eeeeeb';
        ctx.fillText(`${db} dB`, centerX + 25, y);
    }
    drawPolarHorn(ctx, horn, centerX, hornTop, hornScale);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0c0e0d';
    ctx.fillRect(centerX - 23, centerY - 18, 46, 16);
    ctx.fillStyle = '#eeeeeb';
    ctx.fillText(`${floor} dB`, centerX, centerY - 6);
    ctx.fillText(tr('Coupe du horn conçu', 'Designed horn section'), centerX, legendTop - 20);
    canvas.setAttribute('aria-label',
        `${title}: ${curves.map(curve => Number(curve.frequency.toPrecision(4))).join(', ')} Hz; −90°–90°; ${floor}–0 dB.`);
    return curves;
}

function drawDirectivity(canvas, data, title, planeDegrees = 0, rotationDegrees = null) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const left = 64, top = 36, plotWidth = 390, plotHeight = 210;
    const minFrequency = data.params.f_co;
    const maxFrequency = 20000;
    const { aperture, heightMm, shape } = directivityAperture(data);
    const units = HornCalculator.units(currentUnit);
    const singleFrequency = minFrequency === maxFrequency;
    const frequencyAt = fraction => singleFrequency ? maxFrequency :
        minFrequency * Math.pow(maxFrequency / minFrequency, fraction);

    ctx.fillStyle = '#0c0e0d';
    ctx.fillRect(0, 0, width, height);
    const image = ctx.createImageData(plotWidth, plotHeight);
    for (let x = 0; x < plotWidth; x++) {
        const frequency = frequencyAt(x / (plotWidth - 1));
        for (let y = 0; y < plotHeight; y++) {
            const angle = 90 - 180 * y / (plotHeight - 1);
            const db = IdealAperture.levelDb(frequency, angle, aperture, data.params.c, shape, planeDegrees, heightMm);
            const band = db >= 0 ? 0 : Math.min(DIRECTIVITY_BANDS.length - 1, Math.floor(-db / 2.5));
            const color = DIRECTIVITY_BANDS[band];
            const offset = (y * plotWidth + x) * 4;
            image.data[offset] = color[0];
            image.data[offset + 1] = color[1];
            image.data[offset + 2] = color[2];
            image.data[offset + 3] = 255;
        }
    }
    ctx.putImageData(image, left, top);
    ctx.strokeStyle = 'rgba(238, 238, 235, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const frequencyFractions = singleFrequency ? [0.5] : [0, 0.2, 0.4, 0.6, 0.8, 1];
    for (const fraction of frequencyFractions) {
        const x = Math.round(left + plotWidth * fraction) + 0.5;
        ctx.moveTo(x, top);
        ctx.lineTo(x, top + plotHeight);
    }
    for (let angle = 60; angle >= -60; angle -= 30) {
        const y = Math.round(top + (90 - angle) / 180 * plotHeight) + 0.5;
        ctx.moveTo(left, y);
        ctx.lineTo(left + plotWidth, y);
    }
    ctx.stroke();
    ctx.strokeStyle = '#6e786c';
    ctx.strokeRect(left, top, plotWidth, plotHeight);
    ctx.fillStyle = '#eeeeeb';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(title, left, 22);
    if (rotationDegrees !== null) {
        const cx = left + ctx.measureText(title).width + 30;
        const cy = 17;
        const ratio = Math.max(0.4, Math.min(2.5, heightMm / aperture));
        const rx = ratio > 1 ? 11 / ratio : 11;
        const ry = ratio > 1 ? 11 : 11 * ratio;
        ctx.strokeStyle = '#a4cf2f';
        ctx.fillStyle = 'rgba(164, 207, 47, 0.15)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (shape === 'round') ctx.ellipse(cx, cy, 11, 11, 0, 0, 2 * Math.PI);
        else ctx.rect(cx - rx, cy - ry, 2 * rx, 2 * ry);
        ctx.fill();
        ctx.stroke();
        const radians = rotationDegrees * Math.PI / 180;
        const dx = Math.cos(radians) * 15, dy = -Math.sin(radians) * 15;
        ctx.strokeStyle = '#eeeeeb';
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
        ctx.fillStyle = '#eeeeeb';
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, 2.5, 0, 2 * Math.PI);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.fillStyle = '#eeeeeb';
    }
    ctx.font = '12px Arial';
    const frequencyLabel = frequency => frequency >= 1000
        ? `${Number((frequency / 1000).toPrecision(3))}k`
        : `${Number(frequency.toPrecision(3))}`;
    ctx.textAlign = 'center';
    for (const fraction of frequencyFractions) {
        ctx.fillText(frequencyLabel(frequencyAt(fraction)), left + plotWidth * fraction, top + plotHeight + 18);
    }
    ctx.fillText('Hz', left + plotWidth / 2, height - 14);
    ctx.textAlign = 'right';
    for (let angle = 90; angle >= -90; angle -= 30) {
        ctx.fillText(`${Math.abs(angle)}`, left - 8, top + (90 - angle) / 180 * plotHeight + 4);
    }
    ctx.textAlign = 'left';
    ctx.fillText('deg', 6, top + plotHeight / 2 + 4);
    DIRECTIVITY_BANDS.forEach((color, index) => {
        const y = top + index * 22;
        ctx.fillStyle = `rgb(${color.join(',')})`;
        ctx.fillRect(left + plotWidth + 20, y, 14, 14);
        ctx.fillStyle = '#eeeeeb';
        const upper = (-2.5 * index).toFixed(1).replace('-0.0', '0.0');
        const lower = (-2.5 * (index + 1)).toFixed(1);
        ctx.fillText(index === DIRECTIVITY_BANDS.length - 1 ? `< ${upper}` : `${upper} / ${lower}`,
            left + plotWidth + 40, y + 12);
    });
    canvas.setAttribute('aria-label', `${title} : ${minFrequency}–${maxFrequency} Hz, 90°–−90°, ${tr('paliers de 2,5 dB', '2.5 dB steps')}`);
    return { width: units.fromMm(aperture), height: units.fromMm(heightMm) };
}
