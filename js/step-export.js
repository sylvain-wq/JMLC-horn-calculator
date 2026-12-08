/**
 * STEP solids use the complete 3D profile, independently of the 2D export slice.
 */
class StepInteriorError extends Error {
    constructor(segments) {
        super('La paroi empiète sur le profil intérieur : réduisez l’épaisseur ou modifiez le repli.');
        this.segments = segments;
    }
}

class StepExporter {
    static kernelPromise = null;

    static loadScript(path) {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = path;
            script.onload = resolve;
            script.onerror = () => {
                script.remove();
                reject(new Error('Impossible de charger le moteur CAO local.'));
            };
            document.head.appendChild(script);
        });
    }

    static async kernel() {
        if (!this.kernelPromise) {
            this.kernelPromise = (async () => {
                await this.loadScript('js/vendor/replicad.js');
                await this.loadScript('js/vendor/opencascade.js');
                await this.loadScript('js/vendor/opencascade.wasm.js');
                const oc = await initJMLCCad({ wasmBinary: globalThis.jmlcCadBinary });
                delete globalThis.jmlcCadBinary;
                replicad.setOC(oc);
                return { oc, cad: replicad };
            })();
        }
        try {
            return await this.kernelPromise;
        } catch (error) {
            this.kernelPromise = null;
            throw error;
        }
    }

    static snapshot(data, thickness) {
        const points = data.referencePoints || data.points;
        const roll = data.geometry ? data.referenceRoll : data.calculator.roll;
        if (data.geometry) validateGeometrySections(points, data.geometry, roll ? roll.points : []);
        const canvas = document.createElement('canvas');
        const view = new HornProfile3D(canvas);
        view.setProfile(points, data.params.F, roll ? roll.points : [], data.geometry, data.flange, thickness);
        if (data.geometry) {
            const angle = view.wallSectionCrossingAngle();
            if (angle !== null) throw new Error(`La paroi se croise dans la coupe à ${angle}° : réduisez l’épaisseur, la compression ou le repli.`);
        }
        if (!view.faces.length || view.outerVertexStart === null) {
            throw new Error('Le STEP exige un profil valide et une épaisseur supérieure à zéro.');
        }
        return {
            vertices: view.vertices.map(v => [v.x + view.centerX, v.y, v.z]),
            faces: view.faces,
            flangeFaces: view.flangeFaces,
            hornVertexCount: view.hornVertexCount,
            outerVertexStart: view.outerVertexStart,
            profileRingCount: view.profileRingCount,
            hasRoll: !!roll && roll.points.length > 0,
            circular: data.params.throatShape === 'round' && data.params.mouthShape === 'pi',
            flange: data.flange,
            crossing: !!data.crossingPlanes?.length
        };
    }

    static checkSolid(shape, oc, cad) {
        const solids = shape.solids;
        try {
            if (solids.length !== 1) throw new Error('Le horn et la flange ne forment pas un seul solide.');
            const checker = new oc.BRepCheck_Analyzer(shape.wrapped, true, false, true);
            try {
                if (!checker.IsValid()) throw new Error('La géométrie CAO est invalide : vérifiez les replis et l’épaisseur.');
            } finally {
                checker.delete();
            }
            const volume = cad.measureVolume(shape);
            if (!Number.isFinite(volume) || volume <= 0) {
                throw new Error('Le modèle CAO ne définit pas un volume plein valide.');
            }
            return volume;
        } finally {
            solids.forEach(solid => solid.delete());
        }
    }

    static profileFace(points, cad) {
        const outline = points.filter((point, i) => i === 0 ||
            Math.hypot(point[0] - points[i - 1][0], point[2] - points[i - 1][2]) > 1e-7);
        if (exportHasCrossings({ profile: outline.map(p => ({ x: p[0], y: p[2] })).concat({
            x: outline[0][0], y: outline[0][2]
        }), roll: [] })) {
            throw new Error('Les parois se croisent : réduisez l’épaisseur ou modifiez le repli.');
        }
        return cad.makePolygon(outline);
    }

    static circularSolid(mesh, cad) {
        const inner = [], outer = [];
        for (let i = 0; i < mesh.hornVertexCount; i += 48) {
            const a = mesh.vertices[i], b = mesh.vertices[mesh.outerVertexStart + i];
            inner.push([a[0], 0, a[2]]);
            outer.push([b[0], 0, b[2]]);
        }
        const face = this.profileFace(inner.concat(outer.reverse()), cad);
        try {
            return cad.revolution(face, [0, 0, 0], [1, 0, 0]);
        } finally {
            face.delete();
        }
    }

    static circularRollSection(mesh) {
        const inner = [], outer = [], flangeInner = [];
        for (let i = 0; i < mesh.hornVertexCount; i += 48) {
            const a = mesh.vertices[i], b = mesh.vertices[mesh.outerVertexStart + i];
            inner.push([a[0], a[2]]);
            outer.push([b[0], b[2]]);
            if (mesh.flange) {
                const p = mesh.vertices[mesh.hornVertexCount + i];
                flangeInner.push([p[0], p[2]]);
            }
        }
        const sectionPoints = inner.map(([x, y]) => ({ x, y }));
        if (exportHasCrossings({
            profile: sectionPoints.slice(0, mesh.profileRingCount),
            roll: sectionPoints.slice(mesh.profileRingCount)
        })) {
            throw new Error('Le profil se croise : corrigez la géométrie avant l’export STEP.');
        }
        const triangles = [];
        for (let i = 0; i < inner.length - 1; i++) {
            triangles.push([inner[i], inner[i + 1], outer[i + 1]],
                [inner[i], outer[i + 1], outer[i]]);
        }
        if (outer.some(p => p[1] <= 0)) {
            throw new Error('La paroi traverse l’axe : réduisez l’épaisseur ou modifiez le repli.');
        }
        const cross = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) -
            (b[1] - a[1]) * (p[0] - a[0]);
        const segments = [];
        for (const profile of mesh.flange ? [inner, flangeInner] : [inner]) {
            for (let i = 0; i < mesh.profileRingCount - 1; i++) {
                const a = profile[i], b = profile[i + 1];
                const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
                if (length <= 1e-8) continue;
                if (profile === inner &&
                    (cross(a, b, outer[i]) < -1e-6 * length ||
                        cross(a, b, outer[i + 1]) < -1e-6 * length)) {
                    segments.push([{ x: a[0], y: a[1] }, { x: b[0], y: b[1] }]);
                }
                const intervals = [];
                for (const triangle of triangles) {
                    const area = cross(triangle[0], triangle[1], triangle[2]);
                    if (Math.abs(area) <= 1e-10) continue;
                    const sign = Math.sign(area);
                    let lo = 0, hi = 1;
                    for (let j = 0; j < 3 && lo < hi; j++) {
                        const p = triangle[j], q = triangle[(j + 1) % 3];
                        const tolerance = 1e-6 * Math.hypot(q[0] - p[0], q[1] - p[1]);
                        const start = sign * cross(p, q, a) - tolerance;
                        const delta = sign * cross(p, q, b) - tolerance - start;
                        if (Math.abs(delta) < 1e-14) {
                            if (start <= 0) lo = hi;
                        } else {
                            const t = -start / delta;
                            if (delta > 0) lo = Math.max(lo, t);
                            else hi = Math.min(hi, t);
                        }
                    }
                    if (hi > lo && (hi - lo) * length > 1e-5) intervals.push([lo, hi]);
                }
                intervals.sort((a, b) => a[0] - b[0]);
                const merged = [];
                for (const interval of intervals) {
                    const last = merged[merged.length - 1];
                    if (last && interval[0] <= last[1]) last[1] = Math.max(last[1], interval[1]);
                    else merged.push(interval.slice());
                }
                for (const [lo, hi] of merged) {
                    segments.push([lo, hi].map(t => ({
                        x: a[0] + t * (b[0] - a[0]),
                        y: a[1] + t * (b[1] - a[1])
                    })));
                }
            }
        }
        if (segments.length) throw new StepInteriorError(segments);
        return triangles;
    }

    static async circularRollSolid(mesh, cad, oc) {
        const triangles = this.circularRollSection(mesh);
        const shapes = [];
        try {
            for (const triangle of triangles) {
                const [a, b, c] = triangle;
                const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
                if (Math.abs(area) > 1e-10) {
                    const oriented = area < 0 ? [a, c, b] : triangle;
                    shapes.push(cad.makePolygon(oriented.map(p => [p[0], 0, p[1]])));
                }
            }
            if (!shapes.length) throw new Error('La paroi ne définit pas de surface valide.');
            let operations = 0;
            while (shapes.length > 1) {
                const left = shapes.shift(), right = shapes.shift();
                const fuse = new oc.BRepAlgoAPI_Fuse(left.wrapped, right.wrapped);
                try {
                    fuse.Build();
                    if (!fuse.IsDone()) throw new Error('Impossible de fusionner la paroi et le rouleau.');
                    fuse.SimplifyResult(true, true, 0.00001);
                    shapes.push(cad.cast(fuse.Shape()));
                } finally {
                    fuse.delete();
                    left.delete();
                    right.delete();
                }
                if (++operations % 50 === 0) await new Promise(resolve => setTimeout(resolve, 0));
            }
            const faces = shapes[0].faces;
            try {
                if (faces.length !== 1) throw new Error('La paroi et le rouleau ne forment pas une surface continue.');
                return cad.revolution(faces[0], [0, 0, 0], [1, 0, 0]);
            } finally {
                faces.forEach(face => face.delete());
            }
        } finally {
            shapes.forEach(shape => shape.delete());
        }
    }

    static async facetedSolid(mesh, flange, cad) {
        const faces = [];
        try {
            for (let i = 0; i < mesh.faces.length; i++) {
                if (mesh.flangeFaces.has(i) !== flange) continue;
                const [a, b, c, d] = mesh.faces[i].map(index => mesh.vertices[index]);
                for (const triangle of [[a, b, c], [a, c, d]]) {
                    const [p, q, r] = triangle;
                    const u = q.map((v, j) => v - p[j]), v = r.map((x, j) => x - p[j]);
                    const area = Math.hypot(u[1] * v[2] - u[2] * v[1],
                        u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
                    if (area > 1e-10) faces.push(cad.makePolygon(triangle));
                }
                if (i % 500 === 0) await new Promise(resolve => setTimeout(resolve, 0));
            }
            return cad.makeSolid(faces);
        } finally {
            faces.forEach(face => face.delete());
        }
    }

    static circularFlange(mesh, cad) {
        const flange = mesh.flange;
        const innerStart = mesh.hornVertexCount;
        const bore = [];
        for (let i = 0; i < mesh.hornVertexCount; i += 48) {
            const vertex = mesh.vertices[innerStart + i];
            bore.push([vertex[0], 0, vertex[2]]);
        }
        const face = this.profileFace(bore.concat([
            [flange.x + flange.thickness, 0, flange.width / 2],
            [flange.x, 0, flange.width / 2]
        ]), cad);
        try {
            return cad.revolution(face, [0, 0, 0], [1, 0, 0]);
        } finally {
            face.delete();
        }
    }

    static async build(mesh, progress = () => {}) {
        if (mesh.crossing) throw new Error('Le profil se croise : corrigez la géométrie avant l’export STEP.');
        progress('Chargement du moteur CAO…');
        const { oc, cad } = await this.kernel();
        let horn = null, flange = null, solid = null;
        try {
            progress('Construction du solide CAO…');
            await new Promise(resolve => setTimeout(resolve, 0));
            horn = mesh.circular
                ? mesh.hasRoll ? await this.circularRollSolid(mesh, cad, oc) : this.circularSolid(mesh, cad)
                : await this.facetedSolid(mesh, false, cad);
            this.checkSolid(horn, oc, cad);
            if (mesh.flange) {
                progress('Fusion de la flange et du horn…');
                await new Promise(resolve => setTimeout(resolve, 0));
                flange = mesh.circular ? this.circularFlange(mesh, cad) : await this.facetedSolid(mesh, true, cad);
                this.checkSolid(flange, oc, cad);
                solid = horn.fuse(flange, { simplify: mesh.circular });
            } else solid = horn.clone();
            if (mesh.flange?.holes?.length) {
                progress('Perçage de la flange…');
                for (const hole of mesh.flange.holes) {
                    await new Promise(resolve => setTimeout(resolve, 0));
                    const cylinder = cad.makeCylinder(hole.radius, mesh.flange.thickness,
                        [mesh.flange.x, hole.y, hole.z], [1, 0, 0]);
                    let overlap = null;
                    try {
                        overlap = solid.intersect(cylinder);
                        const expected = Math.PI * hole.radius * hole.radius * mesh.flange.thickness;
                        if (Math.abs(cad.measureVolume(overlap) - expected) > Math.max(1e-5, expected * 1e-6)) {
                            throw new Error('Un trou ne traverse pas entièrement la matière de la flange.');
                        }
                        const before = cad.measureVolume(solid);
                        const drilled = solid.cut(cylinder, { simplify: false });
                        try {
                            const after = this.checkSolid(drilled, oc, cad);
                            const remaining = drilled.intersect(cylinder, { simplify: false });
                            try {
                                // Subtracted whole-solid volumes need a whole-solid tolerance.
                                if (Math.abs((before - after) - expected) > Math.max(1e-5, before * 1e-6) ||
                                    cad.measureVolume(remaining) > 1e-5) {
                                    throw new Error('Le perçage de la flange est invalide.');
                                }
                            } finally {
                                remaining.delete();
                            }
                        } catch (error) {
                            drilled.delete();
                            throw error;
                        }
                        solid.delete();
                        solid = drilled;
                    } finally {
                        overlap?.delete();
                        cylinder.delete();
                    }
                }
            }
            progress('Vérification du solide et écriture STEP…');
            const volume = this.checkSolid(solid, oc, cad);
            if (!(solid instanceof cad.Solid)) {
                const parts = solid.solids;
                const single = parts[0].clone();
                parts.forEach(part => part.delete());
                solid.delete();
                solid = single;
            }
            const blob = cad.exportSTEP([{ shape: solid, name: 'JMLC horn', color: '#a5cf2d' }],
                { unit: 'MM', modelUnit: 'MM' });
            return { blob, volume };
        } finally {
            solid?.delete();
            flange?.delete();
            horn?.delete();
        }
    }
}
