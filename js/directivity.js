class IdealAperture {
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

function drawDirectivity(canvas, data, title, planeDegrees = 0) {
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const left = 64, top = 36, plotWidth = 541, plotHeight = 210;
    const minFrequency = data.params.f_co;
    const maxFrequency = 20000;
    const reference = data.referencePoints || data.points;
    const mouth = data.geometry ? data.geometry.mouthPoint
        : reference.reduce((largest, point) => Math.abs(point.y) > Math.abs(largest.y) ? point : largest);
    const section = data.geometry ? data.geometry.section(mouth) : null;
    const aperture = section ? 2 * section.horizontal : 2 * Math.abs(mouth.y);
    const heightMm = section ? 2 * section.vertical : aperture;
    const shape = data.params.mouthShape === 'pi' ? 'round'
        : section ? 'rectangle' : data.params.F === Math.PI ? 'round' : 'square';
    const units = HornCalculator.units(currentUnit);
    const singleFrequency = minFrequency === maxFrequency;
    const frequencyAt = fraction => singleFrequency ? maxFrequency :
        minFrequency * Math.pow(maxFrequency / minFrequency, fraction);

    ctx.fillStyle = '#0c0e0d';
    ctx.fillRect(0, 0, width, height);
    const image = ctx.createImageData(plotWidth, plotHeight);
    for (let y = 0; y < plotHeight; y++) {
        const frequency = frequencyAt(1 - y / (plotHeight - 1));
        for (let x = 0; x < plotWidth; x++) {
            const angle = -90 + 180 * x / (plotWidth - 1);
            const db = IdealAperture.levelDb(frequency, angle, aperture, data.params.c, shape, planeDegrees, heightMm);
            const intensity = Math.max(0, Math.min(1, (db + 40) / 40));
            const offset = (y * plotWidth + x) * 4;
            image.data[offset] = Math.round(14 + 151 * intensity);
            image.data[offset + 1] = Math.round(18 + 189 * intensity);
            image.data[offset + 2] = Math.round(14 + 31 * intensity);
            image.data[offset + 3] = 255;
        }
    }
    ctx.putImageData(image, left, top);
    ctx.strokeStyle = '#6e786c';
    ctx.strokeRect(left, top, plotWidth, plotHeight);
    ctx.fillStyle = '#eeeeeb';
    ctx.font = 'bold 15px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(title, left, 22);
    ctx.font = '12px Arial';
    ctx.textAlign = 'center';
    for (let angle = -90; angle <= 90; angle += 15) {
        const x = left + (angle + 90) / 180 * plotWidth;
        ctx.beginPath();
        ctx.moveTo(x, top + plotHeight);
        ctx.lineTo(x, top + plotHeight + 5);
        ctx.stroke();
        ctx.fillText(`${angle}°`, x, top + plotHeight + 18);
    }
    ctx.fillText(tr('Angle hors axe', 'Off-axis angle'), left + plotWidth / 2, height - 14);
    ctx.textAlign = 'right';
    const frequencyLabel = frequency => frequency >= 1000
        ? `${Number((frequency / 1000).toPrecision(3))}k`
        : `${Number(frequency.toPrecision(3))}`;
    if (singleFrequency) {
        ctx.fillText(`${frequencyLabel(maxFrequency)} Hz`, left - 8, top + plotHeight / 2);
    } else {
        for (const fraction of [0, 0.5, 1]) {
            const y = top + plotHeight * (1 - fraction);
            ctx.fillText(`${frequencyLabel(frequencyAt(fraction))} Hz`, left - 8, y + 4);
        }
    }
    canvas.setAttribute('aria-label', `${title} : ${minFrequency}–${maxFrequency} Hz, −90°–90°, ${tr('0 à −40 dB', '0 to −40 dB')}`);
    return { width: units.fromMm(aperture), height: units.fromMm(heightMm) };
}
