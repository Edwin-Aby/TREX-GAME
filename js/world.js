'use strict';
// The place: sky, light, ground, scenery, weather, and the blend from one world to the next.
(() => {
    const T = TREX, { vox, scenery } = T.models;
    const rand = (a, b) => a + Math.random() * (b - a);
    const MIN_X = -50, RANGE = 200; // scenery leaves at MIN_X and re-enters RANGE further on
    const COLOURS = ['top', 'horizon', 'sun', 'light', 'ambient', 'soil', 'ground', 'path', 'edge', 'hill', 'tuft', 'cactus', 'cloud', 'air'];
    const NUMBERS = ['lightPower', 'ambientPower', 'night', 'aurora', 'grid'];

    T.World = class {
        constructor(scene) {
            this.scene = scene;
            this.time = 0;
            this.scroll = 0;
            this.index = 0;
            this.now = {};
            for (const k of COLOURS) this.now[k] = new THREE.Color(T.biomes[0][k]);
            for (const k of NUMBERS) this.now[k] = T.biomes[0][k];
            this.now.sunDir = new THREE.Vector3(...T.biomes[0].sunDir).normalize();
            this.target = new THREE.Color();
            this.targetDir = new THREE.Vector3();

            scene.fog = new THREE.Fog(0xffffff, 40, 135);
            this.buildLights();
            this.buildSky();
            this.buildGround();
            this.buildScenery();
            this.buildWeather();
            this.apply();
        }

        get biome() { return T.biomes[this.index]; }

        setBiome(index, instant) {
            this.index = index % T.biomes.length;
            if (instant) { this.blend(1); this.apply(); }
            this.scatterFeatures(instant ? MIN_X : 85); // swap trees that are lost in the haze; nearer ones scroll away
        }

        buildLights() {
            this.sun = new THREE.DirectionalLight(0xffffff, 3);
            this.sun.castShadow = true;
            this.sun.shadow.mapSize.set(2048, 1024);
            const cam = this.sun.shadow.camera;
            cam.left = -34; cam.right = 34; cam.top = 17; cam.bottom = -17; cam.near = 1; cam.far = 90;
            this.sun.shadow.bias = -0.0006;
            this.sun.shadow.normalBias = 0.04;
            this.sun.target.position.set(20, 0, -3);
            this.sky = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.5);
            this.scene.add(this.sun, this.sun.target, this.sky);
        }

        buildSky() {
            this.skyUniforms = {
                uTop: { value: this.now.top }, uHorizon: { value: this.now.horizon }, uSun: { value: this.now.sun },
                uSunDir: { value: this.now.sunDir }, uNight: { value: 0 }, uAurora: { value: 0 }, uTime: { value: 0 }
            };
            this.dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), new THREE.ShaderMaterial({
                side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyUniforms,
                vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
                fragmentShader: `
                    varying vec3 vDir;
                    uniform vec3 uTop, uHorizon, uSun, uSunDir;
                    uniform float uNight, uAurora, uTime;
                    float hash(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
                    void main(){
                        vec3 d = normalize(vDir);
                        vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.36, d.y));
                        float s = max(dot(d, uSunDir), 0.0);
                        col += uSun * (pow(s, 7.0) * 0.22 + pow(s, 60.0) * 0.35);
                        col = mix(col, uSun * 1.15, smoothstep(0.9925, 0.9935, s));
                        vec3 cell = floor(d * 95.0);
                        float star = step(0.9955, hash(cell + 200.0)) * smoothstep(0.05, 0.35, d.y);
                        col += star * uNight * (0.55 + 0.45 * sin(uTime * 2.0 + hash(cell) * 40.0));
                        float a = atan(d.z, d.x);
                        float wave = 0.13 + 0.04 * sin(a * 5.0 + uTime * 0.25) + 0.02 * sin(a * 11.0 - uTime * 0.4);
                        float band = smoothstep(wave - 0.02, wave + 0.02, d.y) * smoothstep(wave + 0.26, wave, d.y);
                        float rays = 0.65 + 0.35 * sin(a * 46.0 + sin(uTime * 0.5 + a * 7.0) * 3.0);
                        col += mix(vec3(0.05, 0.9, 0.5), vec3(0.6, 0.15, 0.9), smoothstep(wave, wave + 0.3, d.y)) * band * rays * uAurora * 0.8;
                        gl_FragColor = vec4(col, 1.0);
                        #include <colorspace_fragment>
                    }`
            }));
            this.dome.renderOrder = -1;
            this.dome.frustumCulled = false;
            this.scene.add(this.dome);
        }

        buildGround() {
            const u = this.groundUniforms = {
                uScroll: { value: 0 }, uPath: { value: this.now.path }, uEdge: { value: this.now.edge }, uGrid: { value: 0 }, uTime: { value: 0 }
            };
            const mat = this.groundMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff });
            mat.color = this.now.ground;
            mat.onBeforeCompile = shader => {
                Object.assign(shader.uniforms, u);
                shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
                    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = (modelMatrix * vec4(position, 1.0)).xz;');
                shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
                    varying vec2 vGround;
                    uniform float uScroll, uGrid, uTime;
                    uniform vec3 uPath, uEdge;
                    float tile(vec2 p){ p = fract(mod(p, 1024.0) * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }`)
                    .replace('#include <color_fragment>', `
                    vec2 g = vec2(vGround.x + uScroll, vGround.y);
                    float soft = clamp(1.0 - max(fwidth(g.x), fwidth(g.y)) * 1.4, 0.0, 1.0); // fade detail before it shimmers
                    float side = abs(vGround.y);
                    float onPath = step(side, 2.4), onEdge = step(2.1, side) * onPath;
                    vec3 col = diffuseColor.rgb * (1.0 + (tile(floor(g)) - 0.5) * 0.2 * soft);
                    float slab = mod(floor(g.x / 3.0), 2.0);
                    vec3 path = uPath * (0.93 + 0.1 * slab + (tile(floor(g * 2.0)) - 0.5) * 0.08 * soft);
                    path = mix(path, mix(uEdge, vec3(1.0), mod(floor(g.x), 2.0) * 0.65), onEdge);
                    col = mix(col, path, onPath);
                    vec2 f = abs(fract(g / 2.0) - 0.5) * 2.0;
                    vec2 w = fwidth(g / 2.0) * 2.5 + 0.03;
                    float line = max(smoothstep(1.0 - w.x, 1.0, f.x), smoothstep(1.0 - w.y, 1.0, f.y)) * (1.0 - onPath);
                    vec3 glow = uEdge * line * uGrid * soft * (0.55 + 0.25 * sin(g.x * 0.25 - uTime * 3.0)) + uEdge * onEdge * uGrid * 0.5;
                    diffuseColor.rgb = col;`)
                    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += glow;');
            };
            const geo = new THREE.PlaneGeometry(240, 170, 120, 85);
            geo.rotateX(-Math.PI / 2);
            const mesh = new THREE.Mesh(geo, mat);
            mesh.position.set(65, 0, -30);
            mesh.receiveShadow = true;
            mesh.frustumCulled = false;
            this.scene.add(mesh);
        }

        scatter(name, count, material, place, options = {}) {
            const mesh = new THREE.InstancedMesh(vox(scenery[name]), material, count);
            const dummy = new THREE.Object3D(), items = [];
            for (let i = 0; i < count; i++) {
                const p = place(i);
                dummy.position.set(p.x, p.y || 0, p.z);
                dummy.rotation.y = p.turn || 0;
                dummy.scale.setScalar(p.scale);
                dummy.updateMatrix();
                mesh.setMatrixAt(i, dummy.matrix);
                items.push({ x: p.x, y: p.y || 0, shown: true });
            }
            mesh.frustumCulled = false;
            mesh.castShadow = !!options.shadow;
            this.scene.add(mesh);
            this.layers.push({ mesh, items, drift: options.drift ?? 1, feature: options.feature });
        }

        buildScenery() {
            this.layers = [];
            const tinted = key => {
                const m = new THREE.MeshLambertMaterial({ vertexColors: true });
                m.color = this.now[key];
                return m;
            };
            const spread = (i, n) => MIN_X + (i + Math.random() * 0.8) * RANGE / n;
            const turn = () => Math.floor(rand(0, 4)) * Math.PI / 2 + rand(-0.2, 0.2);
            const hills = tinted('hill');
            for (const name of ['hillA', 'hillB']) this.scatter(name, 14, hills, i => ({ x: spread(i, 14), z: i % 3 === 2 ? rand(42, 62) : rand(-78, -40), scale: rand(0.7, 1.45), turn: turn() }));
            const spots = Array.from({ length: 34 }, (_, i) => ({ x: spread(i, 34), z: i % 4 === 3 ? rand(17, 34) : rand(-30, -7), scale: rand(0.7, 1.35), turn: turn() }));
            const bright = new THREE.MeshBasicMaterial({ vertexColors: true });
            for (const name of ['saguaro', 'spire', 'crystal', 'blossom', 'pine', 'volcano', 'lolly']) this.scatter(name, 34, name === 'crystal' ? bright : T.models.solid, i => spots[i], { feature: name, shadow: true });
            this.scatter('tuft', 130, tinted('tuft'), i => ({ x: spread(i, 130), z: i % 4 === 3 ? rand(3, 8) : rand(-22, -3), scale: rand(0.7, 1.9), turn: rand(0, 6) }));
            this.scatter('rock', 36, hills, i => ({ x: spread(i, 36), z: i % 4 === 3 ? rand(3.4, 9) : rand(-26, -3.6), scale: rand(0.4, 1.5), turn: rand(0, 6) }), { shadow: true });
            const clouds = tinted('cloud');
            clouds.emissive = this.now.cloud; // keeps the undersides bright
            clouds.emissiveIntensity = 0.45;
            this.scatter('cloud', 18, clouds, i => ({ x: spread(i, 18), y: rand(17, 29), z: i % 4 === 3 ? rand(28, 55) : rand(-90, -20), scale: rand(0.7, 1.7) }), { drift: 0.35 });
            this.scatterFeatures(MIN_X);
        }

        /** Show only this world's kind of tree, from distance `from` onwards. */
        scatterFeatures(from) {
            for (const layer of this.layers) if (layer.feature) for (const item of layer.items) if (item.x >= from) item.shown = layer.feature === this.biome.feature;
        }

        buildWeather() {
            const n = 130;
            const mat = this.airMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9 });
            mat.color = this.now.air;
            this.air = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
            this.air.frustumCulled = false;
            this.scene.add(this.air);
            this.flakes = Array.from({ length: n }, () => ({ x: rand(-14, 40), y: rand(0, 15), z: rand(-24, 9), p: rand(0, 6.28) }));
            this.dummy = new THREE.Object3D();
        }

        updateWeather(dt, speed) {
            const kind = this.biome.weather, t = this.time, d = this.dummy;
            // [fall speed, sideways sway, extra wind, size]
            const [fall, sway, wind, size] = { dust: [0.15, 0.4, 5, 0.06], embers: [-1.3, 0.8, 1, 0.09], fireflies: [0, 1.5, 0, 0.12], petals: [1.3, 1.2, 2, 0.17], snow: [2.6, 0.7, 1, 0.13] }[kind];
            this.flakes.forEach((f, i) => {
                f.x -= (speed * 0.75 + wind) * dt;
                f.y -= fall * dt;
                if (f.x < -14) f.x += 54;
                if (f.y < 0) f.y += 15; else if (f.y > 15) f.y -= 15;
                const pulse = kind === 'fireflies' ? 0.5 + 0.5 * Math.sin(t * 3 + f.p * 5) : 1;
                d.position.set(f.x, f.y + Math.sin(t * 1.3 + f.p) * sway * 0.4, f.z + Math.cos(t + f.p) * sway);
                d.rotation.set(t + f.p, t * 1.4 + f.p, 0);
                d.scale.set(size * pulse, size * pulse * (kind === 'petals' ? 0.3 : 1), size * pulse);
                d.updateMatrix();
                this.air.setMatrixAt(i, d.matrix);
            });
            this.air.instanceMatrix.needsUpdate = true;
        }

        blend(k) {
            const b = this.biome;
            for (const key of COLOURS) this.now[key].lerp(this.target.setHex(b[key]), k);
            for (const key of NUMBERS) this.now[key] += (b[key] - this.now[key]) * k;
            this.now.sunDir.lerp(this.targetDir.set(...b.sunDir).normalize(), k).normalize();
        }

        apply() {
            const n = this.now;
            this.scene.fog.color.copy(n.horizon);
            this.sun.color.copy(n.light);
            this.sun.intensity = n.lightPower;
            this.sky.color.copy(n.ambient);
            this.sky.groundColor.copy(n.soil);
            this.sky.intensity = n.ambientPower * 1.35;
            // Light comes from the camera's side of the sun, so faces we can see are lit
            this.sun.position.set(20 - 15, 30, -3 + 25);
            this.skyUniforms.uNight.value = n.night;
            this.skyUniforms.uAurora.value = n.aurora;
            this.groundUniforms.uGrid.value = n.grid;
            T.models.glow.value = 0.1 + n.night * 0.34;
        }

        update(dt, speed) {
            this.time += dt;
            const step = speed * dt;
            this.scroll = (this.scroll + step) % 6144; // a multiple of every ground pattern's repeat
            this.groundUniforms.uScroll.value = this.scroll;
            this.groundUniforms.uTime.value = this.skyUniforms.uTime.value = this.time;
            this.blend(1 - Math.exp(-dt * 1.1));
            this.apply();
            for (const { mesh, items, drift, feature } of this.layers) {
                const m = mesh.instanceMatrix.array;
                items.forEach((item, i) => {
                    item.x -= step * drift + (drift < 1 ? dt * 0.6 : 0);
                    if (item.x < MIN_X) {
                        item.x += RANGE;
                        if (feature) item.shown = feature === this.biome.feature;
                    }
                    m[i * 16 + 12] = item.x;
                    m[i * 16 + 13] = item.shown ? item.y : -500;
                });
                mesh.instanceMatrix.needsUpdate = true;
            }
            this.updateWeather(dt, speed);
        }
    };
})();
