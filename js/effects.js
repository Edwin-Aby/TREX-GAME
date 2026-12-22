'use strict';
// Flying cubes (dust, sparkles, confetti) and speed streaks. One draw call each.
(() => {
    const T = TREX, MAX = 320, STREAKS = 22;
    const rand = (a, b) => a + Math.random() * (b - a);

    T.Effects = class {
        constructor(scene) {
            const cube = T.models.litMaterial();
            cube.vertexColors = false; // each cube has its own colour instead
            this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cube, MAX);
            this.mesh.frustumCulled = false;
            this.bits = Array.from({ length: MAX }, () => ({ life: 0 }));
            this.next = 0;
            this.dummy = new THREE.Object3D();
            this.colour = new THREE.Color();
            for (let i = 0; i < MAX; i++) { this.hide(i); this.mesh.setColorAt(i, this.colour); }

            this.streakMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
            this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.035, 0.035), this.streakMaterial, STREAKS);
            this.streaks.frustumCulled = false;
            this.lines = Array.from({ length: STREAKS }, () => ({ x: rand(-15, 50), y: rand(0.6, 8), z: rand(-12, 5), len: rand(3, 7) }));
            scene.add(this.mesh, this.streaks);
        }

        hide(i) { this.dummy.position.set(0, -500, 0); this.dummy.scale.setScalar(0.001); this.dummy.updateMatrix(); this.mesh.setMatrixAt(i, this.dummy.matrix); }

        /** colours: list of hex numbers or THREE.Color. push: extra forward speed */
        burst(count, x, y, z, colours, { power = 5, up = 4, size = 0.2, life = 0.7, spread = 0.3, gravity = 16, drift = 1, push = 0 } = {}) {
            for (let n = 0; n < count; n++) {
                const i = this.next, a = rand(0, Math.PI * 2), s = rand(0.3, 1) * power;
                this.next = (i + 1) % MAX;
                Object.assign(this.bits[i], {
                    x: x + rand(-spread, spread), y: y + rand(-spread, spread), z: z + rand(-spread, spread),
                    vx: Math.cos(a) * s + push, vy: rand(0.3, 1) * up, vz: Math.sin(a) * s, spin: rand(-9, 9), turn: 0,
                    size: size * rand(0.6, 1.3), life, full: life * rand(0.8, 1.2), gravity, drift
                });
                this.bits[i].life = this.bits[i].full;
                this.mesh.setColorAt(i, this.colour.set(colours[n % colours.length]));
            }
            this.mesh.instanceColor.needsUpdate = true;
        }

        update(dt, speed, rush) {
            const d = this.dummy;
            this.bits.forEach((b, i) => {
                if (b.life <= 0) return;
                b.life -= dt;
                if (b.life <= 0) return this.hide(i);
                b.vy -= b.gravity * dt;
                b.x += (b.vx - speed * b.drift) * dt;
                b.y += b.vy * dt;
                b.z += b.vz * dt;
                if (b.y < 0.06) { b.y = 0.06; b.vy *= -0.4; b.vx *= 0.7; b.vz *= 0.7; }
                b.turn += b.spin * dt;
                d.position.set(b.x, b.y, b.z);
                d.rotation.set(b.turn, b.turn * 0.7, 0);
                d.scale.setScalar(b.size * Math.min(1, b.life / b.full * 1.6));
                d.updateMatrix();
                this.mesh.setMatrixAt(i, d.matrix);
            });
            this.mesh.instanceMatrix.needsUpdate = true;

            this.streakMaterial.opacity = rush * 0.42;
            this.streaks.visible = rush > 0.03;
            if (!this.streaks.visible) return;
            d.rotation.set(0, 0, 0);
            this.lines.forEach((l, i) => {
                l.x -= speed * 1.9 * dt;
                if (l.x < -18) Object.assign(l, { x: rand(40, 70), y: rand(0.6, 8), z: rand(-12, 5) });
                d.position.set(l.x, l.y, l.z);
                d.scale.set(l.len, 1, 1);
                d.updateMatrix();
                this.streaks.setMatrixAt(i, d.matrix);
            });
            this.streaks.instanceMatrix.needsUpdate = true;
        }
    };
})();
