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
        return progress.map(value => value / total);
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
            const target = horizontalProgress[pointIndex];
            if (target === 0) return { ...point, vertical: vertical[0] };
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

class DirectionalHornGeometry extends DualHornGeometry {
    constructor(points, params) {
        super(points, params);
        if (params.throatShape !== 'rectangle' || params.mouthShape !== 'rectangle') {
            throw new RangeError('Le modèle directionnel exige une gorge et une bouche rectangulaires.');
        }
        const progress = DualHornGeometry.progressFor(points);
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

class MountingFlange {
    constructor(shape, width, height, thickness, points, geometry) {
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
        const sides = 48;
        for (let j = 0; j < sides; j++) {
            const angle = 2 * Math.PI * j / sides;
            const vertex = point => geometry ? geometry.vertex(point, angle) : {
                x: point.x, y: point.y * Math.sin(angle), z: point.y * Math.cos(angle)
            };
            const start = vertex(points[0]);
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
                    break;
                }
                if (!this.contains(current)) break;
                previous = current;
            }
            if (!end || !this.contains(end)) {
                throw new RangeError('La flange doit entourer la gorge et son profil sur toute son épaisseur.');
            }
            this.end.push(end);
        }
    }

    contains(vertex) {
        return this.shape === 'round'
            ? Math.hypot(vertex.y, vertex.z) < this.width / 2
            : Math.abs(vertex.z) < this.width / 2 && Math.abs(vertex.y) < this.height / 2;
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

    setProfile(points, shapeFactor, rollPoints = [], geometry = null, flange = null) {
        this.vertices = [];
        this.faces = [];
        this.flangeFaces = new Set();
        if (points.length < 2) return;
        const samples = [];
        const profileRings = Math.min(points.length, 240);
        for (let i = 0; i < profileRings; i++) {
            samples.push(points[Math.round(i * (points.length - 1) / (profileRings - 1))]);
        }
        const rollRings = Math.min(rollPoints.length, 90);
        for (let i = 0; i < rollRings; i++) {
            samples.push(rollPoints[Math.round(i * (rollPoints.length - 1) / (rollRings - 1 || 1))]);
        }
        const rings = samples.length;
        const sides = 48;
        if (rings < 2) return;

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
        const minX = this.vertices.reduce((min, vertex) => Math.min(min, vertex.x), Infinity);
        const maxX = this.vertices.reduce((max, vertex) => Math.max(max, vertex.x), -Infinity);
        const radius = this.vertices.reduce((max, vertex) => Math.max(max, Math.hypot(vertex.y, vertex.z)), 0);
        const centerX = (minX + maxX) / 2;
        const extent = Math.hypot((maxX - minX) / 2, radius);
        this.scale = extent > 0 ? Math.min(this.canvas.width, this.canvas.height) * 0.43 / extent : 1;
        for (const vertex of this.vertices) vertex.x -= centerX;
        for (let i = 0; i < rings - 1; i++) {
            for (let j = 0; j < sides; j++) {
                const next = (j + 1) % sides;
                this.faces.push([i * sides + j, i * sides + next, (i + 1) * sides + next, (i + 1) * sides + j]);
            }
        }
    }

    clear() {
        this.vertices = [];
        this.faces = [];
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
        const vertices = this.vertices.map(vertex => {
            const x = cosYaw * vertex.x + sinYaw * vertex.z;
            const z = -sinYaw * vertex.x + cosYaw * vertex.z;
            return {
                x: width / 2 + x * scale,
                y: height / 2 - (cosPitch * vertex.y - sinPitch * z) * scale,
                z: sinPitch * vertex.y + cosPitch * z
            };
        });
        const faces = this.faces.map((indices, index) => ({
            indices,
            flange: this.flangeFaces && this.flangeFaces.has(index),
            depth: indices.reduce((sum, index) => sum + vertices[index].z, 0) / 4
        }));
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
            const color = face.flange ? [243, 212, 139] : [165, 207, 45];
            ctx.fillStyle = `rgb(${color.map(component => Math.round(component * brightness)).join(',')})`;
            ctx.strokeStyle = ctx.fillStyle;
            ctx.lineWidth = 0.3;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.lineTo(c.x, c.y);
            ctx.lineTo(d.x, d.y);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        }
    }
}
