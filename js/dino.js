'use strict';
// The dino's animation. Movement rules are in game.js; this only decides how it looks.
(() => {
    const T = TREX, ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

    T.Dino = class {
        constructor(scene) {
            Object.assign(this, T.models.buildDino());
            this.stride = 0;
            this.crouch = 0;
            this.air = 0;
            this.squash = 0;      // spring: positive = stretched, negative = squashed
            this.squashSpeed = 0;
            this.time = 0;
            this.fall = 0;
            this.big = 0;         // 0 = normal, 1 = full MEGA REX size
            this.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.75, 1), new THREE.MeshLambertMaterial({
                color: 0x59c8ff, emissive: 0x2b8fff, emissiveIntensity: 0.5, transparent: true, opacity: 0.28, flatShading: true, depthWrite: false
            }));
            this.shield.position.set(0.25, 1.3, 0);
            this.root.add(this.shield);
            this.rocket = new THREE.Mesh(T.models.vox(T.models.items.rocket), T.models.solid);
            this.rocket.position.set(-0.62, 1.5, 0);
            this.rocket.rotation.z = -0.5;
            this.rocket.scale.setScalar(1.5);
            this.root.add(this.rocket);
            this.blob = new THREE.Mesh(new THREE.CircleGeometry(0.95, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.28, depthWrite: false }));
            this.blob.rotation.x = -Math.PI / 2;
            this.blob.position.set(0.1, 0.02, 0);
            this.blob.visible = false; // stands in when real shadows are switched off on slow devices
            scene.add(this.root, this.blob);
        }

        kick(amount) { this.squashSpeed = amount; }
        dress(outfit) { T.models.dressDino(this, outfit); }

        /** s: { y, vy, grounded, ducking, speed, dead, shield, blink, mega, flying } */
        update(dt, s) {
            this.time += dt;
            const { legs, tail, torso, head, jaw, body } = this, t = this.time;
            T.models.clock.value = t;
            this.big = ease(this.big, s.mega ? 1 : 0, 7, dt);
            this.root.scale.setScalar(1 + this.big * T.config.mega.scale);
            this.crouch = ease(this.crouch, s.ducking && !s.dead ? 1 : 0, 26, dt);
            this.air = ease(this.air, s.grounded ? 0 : 1, 20, dt);
            this.squashSpeed += (-this.squash * 420 - this.squashSpeed * 19) * dt;
            this.squash += this.squashSpeed * dt;
            if (!s.dead) this.stride += dt * (5 + s.speed * 0.62);
            const c = this.crouch, a = this.air, run = 1 - a, p = this.stride, wave = Math.sin(p * 2);

            this.root.position.y = s.y;
            body.scale.set(1 - this.squash * 0.5, 1 + this.squash, 1 - this.squash * 0.5);
            body.position.y = run * Math.abs(Math.sin(p)) * 0.13 * (1 - c * 0.6) - c * 0.42;

            legs.forEach((leg, i) => {
                const q = p + i * Math.PI, swing = Math.sin(q), lift = Math.max(0, Math.cos(q));
                leg.thigh.rotation.z = run * (swing * 0.95 + c * 0.55) + a * (i ? 0.75 : 0.25);
                leg.shin.rotation.z = -(run * (lift * 1.25 + 0.12 + c * 0.85) + a * (i ? 1.2 : 0.8));
                leg.arm.rotation.z = -0.35 + run * swing * 0.4 + a * 1.1;
            });

            const lean = Math.max(-0.35, Math.min(0.35, s.vy * 0.017)) * a;
            torso.rotation.z = -0.06 - c * 0.42 + lean + wave * 0.025 * run;
            torso.rotation.y = Math.sin(p) * 0.07 * run;
            head.rotation.z = 0.06 + c * 0.4 - lean * 0.6 - wave * 0.05 * run;
            head.position.set(0.42 + c * 0.34, 0.8 - c * 0.42, 0);
            jaw.rotation.z = -0.1 - a * 0.32 - (s.dead ? 0.35 : 0) - this.big * 0.2 - Math.max(0, wave) * 0.05;
            tail.forEach((seg, i) => {
                seg.rotation.y = Math.sin(p - i * 0.8) * (0.16 + i * 0.05);
                seg.rotation.z = -0.07 * i + Math.sin(p * 2 - i) * 0.07 - lean * 0.7 + c * 0.16;
            });

            const blinking = !s.dead && t % 3.4 < 0.12;
            this.eyes.visible = !s.dead && !blinking;
            this.lids.visible = blinking;
            this.deadEyes.visible = s.dead;
            this.fall = s.dead ? ease(this.fall, 1, 5, dt) : 0;
            this.root.rotation.z = this.fall * 1.25;
            this.root.position.x = -this.fall * 1.3;
            this.root.position.y += this.fall * 0.25;

            this.root.visible = !s.blink || Math.floor(t * 14) % 2 === 0;
            this.rocket.visible = s.flying;
            this.shield.visible = s.shield;
            this.shield.rotation.set(t * 0.7, t, 0);
            this.shield.scale.setScalar(1 + Math.sin(t * 5) * 0.03);
            this.blob.scale.setScalar(Math.max(0.35, 1 - s.y * 0.16) * this.root.scale.x);
        }
    };
})();
