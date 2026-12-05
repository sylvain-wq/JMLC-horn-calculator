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

    setProfile(points, shapeFactor, rollPoints = []) {
        this.vertices = [];
        this.faces = [];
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

        const geometry = points.concat(rollPoints);
        const minX = Math.min(...geometry.map(point => point.x));
        const maxX = Math.max(...geometry.map(point => point.x));
        const radius = Math.max(...geometry.map(point => Math.abs(point.y)));
        const centerX = (minX + maxX) / 2;
        const extent = Math.hypot((maxX - minX) / 2, shapeFactor === 4 ? radius * Math.SQRT2 : radius);
        this.scale = extent > 0 ? Math.min(this.canvas.width, this.canvas.height) * 0.43 / extent : 1;

        for (let i = 0; i < rings; i++) {
            const point = samples[i];
            for (let j = 0; j < sides; j++) {
                const angle = 2 * Math.PI * j / sides;
                let y = Math.cos(angle);
                let z = Math.sin(angle);
                if (shapeFactor === 4) {
                    const divisor = Math.max(Math.abs(y), Math.abs(z));
                    y /= divisor;
                    z /= divisor;
                }
                this.vertices.push({ x: point.x - centerX, y: point.y * y, z: point.y * z });
            }
        }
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
        const faces = this.faces.map(indices => ({
            indices,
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
            ctx.fillStyle = `rgb(${Math.round(165 * brightness)}, ${Math.round(207 * brightness)}, ${Math.round(45 * brightness)})`;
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
