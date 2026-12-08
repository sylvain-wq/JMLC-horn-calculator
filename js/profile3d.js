class HornGeometry {
    static planeAngle(plane) {
        const angle = typeof plane === 'number' ? plane
            : plane === 'horizontal' ? 0 : plane === 'vertical' ? Math.PI / 2 : Math.PI / 4;
        if (!Number.isFinite(angle) || angle < 0 || angle > Math.PI / 2) {
            throw new RangeError('Angle de coupe invalide.');
        }
        return angle;
    }

    constructor(points, params) {
        if (points.length < 2 || points.some(point => !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.y <= 0) ||
            !Number.isFinite(params.d_throat) || params.d_throat <= 0) {
            throw new RangeError('Profil de référence invalide ou traversant l’axe.');
        }
        this.params = params;
        this.startRadius = Math.abs(points[0].y);
        this.maxRadius = points.reduce((max, point) => Math.max(max, Math.abs(point.y)), 0);
        this.mouthPoint = points.reduce((max, point) => Math.abs(point.y) > Math.abs(max.y) ? point : max);
        if (!['iwata', 'rectangle', '4'].includes(params.mouthShape) ||
            !Number.isFinite(this.maxRadius) || this.maxRadius <= this.startRadius) {
            throw new RangeError('Géométrie de référence invalide');
        }
        const values = params.mouthShape === 'iwata' ? [params.iwataRatio]
            : params.mouthShape === 'rectangle' ? [params.horizontalExpansion, params.verticalExpansion] : [];
        if (values.some(value => !Number.isFinite(value) || value <= 0)) {
            throw new RangeError('Proportions de bouche invalides');
        }
    }

    static areaCoefficients() {
        if (!HornGeometry.coefficients) {
            let linear = 0, quadratic = 0;
            const count = 2048;
            for (let i = 0; i < count; i++) {
                const angle = 2 * Math.PI * (i + 0.5) / count;
                const delta = HornGeometry.iwataScale(Math.cos(angle), Math.sin(angle)) - 1;
                linear += delta;
                quadratic += delta * delta;
            }
            HornGeometry.coefficients = [2 * Math.PI * linear / count, Math.PI * quadratic / count];
        }
        return HornGeometry.coefficients;
    }

    static iwataScale(u, v) {
        return Math.pow(Math.pow(Math.abs(u), 3.2) + Math.pow(Math.abs(v), 3.2), -1 / 3.2);
    }

    section(point) {
        const base = Math.abs(point.y);
        const fraction = Math.max(0, Math.min(1, (base - this.startRadius) / (this.maxRadius - this.startRadius)));
        const transition = fraction * fraction * (3 - 2 * fraction);
        const radius = base + (this.params.d_throat / 2 - this.startRadius) * (1 - transition);
        let horizontal, vertical;
        if (this.params.mouthShape === 'iwata') {
            const ratio = 1 + (this.params.iwataRatio / 100 - 1) * transition;
            const [linear, quadratic] = HornGeometry.areaCoefficients();
            const coefficient = Math.PI + linear * transition + quadratic * transition * transition;
            horizontal = radius * Math.sqrt(Math.PI / (coefficient * ratio));
            vertical = horizontal * ratio;
        } else if (this.params.mouthShape === 'rectangle') {
            horizontal = radius * (1 + (this.params.horizontalExpansion / 100 - 1) * transition);
            vertical = radius * (1 + (this.params.verticalExpansion / 100 - 1) * transition);
        } else {
            horizontal = radius;
            vertical = radius;
        }
        const sweep = this.params.mouthShape === 'iwata'
            ? 0.18 * Math.max(0, radius - this.params.d_throat / 2) * transition : 0;
        return { horizontal, vertical, transition, sweep };
    }

    vertex(point, angle) {
        const section = this.section(point);
        const u = Math.cos(angle), v = Math.sin(angle);
        const targetScale = this.params.mouthShape === 'iwata'
            ? HornGeometry.iwataScale(u, v) : 1 / Math.max(Math.abs(u), Math.abs(v));
        const factor = 1 + section.transition * (targetScale - 1);
        return {
            x: point.x + section.sweep * (u * u - v * v),
            y: section.vertical * v * factor,
            z: section.horizontal * u * factor
        };
    }

    project(point, plane) {
        const section = this.section(point);
        const planeAngle = HornGeometry.planeAngle(plane);
        const angle = Math.atan2(Math.sin(planeAngle) / section.vertical, Math.cos(planeAngle) / section.horizontal);
        const vertex = this.vertex(point, angle);
        return {
            ...point,
            x: vertex.x,
            y: Math.hypot(vertex.y, vertex.z)
        };
    }
}

class DualHornGeometry {
    static matchingProgress(progress, source, target) {
        if (source.length < 3 || target.length < 3) return progress;
        if (source.transitionEnd && target.transitionEnd && progress > source[1]) {
            return progress <= source.transitionEnd
                ? target[1] + (progress - source[1]) / (source.transitionEnd - source[1]) *
                    (target.transitionEnd - target[1])
                : target.transitionEnd + (progress - source.transitionEnd) / (1 - source.transitionEnd) *
                    (1 - target.transitionEnd);
        }
        // Anchor both ends of the first segment before matching the remaining fold.
        return progress <= source[1]
            ? progress / source[1] * target[1]
            : target[1] + (progress - source[1]) / (1 - source[1]) * (1 - target[1]);
    }

    static progressFor(points) {
        let maximum = 0;
        const first = points[0];
        const distance = points[points.length - 1].z - first.z;
        if (!(distance > 0)) throw new RangeError('Distance de profil invalide.');
        const progress = points.map(point => {
            maximum = Math.max(maximum, point.angle - first.angle);
            return maximum + 0.0001 * (point.z - first.z) / distance;
        });
        const total = progress[progress.length - 1];
        const normalized = progress.map(value => value / total);
        const join = points.findIndex(point => point.driverJoin);
        if (join > 0) normalized.transitionEnd = normalized[join];
        return normalized;
    }

    static pairAxes(horizontal, vertical) {
        if (horizontal.length === vertical.length &&
            horizontal.every((point, index) => point.angle === vertical[index].angle &&
                point.x === vertical[index].x && point.y === vertical[index].y)) {
            return horizontal.map((point, index) => ({ ...point, vertical: vertical[index] }));
        }
        const horizontalProgress = DualHornGeometry.progressFor(horizontal);
        const verticalProgress = DualHornGeometry.progressFor(vertical);
        let index = 0;
        return horizontal.map((point, pointIndex) => {
            if (pointIndex === 0) return { ...point, vertical: vertical[0] };
            const target = DualHornGeometry.matchingProgress(horizontalProgress[pointIndex],
                horizontalProgress, verticalProgress);
            while (index < vertical.length - 2 && verticalProgress[index + 1] <= target) index++;
            const a = vertical[index], b = vertical[index + 1];
            const difference = verticalProgress[index + 1] - verticalProgress[index];
            if (!(difference > 0) || target < verticalProgress[index] - 1e-8 || target > verticalProgress[index + 1] + 1e-8) {
                throw new RangeError('Impossible de raccorder les profils selon leur angle de repli.');
            }
            const fraction = Math.max(0, Math.min(1, (target - verticalProgress[index]) / difference));
            const blended = {};
            for (const key of ['x', 'y', 'z', 'S', 'h', 'angle']) {
                blended[key] = a[key] + fraction * (b[key] - a[key]);
            }
            return { ...point, vertical: blended };
        });
    }

    constructor(points, params) {
        if (points.length < 2 || points.some(point => !point.vertical ||
            !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.y <= 0 ||
            !Number.isFinite(point.vertical.x) || !Number.isFinite(point.vertical.y) || point.vertical.y <= 0) ||
            !['pi', '4', 'rectangle', 'iwata'].includes(params.mouthShape)) {
            throw new RangeError('Profils des deux axes invalides ou traversant l’axe.');
        }
        const values = params.mouthShape === 'iwata' ? [params.iwataRatio]
            : params.mouthShape === 'rectangle' ? [params.horizontalExpansion, params.verticalExpansion] : [];
        if (values.some(value => !Number.isFinite(value) || value <= 0)) {
            throw new RangeError('Proportions de bouche invalides.');
        }
        this.params = params;
        this.radius = point => Math.sqrt(Math.abs(point.y * point.vertical.y));
        this.startRadius = this.radius(points[0]);
        this.mouthPoint = points.reduce((max, point) => this.radius(point) > this.radius(max) ? point : max);
        this.maxRadius = this.radius(this.mouthPoint);
        if (!Number.isFinite(this.maxRadius) || this.maxRadius <= this.startRadius) {
            throw new RangeError('Géométrie des deux axes invalide');
        }
    }

    static iwataCoefficients() {
        if (!DualHornGeometry.coefficients) {
            const count = 2048;
            let initial = 0, linear = 0, quadratic = 0;
            for (let i = 0; i < count; i++) {
                const angle = 2 * Math.PI * (i + 0.5) / count;
                const u = Math.cos(angle), v = Math.sin(angle);
                const start = 1 / Math.max(Math.abs(u), Math.abs(v));
                const delta = HornGeometry.iwataScale(u, v) - start;
                initial += start * start;
                linear += 2 * start * delta;
                quadratic += delta * delta;
            }
            DualHornGeometry.coefficients = [initial, linear, quadratic].map(value => Math.PI * value / count);
        }
        return DualHornGeometry.coefficients;
    }

    section(point) {
        const baseH = Math.abs(point.y), baseV = Math.abs(point.vertical.y);
        const fraction = Math.max(0, Math.min(1, (this.radius(point) - this.startRadius) / (this.maxRadius - this.startRadius)));
        const transition = fraction * fraction * (3 - 2 * fraction);
        let horizontal, vertical;
        if (this.params.mouthShape === 'iwata') {
            const ratio = Math.exp((1 - transition) * Math.log(baseV / baseH) +
                transition * Math.log(this.params.iwataRatio / 100));
            const [initial, linear, quadratic] = DualHornGeometry.iwataCoefficients();
            const coefficient = initial + linear * transition + quadratic * transition * transition;
            const targetArea = (initial * (1 - transition) + Math.PI * transition) * baseH * baseV;
            horizontal = Math.sqrt(targetArea / (coefficient * ratio));
            vertical = horizontal * ratio;
        } else if (this.params.mouthShape === 'rectangle') {
            horizontal = baseH * (1 + (this.params.horizontalExpansion / 100 - 1) * transition);
            vertical = baseV * (1 + (this.params.verticalExpansion / 100 - 1) * transition);
        } else {
            const target = Math.sqrt(baseH * baseV);
            horizontal = baseH + (target - baseH) * transition;
            vertical = baseV + (target - baseV) * transition;
        }
        const sweep = this.params.mouthShape === 'iwata'
            ? 0.18 * Math.max(0, this.radius(point) - this.startRadius) * transition : 0;
        return { horizontal, vertical, transition, sweep };
    }

    vertex(point, angle) {
        const section = this.section(point);
        const u = Math.cos(angle), v = Math.sin(angle);
        const start = 1 / Math.max(Math.abs(u), Math.abs(v));
        const end = this.params.mouthShape === 'pi' ? 1
            : this.params.mouthShape === 'iwata' ? HornGeometry.iwataScale(u, v) : start;
        const factor = start + section.transition * (end - start);
        return {
            x: u * u * point.x + v * v * point.vertical.x + section.sweep * (u * u - v * v),
            y: section.vertical * v * factor,
            z: section.horizontal * u * factor
        };
    }

    project(point, plane) {
        const section = this.section(point);
        const planeAngle = HornGeometry.planeAngle(plane);
        const angle = Math.atan2(Math.sin(planeAngle) / section.vertical, Math.cos(planeAngle) / section.horizontal);
        const vertex = this.vertex(point, angle);
        const weight = Math.sin(angle) ** 2;
        const blend = key => point[key] * (1 - weight) + point.vertical[key] * weight;
        return {
            ...point,
            x: vertex.x,
            y: Math.hypot(vertex.y, vertex.z),
            z: blend('z'),
            S: blend('S'),
            h: blend('h'),
            angle: blend('angle')
        };
    }
}

class ControlledHornGeometry {
    constructor(points, params) {
        if (params.closeRoll) {
            throw new RangeError('La transition contrôlée ne prend pas encore en charge la fermeture du rouleau.');
        }
        this.rectangular = !!points[0]?.vertical;
        const reference = this.rectangular
            ? new DualHornGeometry(points, params) : new HornGeometry(points, params);
        this.params = params;
        this.mouthPoint = reference.mouthPoint;
        this.startRadius = reference.startRadius;
        this.maxRadius = reference.maxRadius;
        if (points.some(point => !Number.isFinite(point.z))) {
            throw new RangeError('Distance de profil invalide.');
        }
    }

    static contourArea(transition, rectangular, shape) {
        const initial = rectangular ? 4 : Math.PI;
        let final, mixed;
        if (shape === 'iwata') {
            const [linear, quadratic] = HornGeometry.areaCoefficients();
            final = Math.PI + linear + quadratic;
            const coefficients = rectangular ? DualHornGeometry.iwataCoefficients() : [Math.PI, linear];
            mixed = coefficients[0] + coefficients[1] / 2;
        } else {
            final = shape === 'pi' ? Math.PI : 4;
            mixed = initial === final ? initial : 4 * Math.log(1 + Math.SQRT2);
        }
        return initial * (1 - transition) ** 2 + 2 * mixed * transition * (1 - transition) +
            final * transition ** 2;
    }

    section(point) {
        const horizontal = Math.abs(point.y);
        const vertical = this.rectangular ? Math.abs(point.vertical.y) : horizontal;
        const radius = Math.sqrt(horizontal * vertical);
        const fraction = Math.max(0, Math.min(1,
            (radius - this.startRadius) / (this.maxRadius - this.startRadius)));
        // Freeze the deformation after the widest reference section, including the rollback.
        const t = point.z >= this.mouthPoint.z ? 1 : fraction;
        const transition = t ** 3 * (10 - 15 * t + 6 * t * t);
        const initialArea = (this.rectangular ? 4 : Math.PI) * horizontal * vertical;
        let targetRatio = 1, targetArea = Math.PI * horizontal * vertical;
        if (this.params.mouthShape === 'iwata') {
            targetRatio = this.params.iwataRatio / 100;
        } else if (this.params.mouthShape === 'rectangle') {
            const h = this.params.horizontalExpansion / 100;
            const v = this.params.verticalExpansion / 100;
            targetRatio = vertical / horizontal * v / h;
            targetArea = 4 * horizontal * vertical * h * v;
        } else if (this.params.mouthShape === '4') {
            targetArea = 4 * horizontal * vertical;
        }
        const ratio = Math.exp((1 - transition) * Math.log(vertical / horizontal) +
            transition * Math.log(targetRatio));
        const area = initialArea * Math.exp(transition * Math.log(targetArea / initialArea));
        const coefficient = ControlledHornGeometry.contourArea(transition, this.rectangular, this.params.mouthShape);
        const halfWidth = Math.sqrt(area / (coefficient * ratio));
        return { horizontal: halfWidth, vertical: halfWidth * ratio, transition, sweep: 0, area };
    }

    vertex(point, angle) {
        const section = this.section(point);
        const u = Math.cos(angle), v = Math.sin(angle);
        const square = 1 / Math.max(Math.abs(u), Math.abs(v));
        const start = this.rectangular ? square : 1;
        const end = this.params.mouthShape === 'pi' ? 1
            : this.params.mouthShape === 'iwata' ? HornGeometry.iwataScale(u, v) : square;
        const factor = start + section.transition * (end - start);
        return {
            x: this.rectangular ? u * u * point.x + v * v * point.vertical.x : point.x,
            y: section.vertical * v * factor,
            z: section.horizontal * u * factor
        };
    }

    project(point, plane) {
        const section = this.section(point);
        const planeAngle = HornGeometry.planeAngle(plane);
        const angle = Math.atan2(Math.sin(planeAngle) / section.vertical, Math.cos(planeAngle) / section.horizontal);
        const vertex = this.vertex(point, angle);
        const result = { ...point, x: vertex.x, y: Math.hypot(vertex.y, vertex.z) };
        if (this.rectangular) {
            const weight = Math.sin(angle) ** 2;
            for (const key of ['z', 'S', 'h', 'angle']) {
                result[key] = point[key] * (1 - weight) + point.vertical[key] * weight;
            }
        }
        return result;
    }
}

class DirectionalHornGeometry extends DualHornGeometry {
    constructor(points, params) {
        super(points, params);
        if (params.throatShape !== 'rectangle' || params.mouthShape !== 'rectangle') {
            throw new RangeError('Le modèle directionnel exige une gorge et une bouche rectangulaires.');
        }
        const progress = DualHornGeometry.progressFor(points);
        this.referenceProgress = progress;
        this.pointProgress = new WeakMap(points.map((point, index) => [point, progress[index]]));
        const corner = Math.atan2(params.throatHeight, params.throatWidth);
        const angles = Array.from({ length: 19 }, (_, i) => i * Math.PI / 36);
        if (!angles.some(angle => Math.abs(angle - corner) < 1e-10)) angles.push(corner);
        angles.sort((a, b) => a - b);
        const area = params.throatWidth * params.throatHeight;
        this.profiles = angles.map(angle => {
            const radius = this.throatRadius(angle);
            const calculator = new HornCalculator({
                ...params, d_throat: 2 * radius, F: area / (radius * radius), planarThroat: true
            });
            const result = calculator.calculate();
            if (!result.success) {
                throw new Error(`Plan directionnel ${(angle * 180 / Math.PI).toFixed(2)}° : ${result.message}`);
            }
            if (calculator.results.some(point => point.y <= 0)) {
                throw new RangeError(`Le plan directionnel ${(angle * 180 / Math.PI).toFixed(2)}° traverse l’axe.`);
            }
            return { angle, points: calculator.results, progress: DualHornGeometry.progressFor(calculator.results), radius };
        });
    }

    throatRadius(angle) {
        const cosine = Math.abs(Math.cos(angle)), sine = Math.abs(Math.sin(angle));
        return Math.min(cosine < 1e-14 ? Infinity : this.params.throatWidth / (2 * cosine),
            sine < 1e-14 ? Infinity : this.params.throatHeight / (2 * sine));
    }

    sampleProfile(profile, progress) {
        progress = DualHornGeometry.matchingProgress(progress, this.referenceProgress, profile.progress);
        let low = 0, high = profile.progress.length - 1;
        while (low + 1 < high) {
            const mid = Math.floor((low + high) / 2);
            if (profile.progress[mid] < progress) low = mid;
            else high = mid;
        }
        const difference = profile.progress[high] - profile.progress[low];
        if (!(difference > 0)) throw new RangeError('Progression directionnelle invalide.');
        const fraction = Math.max(0, Math.min(1, (progress - profile.progress[low]) / difference));
        const a = profile.points[low], b = profile.points[high];
        const sample = {};
        for (const key of ['x', 'y', 'z', 'S', 'h', 'angle']) {
            sample[key] = a[key] + fraction * (b[key] - a[key]);
        }
        return sample;
    }

    directional(point, angle) {
        const progress = this.pointProgress.get(point);
        if (progress === undefined) throw new RangeError('Point directionnel inconnu.');
        const direction = Math.atan2(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)));
        let upper = 1;
        while (upper < this.profiles.length - 1 && this.profiles[upper].angle < direction) upper++;
        const low = this.profiles[upper - 1], high = this.profiles[upper];
        const fraction = Math.max(0, Math.min(1, (direction - low.angle) / (high.angle - low.angle)));
        const a = this.sampleProfile(low, progress), b = this.sampleProfile(high, progress);
        const result = {};
        for (const key of ['x', 'y', 'z', 'S', 'h', 'angle']) {
            result[key] = a[key] + fraction * (b[key] - a[key]);
        }
        const interpolatedRadius = low.radius + fraction * (high.radius - low.radius);
        result.y *= this.throatRadius(direction) / interpolatedRadius;
        return result;
    }

    vertex(point, angle) {
        const section = this.section(point);
        const direction = Math.atan2(section.vertical * Math.sin(angle), section.horizontal * Math.cos(angle));
        const sample = this.directional(point, direction);
        const horizontalScale = section.horizontal / Math.abs(point.y);
        const verticalScale = section.vertical / Math.abs(point.vertical.y);
        const scale = 1 / Math.hypot(Math.cos(direction) / horizontalScale, Math.sin(direction) / verticalScale);
        return {
            x: sample.x,
            y: sample.y * scale * Math.sin(direction),
            z: sample.y * scale * Math.cos(direction)
        };
    }

    project(point, plane) {
        const section = this.section(point);
        const planeAngle = HornGeometry.planeAngle(plane);
        const angle = Math.atan2(Math.sin(planeAngle) / section.vertical, Math.cos(planeAngle) / section.horizontal);
        const vertex = this.vertex(point, angle);
        const reference = this.directional(point, planeAngle);
        return { ...point, ...reference, x: vertex.x, y: Math.hypot(vertex.y, vertex.z) };
    }
}

class FlangeHoleError extends RangeError {}

class MountingFlange {
    static boltPatterns = {
        bc2: { count: 2, circle: 76, clearance: 6.6 },
        bc3: { count: 3, circle: 57, clearance: 6.6 },
        jbl4: { count: 4, circle: 101.6, clearance: 7 },
        ev4: { count: 4, circle: 88.9, clearance: 7 }
    };

    constructor(shape, width, height, thickness, points, geometry, boltPattern = null) {
        this.shape = shape;
        this.width = width;
        this.height = height;
        this.thickness = thickness;
        if (!['round', 'rectangle'].includes(shape) || ![width, height, thickness].every(Number.isFinite) ||
            width <= 0 || height <= 0 || thickness <= 0 || points.length < 2) {
            throw new RangeError('Dimensions de flange invalides.');
        }
        this.x = points[0].x;
        this.start = [];
        this.end = [];
        this.holes = [];
        let maxBoreRadius = 0;
        let maxBoreHorizontal = 0, maxBoreVertical = 0;
        const recordBore = vertex => {
            maxBoreHorizontal = Math.max(maxBoreHorizontal, Math.abs(vertex.z));
            maxBoreVertical = Math.max(maxBoreVertical, Math.abs(vertex.y));
        };
        const sides = 48;
        for (let j = 0; j < sides; j++) {
            const angle = 2 * Math.PI * j / sides;
            const vertex = point => geometry ? geometry.vertex(point, angle) : {
                x: point.x, y: point.y * Math.sin(angle), z: point.y * Math.cos(angle)
            };
            const start = vertex(points[0]);
            maxBoreRadius = Math.max(maxBoreRadius, Math.hypot(start.y, start.z));
            recordBore(start);
            if (Math.abs(start.x - this.x) > 1e-7 || !this.contains(start)) {
                throw new RangeError('La flange doit entourer la gorge et son profil sur toute son épaisseur.');
            }
            this.start.push(start);
            let previous = start;
            let end = null;
            for (let i = 1; i < points.length; i++) {
                const current = vertex(points[i]);
                if (current.x <= previous.x) break;
                if (current.x >= this.x + thickness) {
                    const fraction = (this.x + thickness - previous.x) / (current.x - previous.x);
                    end = {
                        x: this.x + thickness,
                        y: previous.y + fraction * (current.y - previous.y),
                        z: previous.z + fraction * (current.z - previous.z)
                    };
                    maxBoreRadius = Math.max(maxBoreRadius, Math.hypot(end.y, end.z));
                    recordBore(end);
                    break;
                }
                if (!this.contains(current)) break;
                maxBoreRadius = Math.max(maxBoreRadius, Math.hypot(current.y, current.z));
                recordBore(current);
                previous = current;
            }
            if (!end || !this.contains(end)) {
                throw new RangeError('La flange doit entourer la gorge et son profil sur toute son épaisseur.');
            }
            this.end.push(end);
        }
        if (boltPattern) {
            const diameter = boltPattern.diameter;
            if (!Number.isFinite(diameter) || diameter <= 0) {
                throw new FlangeHoleError('Dimensions ou rotation des trous invalides.');
            }
            const radius = diameter / 2;
            let holes;
            if (['axes', 'corners'].includes(boltPattern.name)) {
                const { offsetX, offsetY } = boltPattern;
                const count = boltPattern.count ?? 4;
                const corners = boltPattern.name === 'corners';
                const pair = boltPattern.pair ?? (corners ? 'positive' : 'horizontal');
                const useX = corners || count === 4 || pair === 'horizontal';
                const useY = corners || count === 4 || pair === 'vertical';
                if (shape !== 'rectangle' || ![2, 4].includes(count) ||
                    !(corners ? ['positive', 'negative'] : ['horizontal', 'vertical']).includes(pair) ||
                    (useX && (!Number.isFinite(offsetX) || offsetX <= 0)) ||
                    (useY && (!Number.isFinite(offsetY) || offsetY <= 0))) {
                    throw new FlangeHoleError('Dimensions ou rotation des trous invalides.');
                }
                if (corners) {
                    const sign = pair === 'negative' ? -1 : 1;
                    holes = count === 4 ? [
                        { y: offsetY, z: offsetX, radius }, { y: offsetY, z: -offsetX, radius },
                        { y: -offsetY, z: -offsetX, radius }, { y: -offsetY, z: offsetX, radius }
                    ] : [
                        { y: offsetY, z: sign * offsetX, radius },
                        { y: -offsetY, z: -sign * offsetX, radius }
                    ];
                } else {
                    holes = [];
                    if (useX) holes.push({ y: 0, z: offsetX, radius }, { y: 0, z: -offsetX, radius });
                    if (useY) holes.push({ y: offsetY, z: 0, radius }, { y: -offsetY, z: 0, radius });
                }
                if (holes.some((hole, i) =>
                    Math.hypot(Math.max(Math.abs(hole.z) - maxBoreHorizontal, 0),
                        Math.max(Math.abs(hole.y) - maxBoreVertical, 0)) <= radius ||
                    holes.slice(i + 1).some(other => Math.hypot(hole.z - other.z, hole.y - other.y) <= diameter))) {
                    throw new FlangeHoleError('Les trous touchent la gorge ou se chevauchent : modifiez le perçage ou la gorge.');
                }
            } else {
                const preset = boltPattern.name === 'custom' ? boltPattern : MountingFlange.boltPatterns[boltPattern.name];
                const rotation = boltPattern.rotation;
                if (!preset || !Number.isFinite(preset.circle) || preset.circle <= 0 ||
                    !Number.isInteger(preset.count) || preset.count < 1 || preset.count > 100 ||
                    !Number.isFinite(rotation) || rotation < 0 || rotation > 90) {
                    throw new FlangeHoleError('Dimensions ou rotation des trous invalides.');
                }
                const circleRadius = preset.circle / 2;
                if (circleRadius - radius <= maxBoreRadius ||
                    (preset.count > 1 && 2 * circleRadius * Math.sin(Math.PI / preset.count) <= diameter)) {
                    throw new FlangeHoleError('Les trous touchent la gorge ou se chevauchent : modifiez le perçage ou la gorge.');
                }
                holes = Array.from({ length: preset.count }, (_, i) => {
                    const angle = rotation * Math.PI / 180 + 2 * Math.PI * i / preset.count;
                    return { y: circleRadius * Math.sin(angle), z: circleRadius * Math.cos(angle), radius };
                });
            }
            for (const hole of holes) {
                const inside = shape === 'round'
                    ? Math.hypot(hole.y, hole.z) + radius < width / 2
                    : Math.abs(hole.y) + radius < height / 2 && Math.abs(hole.z) + radius < width / 2;
                if (!inside) throw new FlangeHoleError(['axes', 'corners'].includes(boltPattern.name)
                    ? 'Les trous dépassent de la flange : augmentez ses dimensions ou réduisez les décalages.'
                    : 'Les trous dépassent de la flange : augmentez ses dimensions ou changez la rotation.');
                this.holes.push(hole);
            }
        }
    }

    contains(vertex) {
        return this.shape === 'round'
            ? Math.hypot(vertex.y, vertex.z) < this.width / 2
            : Math.abs(vertex.z) < this.width / 2 && Math.abs(vertex.y) < this.height / 2;
    }

    projectedHoles(angle) {
        return this.holes.map(hole => {
            const center = hole.z * Math.cos(angle) + hole.y * Math.sin(angle);
            return [center - hole.radius, center + hole.radius];
        });
    }

    section(angle) {
        return { outer: this.shape === 'round' ? this.width / 2 :
            Math.min(Math.abs(Math.cos(angle)) < 1e-12 ? Infinity : this.width / (2 * Math.abs(Math.cos(angle))),
                Math.abs(Math.sin(angle)) < 1e-12 ? Infinity : this.height / (2 * Math.abs(Math.sin(angle)))) };
    }

    profileSection(points) {
        const endX = this.x + this.thickness;
        const section = [points[0]];
        for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i];
            if (b.x <= a.x) break;
            if (b.x >= endX) {
                const fraction = (endX - a.x) / (b.x - a.x);
                section.push({ x: endX, y: a.y + fraction * (b.y - a.y) });
                return section;
            }
            section.push(b);
        }
        throw new RangeError('La flange doit entourer la gorge et son profil sur toute son épaisseur.');
    }

    hornSection(points) {
        const inner = this.profileSection(points);
        const end = inner[inner.length - 1];
        const remaining = points.slice(inner.length - 1);
        if (remaining[0].x === end.x) remaining.shift();
        return [end, ...remaining];
    }

    appendMesh(vertices, faces, sides) {
        const start = vertices.length;
        for (let ring = 0; ring < 4; ring++) {
            for (let j = 0; j < sides; j++) {
                const angle = 2 * Math.PI * j / sides;
                const cosine = Math.cos(angle), sine = Math.sin(angle);
                const factor = this.shape === 'round' ? 1 : 1 / Math.max(Math.abs(cosine), Math.abs(sine));
                vertices.push(ring === 0 ? { ...this.start[j] } : ring === 3 ? { ...this.end[j] } : {
                    x: this.x + (ring === 2 ? this.thickness : 0),
                    y: this.height / 2 * sine * factor,
                    z: this.width / 2 * cosine * factor
                });
            }
        }
        for (let i = 0; i < 3; i++) {
            for (let j = 0; j < sides; j++) {
                const next = (j + 1) % sides;
                faces.push([start + i * sides + j, start + i * sides + next,
                    start + (i + 1) * sides + next, start + (i + 1) * sides + j]);
            }
        }
    }
}

class HornProfile3D {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.vertices = [];
        this.faces = [];
        this.wallFaces = new Set();
        this.wallConflictFaces = new Set();
        this.outerVertexStart = null;
        this.conflictSegments = [];
        this.yaw = 0.65;
        this.pitch = -0.35;
        this.zoom = 1;
        this.frame = null;
        this.drag = null;

        canvas.addEventListener('pointerdown', event => {
            if (event.button !== 0 || !this.faces.length) return;
            this.drag = { x: event.clientX, y: event.clientY, id: event.pointerId };
            canvas.setPointerCapture(event.pointerId);
            canvas.classList.add('dragging');
        });
        canvas.addEventListener('pointermove', event => {
            if (!this.drag || event.pointerId !== this.drag.id) return;
            this.yaw += (event.clientX - this.drag.x) * 0.01;
            this.pitch += (event.clientY - this.drag.y) * 0.01;
            this.drag.x = event.clientX;
            this.drag.y = event.clientY;
            this.requestDraw();
        });
        const endDrag = event => {
            if (this.drag && event.pointerId === this.drag.id) {
                this.drag = null;
                canvas.classList.remove('dragging');
            }
        };
        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);
        canvas.addEventListener('lostpointercapture', endDrag);
        canvas.addEventListener('wheel', event => {
            if (!this.faces.length) return;
            event.preventDefault();
            this.zoom = Math.max(0.5, Math.min(3, this.zoom * Math.exp(-event.deltaY * 0.001)));
            this.requestDraw();
        }, { passive: false });
        canvas.addEventListener('keydown', event => {
            const step = 0.1;
            if (event.key === 'ArrowLeft') this.yaw -= step;
            else if (event.key === 'ArrowRight') this.yaw += step;
            else if (event.key === 'ArrowUp') this.pitch -= step;
            else if (event.key === 'ArrowDown') this.pitch += step;
            else return;
            event.preventDefault();
            this.requestDraw();
        });
    }

    setProfile(points, shapeFactor, rollPoints = [], geometry = null, flange = null, wallThickness = 0) {
        if (!Number.isFinite(wallThickness) || wallThickness < 0) {
            throw new RangeError('Épaisseur de paroi invalide.');
        }
        this.vertices = [];
        this.faces = [];
        this.flangeFaces = new Set();
        this.wallFaces = new Set();
        this.wallConflictFaces = new Set();
        this.outerVertexStart = null;
        this.hornVertexCount = 0;
        this.profileRingCount = 0;
        this.flange = flange;
        if (points.length < 2) return;
        const selected = new Map();
        const count = Math.min(points.length, 240);
        for (let i = 0; i < count; i++) {
            const index = Math.round(i * (points.length - 1) / (count - 1));
            selected.set(index, points[index]);
        }
        points.forEach((point, index) => {
            if (point.driverJoin && index > 0) {
                const prefixSamples = Math.min(index, 32);
                for (let sample = 0; sample <= prefixSamples; sample++) {
                    const anchor = Math.round(sample * index / prefixSamples);
                    selected.set(anchor, points[anchor]);
                }
                // Keep normals stable across the change in sampling density.
                for (const anchor of [1, index - 3, index - 2, index - 1, index, index + 1]) {
                    if (anchor >= 0 && anchor < points.length) selected.set(anchor, points[anchor]);
                }
            }
        });
        if (!geometry && shapeFactor === Math.PI && rollPoints.length) {
            for (let i = rollPoints.length - 1; i >= Math.max(0, rollPoints.length - 56); i -= 2) {
                const target = rollPoints[i];
                let nearest = 0, distance = Infinity;
                for (let j = 0; j < points.length; j++) {
                    const d = Math.hypot(points[j].x - target.x, points[j].y - target.y);
                    if (d < distance) { distance = d; nearest = j; }
                }
                for (const index of [nearest - 1, nearest, nearest + 1]) {
                    if (index >= 0 && index < points.length) selected.set(index, points[index]);
                }
            }
            const join = rollPoints[rollPoints.length - 1];
            let best = Infinity, location = 0;
            for (let i = 0; i < points.length - 1; i++) {
                const a = points[i], b = points[i + 1];
                const dx = b.x - a.x, dy = b.y - a.y;
                const length = dx * dx + dy * dy;
                if (!length) continue;
                const t = Math.max(0, Math.min(1, ((join.x - a.x) * dx + (join.y - a.y) * dy) / length));
                const distance = Math.hypot(join.x - a.x - t * dx, join.y - a.y - t * dy);
                if (distance < best) { best = distance; location = i + t; }
            }
            if (best <= 1e-7 * Math.max(1, Math.abs(join.x), Math.abs(join.y))) selected.set(location, join);
        }
        const samples = [...selected].sort((a, b) => a[0] - b[0]).map(entry => entry[1]);
        this.profileRingCount = samples.length;
        const rollRings = Math.min(rollPoints.length, 90);
        for (let i = 0; i < rollRings; i++) {
            samples.push(rollPoints[Math.round(i * (rollPoints.length - 1) / (rollRings - 1 || 1))]);
        }
        const rings = samples.length;
        const sides = 48;
        if (rings < 2) return;
        this.hornVertexCount = rings * sides;

        const innerVertices = [];
        const crossed = Array(sides).fill(false);
        for (let i = 0; i < rings; i++) {
            const point = samples[i];
            for (let j = 0; j < sides; j++) {
                const angle = 2 * Math.PI * j / sides;
                let vertex;
                if (geometry) vertex = geometry.vertex(point, angle);
                else {
                    let y = Math.sin(angle), z = Math.cos(angle);
                    if (shapeFactor === 4) {
                        const divisor = Math.max(Math.abs(y), Math.abs(z));
                        y /= divisor;
                        z /= divisor;
                    }
                    vertex = { x: point.x, y: point.y * y, z: point.y * z };
                }
                if (flange) {
                    if (!crossed[j] && vertex.x >= flange.x + flange.thickness) crossed[j] = true;
                    innerVertices.push(crossed[j] ? { ...flange.end[j] } : { ...vertex });
                    this.vertices.push(crossed[j] ? vertex : { ...flange.end[j] });
                } else this.vertices.push(vertex);
            }
        }
        if (flange) {
            const start = this.vertices.length;
            this.vertices.push(...innerVertices);
            for (let i = 0; i < rings - 1; i++) {
                for (let j = 0; j < sides; j++) {
                    const next = (j + 1) % sides;
                    this.flangeFaces.add(this.faces.length);
                    this.faces.push([start + i * sides + j, start + i * sides + next,
                        start + (i + 1) * sides + next, start + (i + 1) * sides + j]);
                }
            }
            const firstFace = this.faces.length;
            flange.appendMesh(this.vertices, this.faces, sides);
            for (let i = firstFace; i < this.faces.length; i++) this.flangeFaces.add(i);
        }
        const firstHornFace = this.faces.length;
        for (let i = 0; i < rings - 1; i++) {
            for (let j = 0; j < sides; j++) {
                const next = (j + 1) % sides;
                this.faces.push([i * sides + j, i * sides + next, (i + 1) * sides + next, (i + 1) * sides + j]);
            }
        }
        if (wallThickness > 0) this.addWallThickness(rings, sides, firstHornFace, wallThickness);
        const minX = this.vertices.reduce((min, vertex) => Math.min(min, vertex.x), Infinity);
        const maxX = this.vertices.reduce((max, vertex) => Math.max(max, vertex.x), -Infinity);
        const radius = this.vertices.reduce((max, vertex) => Math.max(max, Math.hypot(vertex.y, vertex.z)), 0);
        this.centerX = (minX + maxX) / 2;
        const extent = Math.hypot((maxX - minX) / 2, radius);
        if (!Number.isFinite(extent) || !Number.isFinite(this.centerX)) {
            throw new RangeError('L’épaisseur dépasse les limites numériques de la vue 3D.');
        }
        this.scale = extent > 0 ? Math.min(this.canvas.width, this.canvas.height) * 0.43 / extent : 1;
        for (const vertex of this.vertices) vertex.x -= this.centerX;
    }

    addWallThickness(rings, sides, firstHornFace, thickness) {
        const count = rings * sides;
        const normals = Array.from({ length: count }, () => ({ x: 0, y: 0, z: 0 }));
        const hornFaces = this.faces.slice(firstHornFace);
        for (const indices of hornFaces) {
            const [a, b, , d] = indices.map(index => this.vertices[index]);
            const ux = d.x - a.x, uy = d.y - a.y, uz = d.z - a.z;
            const vx = b.x - a.x, vy = b.y - a.y, vz = b.z - a.z;
            const normal = { x: uy * vz - uz * vy, y: uz * vx - ux * vz, z: ux * vy - uy * vx };
            for (const index of indices) {
                normals[index].x += normal.x;
                normals[index].y += normal.y;
                normals[index].z += normal.z;
            }
        }
        const outerStart = this.vertices.length;
        this.outerVertexStart = outerStart;
        for (let index = 0; index < count; index++) {
            let normal = normals[index];
            // Rings inside the flange collapse onto the junction.
            if (Math.hypot(normal.x, normal.y, normal.z) < 1e-12) {
                for (let ring = 0; ring < rings; ring++) {
                    const candidate = normals[ring * sides + index % sides];
                    if (Math.hypot(candidate.x, candidate.y, candidate.z) >= 1e-12) {
                        normal = candidate;
                        break;
                    }
                }
            }
            const length = Math.hypot(normal.x, normal.y, normal.z);
            if (length < 1e-12) throw new RangeError('Impossible de calculer l’épaisseur sur ce profil dégénéré.');
            const vertex = this.vertices[index];
            this.vertices.push({
                x: vertex.x + thickness * (normal.x / length),
                y: vertex.y + thickness * (normal.y / length),
                z: vertex.z + thickness * (normal.z / length)
            });
        }
        for (const indices of hornFaces) {
            this.wallFaces.add(this.faces.length);
            this.faces.push(indices.slice().reverse().map(index => outerStart + index));
        }
        for (const ring of [0, rings - 1]) {
            for (let j = 0; j < sides; j++) {
                const a = ring * sides + j;
                const b = ring * sides + (j + 1) % sides;
                this.wallFaces.add(this.faces.length);
                this.faces.push([a, b, outerStart + b, outerStart + a]);
            }
        }
    }

    wallSection(angle, includeFaces = false) {
        const cosine = Math.cos(angle), sine = Math.sin(angle);
        const segments = [];
        const distance = vertex => vertex.z * sine - vertex.y * cosine;
        const project = vertex => ({
            x: vertex.x + this.centerX,
            y: vertex.z * cosine + vertex.y * sine
        });
        for (const index of this.wallFaces) {
            const [a, b, c, d] = this.faces[index].map(i => this.vertices[i]);
            for (const triangle of [[a, b, c], [a, c, d]]) {
                const points = [];
                for (let i = 0; i < 3; i++) {
                    const start = triangle[i], end = triangle[(i + 1) % 3];
                    const s = distance(start), e = distance(end);
                    if (Math.abs(s) < 1e-9) points.push(project(start));
                    if ((s < -1e-9 && e > 1e-9) || (s > 1e-9 && e < -1e-9)) {
                        const t = s / (s - e);
                        points.push(project({
                            x: start.x + t * (end.x - start.x),
                            y: start.y + t * (end.y - start.y),
                            z: start.z + t * (end.z - start.z)
                        }));
                    }
                }
                const unique = points.filter((p, i) => points.findIndex(q =>
                    Math.hypot(p.x - q.x, p.y - q.y) < 1e-9) === i);
                if (unique.length === 2) segments.push(includeFaces ? { points: unique, faceIndex: index } : unique);
            }
        }
        return segments;
    }

    wallSectionCrossingAngle() {
        this.wallConflictFaces.clear();
        let firstAngle = null;
        const cross = (ax, ay, bx, by) => ax * by - ay * bx;
        for (let angle = 0; angle <= 90; angle += 7.5) {
            const segments = this.wallSection(angle * Math.PI / 180, true).map(({ points: [a, b], faceIndex }) => ({
                a, b, faceIndex, minX: Math.min(a.x, b.x), maxX: Math.max(a.x, b.x),
                minY: Math.min(a.y, b.y), maxY: Math.max(a.y, b.y)
            })).sort((a, b) => a.minX - b.minX);
            for (let i = 0; i < segments.length; i++) {
                const a = segments[i];
                for (let j = i + 1; j < segments.length && segments[j].minX <= a.maxX; j++) {
                    const b = segments[j];
                    if (a.maxY < b.minY || b.maxY < a.minY) continue;
                    const rx = a.b.x - a.a.x, ry = a.b.y - a.a.y;
                    const sx = b.b.x - b.a.x, sy = b.b.y - b.a.y;
                    const denominator = cross(rx, ry, sx, sy);
                    if (!denominator) continue;
                    const dx = b.a.x - a.a.x, dy = b.a.y - a.a.y;
                    const t = cross(dx, dy, sx, sy) / denominator;
                    const u = cross(dx, dy, rx, ry) / denominator;
                    if (t > 1e-7 && t < 1 - 1e-7 && u > 1e-7 && u < 1 - 1e-7) {
                        if (firstAngle === null) firstAngle = angle;
                        this.wallConflictFaces.add(a.faceIndex);
                        this.wallConflictFaces.add(b.faceIndex);
                    }
                }
            }
        }
        return firstAngle;
    }

    clear() {
        this.vertices = [];
        this.faces = [];
        this.wallFaces = new Set();
        this.wallConflictFaces = new Set();
        this.outerVertexStart = null;
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }

    resetView() {
        this.yaw = 0.65;
        this.pitch = -0.35;
        this.zoom = 1;
        this.requestDraw();
    }

    requestDraw() {
        if (this.frame !== null) return;
        this.frame = requestAnimationFrame(() => {
            this.frame = null;
            this.draw();
        });
    }

    draw() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;
        ctx.clearRect(0, 0, width, height);
        ctx.fillStyle = '#0c0e0d';
        ctx.fillRect(0, 0, width, height);
        if (!this.faces.length) return;

        const cosYaw = Math.cos(this.yaw);
        const sinYaw = Math.sin(this.yaw);
        const cosPitch = Math.cos(this.pitch);
        const sinPitch = Math.sin(this.pitch);
        const scale = this.scale * this.zoom;
        const project = vertex => {
            const x = cosYaw * vertex.x + sinYaw * vertex.z;
            const z = -sinYaw * vertex.x + cosYaw * vertex.z;
            return {
                x: width / 2 + x * scale,
                y: height / 2 - (cosPitch * vertex.y - sinPitch * z) * scale,
                z: sinPitch * vertex.y + cosPitch * z
            };
        };
        const vertices = this.vertices.map(project);
        const faces = this.faces.map((indices, index) => ({
            indices,
            flange: this.flangeFaces && this.flangeFaces.has(index),
            wall: this.wallFaces && this.wallFaces.has(index),
            conflict: this.wallConflictFaces.has(index),
            flangeEnd: this.flange && this.flangeFaces?.has(index) &&
                indices.every(i => Math.abs(this.vertices[i].x + this.centerX - this.flange.x) < 1e-7 ||
                    Math.abs(this.vertices[i].x + this.centerX - this.flange.x - this.flange.thickness) < 1e-7) &&
                indices.every(i => Math.abs(this.vertices[i].x - this.vertices[indices[0]].x) < 1e-7),
            depth: indices.reduce((sum, index) => sum + vertices[index].z, 0) / 4
        }));
        const holes = this.flange?.holes || [];
        for (const hole of holes) {
            const start = vertices.length;
            for (const x of [this.flange.x, this.flange.x + this.flange.thickness]) {
                for (let i = 0; i < 24; i++) {
                    const angle = 2 * Math.PI * i / 24;
                    vertices.push(project({ x: x - this.centerX,
                        y: hole.y + hole.radius * Math.sin(angle), z: hole.z + hole.radius * Math.cos(angle) }));
                }
            }
            for (let i = 0; i < 24; i++) {
                const next = (i + 1) % 24;
                const indices = [start + i, start + next, start + 24 + next, start + 24 + i];
                faces.push({ indices, flange: true, depth: indices.reduce((sum, index) => sum + vertices[index].z, 0) / 4 });
            }
        }
        faces.sort((a, b) => a.depth - b.depth);

        for (const face of faces) {
            const [a, b, c, d] = face.indices.map(index => vertices[index]);
            const ux = b.x - a.x, uy = b.y - a.y, uz = (b.z - a.z) * scale;
            const vx = c.x - a.x, vy = c.y - a.y, vz = (c.z - a.z) * scale;
            const nx = uy * vz - uz * vy;
            const ny = uz * vx - ux * vz;
            const nz = ux * vy - uy * vx;
            const normalLength = Math.hypot(nx, ny, nz);
            const light = normalLength ? Math.abs((nx * 0.35 - ny * 0.45 + nz * 0.82) / normalLength) : 0;
            const brightness = 0.55 + 0.45 * Math.min(1, light);
            const color = face.conflict ? [255, 75, 75]
                : face.flange ? [243, 212, 139] : face.wall ? [128, 161, 35] : [165, 207, 45];
            ctx.fillStyle = `rgb(${color.map(component => Math.round(component * brightness)).join(',')})`;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 0.3;
            if (face.flangeEnd && holes.length) {
                ctx.save();
                ctx.beginPath();
                ctx.rect(0, 0, width, height);
                const x = this.vertices[face.indices[0]].x;
                for (const hole of holes) {
                    for (let i = 0; i < 24; i++) {
                        const angle = 2 * Math.PI * i / 24;
                        const p = project({ x, y: hole.y + hole.radius * Math.sin(angle),
                            z: hole.z + hole.radius * Math.cos(angle) });
                        if (i === 0) ctx.moveTo(p.x, p.y);
                        else ctx.lineTo(p.x, p.y);
                    }
                    ctx.closePath();
                }
                ctx.clip('evenodd');
            }
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.lineTo(c.x, c.y);
            ctx.lineTo(d.x, d.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            if (face.flangeEnd && holes.length) ctx.restore();
        }
        if (this.wallConflictFaces.size) {
            ctx.save();
            ctx.fillStyle = 'rgba(255, 75, 75, 0.4)';
            ctx.strokeStyle = '#ff4b4b';
            ctx.lineWidth = 1.5;
            for (const index of this.wallConflictFaces) {
                ctx.beginPath();
                this.faces[index].forEach((vertexIndex, corner) => {
                    const point = vertices[vertexIndex];
                    if (corner === 0) ctx.moveTo(point.x, point.y);
                    else ctx.lineTo(point.x, point.y);
                });
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }
            ctx.restore();
        }
        if (this.conflictSegments.length) {
            ctx.save();
            ctx.strokeStyle = '#ff4b4b';
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);
            ctx.beginPath();
            for (const [a, b] of this.conflictSegments) {
                for (let i = 0; i < 8; i++) {
                    const angle = 2 * Math.PI * i / 8;
                    const project = point => {
                        const vx = point.x - this.centerX;
                        const vy = point.y * Math.sin(angle), vz = point.y * Math.cos(angle);
                        const x = cosYaw * vx + sinYaw * vz;
                        const z = -sinYaw * vx + cosYaw * vz;
                        return [width / 2 + x * scale, height / 2 - (cosPitch * vy - sinPitch * z) * scale];
                    };
                    const start = project(a), end = project(b);
                    ctx.moveTo(start[0], start[1]);
                    ctx.lineTo(end[0], end[1]);
                }
            }
            ctx.stroke();
            ctx.restore();
        }
    }
}
