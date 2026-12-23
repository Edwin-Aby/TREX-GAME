'use strict';
// Everything you see is built here from coloured boxes. No image files.
(() => {
    const T = TREX;

    // The world curves away from the camera, like a small planet. Patching the shared shader
    // bends every object the same way. Shadow maps use a flat camera, so they are left alone.
    THREE.ShaderChunk.project_vertex = THREE.ShaderChunk.project_vertex.replace(
        'gl_Position = projectionMatrix * mvPosition;',
        `if (projectionMatrix[2][3] == -1.0) {
            float bend = max(0.0, -mvPosition.z - 16.0);
            mvPosition.y -= bend * bend * ${T.config.curve.toFixed(5)};
        }
        gl_Position = projectionMatrix * mvPosition;`
    );

    const FACES = [
        [[1, 0, 0], [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]]],
        [[-1, 0, 0], [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]]],
        [[0, 1, 0], [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]]],
        [[0, -1, 0], [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]]],
        [[0, 0, 1], [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]]],
        [[0, 0, -1], [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]]]
    ];

    /** One colour per corner of every box. swap: optional Map of colours to replace. */
    function boxColours(boxes, swap) {
        const col = [], c = new THREE.Color();
        for (const box of boxes) {
            c.setHex(swap?.get(box[6]) ?? box[6]);
            for (const [, corners] of FACES) for (const [, sy] of corners) {
                const shade = sy ? 1 : 0.78; // darker towards the bottom, for soft depth
                col.push(c.r * shade, c.g * shade, c.b * shade);
            }
        }
        return new THREE.BufferAttribute(new Float32Array(col), 3);
    }

    /** Merge boxes [centreX, bottomY, centreZ, width, height, depth, colour] into one geometry. */
    function vox(boxes) {
        const pos = [], nor = [], idx = [];
        for (const [x, y, z, w, h, d] of boxes) {
            for (const [n, corners] of FACES) {
                const base = pos.length / 3;
                for (const [sx, sy, sz] of corners) {
                    pos.push(x + sx * w / 2, y + sy * h, z + sz * d / 2);
                    nor.push(...n);
                }
                idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
            }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
        g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nor), 3));
        g.setAttribute('color', boxColours(boxes));
        g.setIndex(idx);
        return g;
    }

    /** Lit material whose colours also glow a little, so characters stay bright in the dark worlds. */
    const glow = { value: 0.12 };
    function litMaterial() {
        const m = new THREE.MeshLambertMaterial({ vertexColors: true });
        m.onBeforeCompile = shader => {
            shader.uniforms.uGlow = glow;
            shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;')
                .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
        };
        return m;
    }
    const solid = litMaterial();

    /** The dino's own material: pure magenta areas become a moving rainbow (see outfits.js). */
    const clock = { value: 0 };
    const dinoMaterial = litMaterial();
    const addGlow = dinoMaterial.onBeforeCompile;
    dinoMaterial.onBeforeCompile = shader => {
        addGlow(shader);
        shader.uniforms.uClock = clock;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlace = (modelMatrix * vec4(position, 1.0)).xyz;');
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace;\nuniform float uClock;')
            .replace('#include <color_fragment>', `#include <color_fragment>
                if (vColor.r > 0.2 && vColor.g < 0.01 && abs(vColor.r - vColor.b) < 0.01) {
                    float hue = vPlace.x * 0.28 + vPlace.y * 0.16 - uClock * 0.45;
                    diffuseColor.rgb = (0.5 + 0.5 * cos(6.2832 * (hue + vec3(0.0, 0.67, 0.33)))) * vColor.r;
                }`);
    };

    function part(parent, x, y, z, boxes, material = solid) {
        const pivot = new THREE.Group();
        pivot.position.set(x, y, z);
        const mesh = new THREE.Mesh(vox(boxes), material);
        mesh.castShadow = true;
        mesh.userData.boxes = boxes;
        pivot.add(mesh);
        parent.add(pivot);
        return pivot;
    }

    // ---------------------------------------------------------------- dino
    const G = 0x74e03a, GD = 0x3fb62e, GL = 0xb4f56b, BELLY = 0xfff0b8, SPIKE = 0xff8a3d, WHITE = 0xffffff, INK = 0x1b1b2f, CLAW = 0xfff6dd, PINK = 0xff6b8a;

    function buildDino() {
        const root = new THREE.Group(), body = new THREE.Group(), bit = (...where) => part(...where, dinoMaterial);
        root.add(body);
        const torso = bit(body, 0, 0.98, 0, [
            [0, -0.2, 0, 0.98, 0.72, 0.74, G], [0.02, -0.3, 0, 0.78, 0.12, 0.6, BELLY], [0.4, -0.12, 0, 0.3, 0.6, 0.6, BELLY],
            [0.36, 0.42, 0, 0.5, 0.42, 0.56, G], [0.6, 0.36, 0, 0.12, 0.44, 0.42, BELLY],
            [-0.3, 0.52, 0, 0.18, 0.18, 0.14, SPIKE], [0, 0.52, 0, 0.2, 0.24, 0.14, SPIKE],
            [-0.18, 0.18, 0.38, 0.2, 0.16, 0.03, GD], [0.14, 0.3, 0.38, 0.14, 0.12, 0.03, GD],
            [-0.18, 0.18, -0.38, 0.2, 0.16, 0.03, GD], [0.14, 0.3, -0.38, 0.14, 0.12, 0.03, GD]
        ]);
        const head = bit(torso, 0.42, 0.8, 0, [
            [0.08, 0, 0, 0.72, 0.58, 0.72, G], [0.62, 0.02, 0, 0.48, 0.36, 0.62, G], [0.62, 0.38, 0, 0.4, 0.05, 0.5, GL],
            [0.06, 0.58, 0, 0.5, 0.05, 0.5, GL], [0.81, 0.3, 0.17, 0.08, 0.06, 0.08, INK], [0.81, 0.3, -0.17, 0.08, 0.06, 0.08, INK],
            [-0.12, 0.58, 0, 0.18, 0.2, 0.14, SPIKE], [-0.32, 0.24, 0, 0.14, 0.24, 0.14, SPIKE],
            [0.72, -0.05, 0.26, 0.09, 0.09, 0.06, WHITE], [0.52, -0.05, 0.28, 0.09, 0.09, 0.06, WHITE], [0.84, -0.05, 0, 0.05, 0.09, 0.3, WHITE],
            [0.72, -0.05, -0.26, 0.09, 0.09, 0.06, WHITE], [0.52, -0.05, -0.28, 0.09, 0.09, 0.06, WHITE],
            [0.38, 0.08, 0.34, 0.14, 0.1, 0.06, PINK], [0.38, 0.08, -0.34, 0.14, 0.1, 0.06, PINK]
        ]);
        const jaw = bit(head, 0.02, 0, 0, [[0.36, -0.2, 0, 0.8, 0.17, 0.56, GL], [0.42, -0.05, 0, 0.6, 0.03, 0.34, PINK]]);
        const eyes = bit(head, 0.2, 0.36, 0, [-1, 1].flatMap(s => [
            [0, -0.1, s * 0.37, 0.28, 0.28, 0.05, WHITE], [0.05, -0.06, s * 0.4, 0.15, 0.2, 0.04, INK], [0.09, 0.06, s * 0.425, 0.05, 0.06, 0.02, WHITE]
        ]));
        const lids = bit(head, 0.2, 0.36, 0, [-1, 1].map(s => [0, -0.02, s * 0.4, 0.3, 0.06, 0.05, GD]));
        const deadEyes = bit(head, 0.2, 0.36, 0, [-1, 1].map(s => [0, -0.1, s * 0.37, 0.28, 0.28, 0.05, WHITE]));
        for (const s of [-1, 1]) for (const r of [-1, 1]) {
            const bar = bit(deadEyes, 0, 0.04, s * 0.41, [[0, -0.17, 0, 0.07, 0.34, 0.04, 0xe8304f]]);
            bar.rotation.z = r * Math.PI / 4;
        }
        const tail1 = bit(torso, -0.42, 0.14, 0, [[-0.24, -0.26, 0, 0.56, 0.5, 0.54, G], [-0.2, 0.24, 0, 0.18, 0.18, 0.12, SPIKE]]);
        const tail2 = bit(tail1, -0.48, -0.02, 0, [[-0.2, -0.18, 0, 0.5, 0.34, 0.38, G], [-0.16, 0.16, 0, 0.16, 0.14, 0.1, SPIKE]]);
        const tail3 = bit(tail2, -0.42, 0, 0, [[-0.18, -0.11, 0, 0.42, 0.2, 0.22, GD]]);
        const side = s => {
            const arm = bit(torso, 0.56, 0.34, s * 0.32, [[0.1, -0.12, 0, 0.3, 0.15, 0.14, GD], [0.28, -0.2, 0, 0.1, 0.14, 0.14, CLAW]]);
            const thigh = bit(body, -0.05, 0.98, s * 0.27, [[0, -0.48, 0, 0.42, 0.6, 0.3, s > 0 ? G : GD]]);
            const shin = bit(thigh, 0, -0.44, 0, [
                [-0.02, -0.44, 0, 0.24, 0.48, 0.24, GD], [0.1, -0.54, 0, 0.48, 0.14, 0.32, G],
                [0.36, -0.54, 0.1, 0.09, 0.09, 0.08, CLAW], [0.36, -0.54, -0.1, 0.09, 0.09, 0.08, CLAW]
            ]);
            return { arm, thigh, shin };
        };
        return { root, body, torso, head, jaw, eyes, lids, deadEyes, tail: [tail1, tail2, tail3], legs: [side(1), side(-1)] };
    }

    /** Repaint the dino and swap its hat. outfit: { body, spikes, hat } from outfits.js */
    function dressDino(dino, { body, spikes, hat }) {
        const swap = new Map([[G, body.main], [GD, body.dark], [GL, body.light], [BELLY, body.belly], [SPIKE, spikes.main]]);
        if (dino.hat) { dino.hat.removeFromParent(); dino.hat.geometry.dispose(); dino.hat = null; }
        dino.root.traverse(mesh => {
            if (mesh.userData.boxes) mesh.geometry.setAttribute('color', boxColours(mesh.userData.boxes, swap));
        });
        if (!hat.boxes.length) return;
        dino.hat = new THREE.Mesh(vox(hat.boxes), solid);
        dino.hat.castShadow = true;
        dino.head.add(dino.hat);
    }

    // ---------------------------------------------------------------- flyer
    function buildPtero({ main: P, dark: PD, light: PL } = { main: 0xff5d73, dark: 0xc93a5e, light: 0xffc2a8 }) {
        const root = new THREE.Group(), body = new THREE.Group();
        root.add(body);
        part(body, 0, 0, 0, [
            [0.1, -0.2, 0, 1.1, 0.38, 0.4, P], [0.1, -0.26, 0, 0.8, 0.08, 0.3, PL], [0.78, -0.12, 0, 0.26, 0.12, 0.14, PD],
            [-0.62, -0.02, 0, 0.44, 0.38, 0.38, P], [-1.05, -0.02, 0, 0.5, 0.14, 0.18, 0xffc83d], [-1.02, -0.13, 0, 0.36, 0.09, 0.14, 0xffa02e],
            [-0.3, 0.3, 0, 0.44, 0.16, 0.12, 0xffc83d], [-0.7, 0.14, 0.2, 0.14, 0.14, 0.04, WHITE], [-0.7, 0.14, -0.2, 0.14, 0.14, 0.04, WHITE],
            [-0.73, 0.16, 0.22, 0.07, 0.09, 0.03, INK], [-0.73, 0.16, -0.22, 0.07, 0.09, 0.03, INK]
        ]);
        const wings = [1, -1].map(s => {
            const inner = part(body, 0.05, 0.12, s * 0.18, [[0, -0.05, s * 0.36, 0.74, 0.1, 0.74, P], [0.14, -0.06, s * 0.36, 0.5, 0.08, 0.7, PL]]);
            const outer = part(inner, 0, 0, s * 0.72, [[0.1, -0.04, s * 0.32, 0.5, 0.08, 0.66, PD], [0.2, -0.04, s * 0.72, 0.26, 0.06, 0.24, PD]]);
            return { inner, outer, s };
        });
        return { root, body, wings };
    }

    // ---------------------------------------------------------------- cacti and rocks
    const C = 0x2fae5f, CL = 0x5fd68a, CD = 0x1d8247, SPINE = 0xfff3c4, FLOWER = 0xff5fa2, FLOWER2 = 0xffd23f;
    function cactus(x, z, h, w, arms, flower) {
        const b = [[x, 0, z, w, h, w, C], [x, 0.05, z + w / 2, w * 0.24, h - 0.12, 0.05, CL], [x - w / 2, 0.05, z, 0.05, h - 0.12, w * 0.24, CL],
            [x, h, z, w * 0.66, 0.1, w * 0.66, CL], [x, h + 0.08, z, 0.24, 0.12, 0.24, flower], [x, h + 0.18, z, 0.1, 0.07, 0.1, 0xffffff]];
        for (let y = 0.3; y < h - 0.1; y += 0.36) b.push([x - w * 0.3, y, z + w / 2 + 0.03, 0.05, 0.05, 0.07, SPINE], [x + w * 0.3, y + 0.16, z + w / 2 + 0.03, 0.05, 0.05, 0.07, SPINE], [x - w / 2 - 0.03, y + 0.1, z + w * 0.3, 0.07, 0.05, 0.05, SPINE]);
        for (const [s, y, len] of arms) b.push([x, y, z + s * (w / 2 + 0.14), w * 0.5, 0.24, 0.32, CD], [x, y, z + s * (w / 2 + 0.36), w * 0.5, len, 0.26, C], [x, y + len, z + s * (w / 2 + 0.36), 0.2, 0.08, 0.18, CL]);
        return b;
    }
    // w and h are the hitbox: slightly smaller than the model, so near misses count as misses
    const obstacles = {
        small: { w: 0.6, h: 1.15, boxes: cactus(0, 0, 1.25, 0.62, [[1, 0.5, 0.4], [-1, 0.35, 0.5]], FLOWER) },
        tall: { w: 0.7, h: 1.85, boxes: cactus(0, 0, 1.95, 0.74, [[1, 0.8, 0.75], [-1, 0.55, 0.8]], FLOWER2) },
        trio: { w: 1.9, h: 1.1, boxes: [...cactus(-0.75, 0.2, 1, 0.52, [[1, 0.4, 0.35]], FLOWER2), ...cactus(0, -0.1, 1.25, 0.6, [[-1, 0.4, 0.5]], FLOWER), ...cactus(0.75, 0.15, 0.95, 0.5, [[1, 0.35, 0.35]], FLOWER2)] },
        twins: { w: 1.7, h: 1.8, boxes: [...cactus(-0.5, 0.1, 1.9, 0.7, [[1, 0.8, 0.6], [-1, 0.6, 0.7]], FLOWER), ...cactus(0.55, -0.1, 1.55, 0.66, [[1, 0.5, 0.6], [-1, 0.7, 0.5]], FLOWER2)] },
        rocks: { w: 1.4, h: 0.85, boxes: [[0, 0, 0, 1.6, 0.55, 1.5, 0x8d7bb0], [-0.12, 0.55, 0.05, 1.05, 0.34, 1, 0xa895cc], [0.62, 0, 0.5, 0.6, 0.35, 0.6, 0x75649a], [-0.1, 0.86, 0.1, 0.6, 0.08, 0.5, 0xffd23f], [-0.3, 0.3, 0.76, 0.3, 0.14, 0.05, 0xffd23f]] }
    };

    // ---------------------------------------------------------------- scenery
    const leafBall = (y, r, c1, c2) => [[0, y, 0, r * 2, r * 1.2, r * 2, c1], [0, y + r * 1.2, 0, r * 1.4, r * 0.5, r * 1.4, c2], [0, y + r * 0.25, 0, r * 2.4, r * 0.7, r * 1.4, c1], [0, y + r * 0.25, 0, r * 1.4, r * 0.7, r * 2.4, c2]];
    const scenery = {
        saguaro: [[0, 0, 0, 0.8, 4.4, 0.8, 0x3d9e58], [0, 4.4, 0, 0.5, 0.16, 0.5, 0xff7fb0], [0.85, 1.6, 0, 0.9, 0.5, 0.55, 0x348a4c], [1.1, 1.9, 0, 0.5, 1.6, 0.5, 0x46b064], [-0.8, 2.2, 0, 0.8, 0.5, 0.55, 0x348a4c], [-1, 2.5, 0, 0.5, 1.2, 0.5, 0x46b064]],
        spire: [[0, 0, 0, 2.6, 2.2, 2.2, 0xc23f63], [0.1, 2.2, 0, 1.9, 1.8, 1.7, 0xe35d5b], [-0.1, 4, 0.1, 1.4, 1.6, 1.2, 0xff8552], [0.1, 5.6, 0, 1.9, 0.6, 1.6, 0xffb35c]],
        crystal: [[0, 0, 0, 0.7, 3.6, 0.7, 0x27e8ff], [0, 3.6, 0, 0.35, 0.5, 0.35, 0xd6fbff], [0.75, 0, 0.3, 0.5, 2.1, 0.5, 0xff4fd0], [0.75, 2.1, 0.3, 0.24, 0.3, 0.24, 0xffd6f4], [-0.7, 0, -0.2, 0.55, 1.5, 0.55, 0x8a5bff], [-0.7, 1.5, -0.2, 0.28, 0.3, 0.28, 0xe0d2ff]],
        blossom: [[0, 0, 0, 0.55, 2.4, 0.55, 0x9a5b3c], [0.4, 1.5, 0, 0.7, 0.3, 0.3, 0x9a5b3c], ...leafBall(2.1, 1.35, 0xff8fc0, 0xffb9da), [0.9, 3.9, 0.4, 0.4, 0.4, 0.4, 0xffffff]],
        pine: [[0, 0, 0, 0.5, 1, 0.5, 0x7a4b35], [0, 0.8, 0, 2.6, 1, 2.6, 0x2b7a72], [0, 1.8, 0, 2, 0.95, 2, 0x35938a], [0, 2.75, 0, 1.35, 0.9, 1.35, 0x3fa89e], [0, 3.65, 0, 0.7, 0.7, 0.7, 0xffffff], [0, 1.78, 0, 2.62, 0.1, 2.62, 0xffffff], [0, 2.72, 0, 2.02, 0.1, 2.02, 0xffffff]],
        volcano: [[0, 0, 0, 3.4, 1.4, 3, 0x4a2433], [0, 1.4, 0, 2.6, 1.3, 2.3, 0x5c2b3a], [0, 2.7, 0, 1.8, 1.1, 1.6, 0x743646], [0, 3.8, 0, 1.2, 0.25, 1.1, 0xffc02e], [0.5, 1.5, 1.16, 0.3, 2.3, 0.1, 0xff6a1c], [-0.5, 0.6, 1.5, 0.35, 1.6, 0.1, 0xff8f1c], [-1.31, 1.2, 0.2, 0.1, 1.5, 0.35, 0xff6a1c]],
        lolly: [[0, 0, 0, 0.3, 3, 0.3, 0xffffff], [0, 2.8, 0, 2.2, 1.6, 0.6, 0xff4fa0], [0, 2.4, 0, 1.4, 2.4, 0.6, 0xff4fa0], [0, 3, 0, 1.4, 1.2, 0.68, 0xffffff], [0, 3.25, 0, 0.8, 0.7, 0.76, 0x35d0ff], [1, 0, 0.6, 0.9, 0.7, 0.9, 0x7be86a], [1, 0.7, 0.6, 0.5, 0.25, 0.5, 0xc9ffb8]],
        // near-white, because these are tinted per world
        hillA: [[0, 0, 0, 20, 5, 13, 0xd8d8d8], [1, 5, 0, 15, 4, 10, 0xe8e8e8], [0, 9, 0, 10, 3.4, 7.5, 0xf6f6f6], [0.5, 12.4, 0, 6, 1.2, 5, 0xffffff]],
        hillB: [[0, 0, 0, 15, 4, 11, 0xd8d8d8], [-1, 4, 0, 9, 5.5, 8, 0xeaeaea], [-1, 9.5, 0, 11, 1.5, 9, 0xffffff], [5, 0, 3, 7, 6, 6, 0xe0e0e0]],
        tuft: [[0, 0, 0, 0.12, 0.42, 0.12, 0xffffff], [0.16, 0, 0.08, 0.1, 0.28, 0.1, 0xdddddd], [-0.14, 0, -0.06, 0.1, 0.32, 0.1, 0xeeeeee], [0, 0.42, 0, 0.18, 0.1, 0.18, 0xffffff]],
        rock: [[0, 0, 0, 1, 0.5, 0.8, 0xd9d9d9], [0.1, 0.5, 0, 0.6, 0.25, 0.5, 0xffffff]],
        cloud: [[0, 0, 0, 7, 1.4, 3.4, 0xffffff], [0.8, 1.4, 0, 4, 1.2, 2.6, 0xffffff], [-2.6, 0.4, 0.6, 3, 1.4, 2.6, 0xf4f4f4], [3, 0.3, -0.4, 2.6, 1.2, 2.4, 0xf4f4f4]]
    };

    const items = {
        coin: [[0, -0.26, 0, 0.78, 0.52, 0.16, 0xffc21f], [0, -0.39, 0, 0.52, 0.78, 0.16, 0xffc21f], [0, -0.22, 0, 0.44, 0.44, 0.22, 0xffe678], [0, -0.13, 0, 0.12, 0.26, 0.26, 0xff9d14]],
        shield: [[0, -0.2, 0, 0.8, 0.6, 0.26, 0x35b8ff], [0, -0.42, 0, 0.5, 0.24, 0.26, 0x35b8ff], [0, -0.56, 0, 0.22, 0.16, 0.26, 0x35b8ff], [0, -0.3, 0, 0.14, 0.6, 0.32, 0xffffff], [0, -0.04, 0, 0.5, 0.14, 0.32, 0xffffff]],
        rocket: [[0, -0.45, 0, 0.44, 0.8, 0.44, 0xffffff], [0, 0.35, 0, 0.3, 0.2, 0.3, 0xff3d55], [0, 0.55, 0, 0.14, 0.12, 0.14, 0xff3d55], [0, -0.02, 0.2, 0.2, 0.2, 0.08, 0x35b8ff], [0, -0.02, -0.2, 0.2, 0.2, 0.08, 0x35b8ff], [0.3, -0.5, 0, 0.18, 0.36, 0.12, 0xff3d55], [-0.3, -0.5, 0, 0.18, 0.36, 0.12, 0xff3d55], [0, -0.62, 0, 0.26, 0.18, 0.26, 0xffb31f]],
        fireball: [[0, -0.36, 0, 0.6, 0.72, 0.6, 0xff5a1c], [0, -0.24, 0, 0.82, 0.48, 0.5, 0xff8a1f], [0, -0.24, 0, 0.5, 0.48, 0.82, 0xff8a1f], [-0.3, -0.16, 0, 0.34, 0.32, 0.34, 0xfff0a0], [0.5, -0.14, 0, 0.4, 0.28, 0.28, 0xffc02e]],
        magnet: [[0, -0.42, 0, 0.84, 0.26, 0.28, 0xff3d55], [-0.29, -0.2, 0, 0.26, 0.42, 0.28, 0xff3d55], [0.29, -0.2, 0, 0.26, 0.42, 0.28, 0xff3d55], [-0.29, 0.22, 0, 0.26, 0.2, 0.28, 0xffffff], [0.29, 0.22, 0, 0.26, 0.2, 0.28, 0xffffff]]
    };

    // ---------------------------------------------------------------- 3D title
    const GLYPHS = {
        T: ['#####', '..#..', '..#..', '..#..', '..#..'], '-': ['...', '...', '###', '...', '...'], R: ['####.', '#...#', '####.', '#..#.', '#...#'],
        E: ['#####', '#....', '####.', '#....', '#####'], X: ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], U: ['#...#', '#...#', '#...#', '#...#', '.###.'], N: ['#...#', '##..#', '#.#.#', '#..##', '#...#']
    };
    const RAINBOW = [0xff4f6d, 0xff8a3d, 0xffd23f, 0x4fd66b, 0x2fc4ff, 0x9a6bff];
    function buildTitle() {
        const root = new THREE.Group(), letters = [];
        ['T-REX', 'RUNNER'].forEach((word, row) => {
            const width = [...word].reduce((n, ch) => n + GLYPHS[ch][0].length + 1, -1);
            let x = -width / 2;
            [...word].forEach((ch, i) => {
                const g = GLYPHS[ch], w = g[0].length, face = RAINBOW[(i + row * 2) % RAINBOW.length], boxes = [];
                g.forEach((line, r) => [...line].forEach((px, k) => {
                    if (px !== '#') return;
                    boxes.push([k - w / 2 + 0.5, 1.5 - r, 0.3, 1, 1, 0.9, face], [k - w / 2 + 0.5, 1.5 - r, -0.6, 1, 1, 0.9, 0x3a1f6e]);
                }));
                const mesh = new THREE.Mesh(vox(boxes), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: face, emissiveIntensity: 0.3 }));
                mesh.position.set(x + w / 2, row ? -3.3 : 3.3, 0);
                mesh.userData = { y: mesh.position.y, phase: letters.length * 0.45 };
                root.add(mesh);
                letters.push(mesh);
                x += w + 1;
            });
        });
        return { root, letters, width: 36, height: 13 };
    }

    T.models = { vox, solid, litMaterial, glow, clock, buildDino, dressDino, buildPtero, buildTitle, obstacles, scenery, items };
})();
