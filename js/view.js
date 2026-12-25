'use strict';
// How the game looks from moment to moment: moving things, camera, messages, HUD and picture quality.
(() => {
    const T = TREX, C = T.config, $ = id => document.getElementById(id);
    const rand = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k, clamp01 = v => Math.max(0, Math.min(1, v));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const COINS = T.COINS = 220; // most coins in play at once: enough for the longest rocket trail at top speed
    const RESTING = T.RESTING = ['menu', 'style', 'powers']; // screens where the dino just jogs along

    T.View = class {
        replay(id, name) {
            const el = $(id);
            el.classList.remove(name);
            void el.offsetWidth; // makes the browser restart the animation
            el.classList.add(name);
        }
        toast(text, big = false) { $('toast').textContent = text; $('toast').classList.toggle('count', big); this.replay('toast', 'show'); }
        note(text) { $('note').textContent = text; this.replay('note', 'show'); }
        pulse(id) { this.replay(id, 'pulse'); }

        animate(dt, speed) {
            const t = this.world.time;
            for (const o of this.obstacles) {
                if (o.kind === 'ptero') {
                    const flap = Math.sin(t * 11 + o.phase);
                    o.root.position.set(o.x, o.base + Math.sin(t * 3 + o.phase) * 0.08, 0);
                    o.body.rotation.z = Math.cos(t * 11 + o.phase) * 0.05;
                    for (const w of o.wings) { w.inner.rotation.x = -w.s * flap * 0.6; w.outer.rotation.x = -w.s * (flap * 0.55 - 0.15); }
                } else if (o.kind === 'fireball') {
                    const drop = clamp01((o.x - 11) / 9); // starts at the boss, level by the time it matters
                    o.root.position.set(o.x, mix(o.base, o.from, drop * drop), 0);
                    o.root.rotation.x = t * 9;
                    this.effects.burst(1, o.x + 0.6, o.root.position.y, 0, [0xff5a1c, 0xffb31f], { power: 0.6, up: 1, size: 0.3, life: 0.35, drift: 0.4, gravity: 0 });
                } else if (o.hazard) {
                    o.hazard.draw(o, t);
                } else {
                    o.root.position.set(o.x, 0, 0);
                    if (o.kind !== 'rocks') o.root.rotation.z = Math.sin(t * 3 + o.x * 0.4) * 0.025;
                }
            }
            this.boss.animate(t);
            for (const p of this.pickups) { p.root.position.set(p.x, 1.6 + Math.sin(t * 4) * 0.18, 0); p.root.rotation.y = t * 2.6; }
            const d = this.dummy;
            for (let i = 0; i < COINS; i++) {
                const c = this.coins[i];
                d.position.set(c ? c.x : 0, c ? c.y + Math.sin(t * 4 + c.x * 0.3) * 0.06 : -500, 0);
                d.rotation.y = t * 3.4 + (c ? c.x * 0.15 : 0);
                d.updateMatrix();
                this.coinMesh.setMatrixAt(i, d.matrix);
            }
            this.coinMesh.instanceMatrix.needsUpdate = true;

            if (this.state !== 'over' && this.grounded) {
                this.dustTimer -= dt * speed;
                if (this.dustTimer < 0) {
                    this.dustTimer = this.ducking ? 1.1 : 2.4;
                    this.effects.burst(this.ducking ? 3 : 2, -0.3, 0.1, 0, [this.world.now.path], { power: 1, up: 2.2, size: 0.17, life: 0.45, drift: 0.5 });
                }
            }
            this.dino.update(dt, {
                y: this.y, vy: this.vy, grounded: this.grounded, ducking: this.ducking, speed, dead: this.state === 'over',
                shield: this.hasShield, blink: this.state === 'playing' && this.safe > 0, mega: this.mega > 0, flying: this.fly > 0
            });
        }

        /** Wide screens see the run from the side; upright phones from behind, so there is always time to react. */
        placeCamera(dt) {
            const cam = this.camera, t = this.world.time, tall = 1 - clamp01((cam.aspect - 0.6) / 0.8);
            const rush = calm ? 0 : clamp01((this.speed - C.speed.start) / C.speed.extra), lift = this.y * 0.13 + this.flyBlend * 3.4;
            const dressing = this.state === 'style', big = this.dino.big;
            this.flyBlend += ((this.fly > 0 ? 1 : 0) - this.flyBlend) * (1 - Math.exp(-dt * 3));
            this.menuBlend += ((RESTING.includes(this.state) ? 1 : 0) - this.menuBlend) * (1 - Math.exp(-dt * 3.2));
            this.styleBlend += ((dressing ? 1 : 0) - this.styleBlend) * (1 - Math.exp(-dt * 7));
            const m = this.menuBlend * this.menuBlend * (3 - 2 * this.menuBlend), sway = calm ? 0 : Math.sin(t * 0.35);
            const spot = (wide, upright, menuWide, menuTall) => mix(mix(wide, upright, tall), mix(menuWide, menuTall, tall), m);
            cam.position.set(
                spot(-5, -10, 7.2 + sway * 1.6, 7.5 + sway) - big * 2,
                spot(4.9, 6.4, 2.5, 3) + lift * (1 - m) + big * 1.6,
                spot(12.6, 3.4, 8.4 - sway * 1.2, 10.5) + big * tall * 6.5); // swing out so the fire is not hidden behind the dino
            this.look.set(spot(8.6, 8, 0.2, 0.3), spot(1.9, 1, 1.75, 1.9) + lift * (1 - m), spot(-1.2, -1.2, 0, 0));
            cam.lookAt(this.look);
            if (this.shake > 0.01 && !calm) {
                this.shake *= Math.exp(-dt * 5);
                cam.position.x += rand(-0.3, 0.3) * this.shake;
                cam.position.y += rand(-0.3, 0.3) * this.shake;
                cam.rotation.z += rand(-0.02, 0.02) * this.shake;
            }
            cam.fov = spot(46, 60, 46, 58) + rush * 9 * (1 - m);
            // Slide the picture aside so the dress-up panel never covers the dino
            const slide = this.styleBlend < 0.002 ? 0 : this.styleBlend, wideScreen = innerWidth > innerHeight;
            const raise = m > 0.002 ? mix(0.05, 0.1, tall) * m * (1 - slide) : 0; // raise the dino above the menu, most on upright phones
            if (slide || raise) cam.setViewOffset(innerWidth, innerHeight, wideScreen ? innerWidth * 0.2 * slide : 0, innerHeight * ((wideScreen ? 0 : 0.2 * slide) + raise), innerWidth, innerHeight);
            else cam.clearViewOffset(); // both also update the projection
            this.world.dome.position.copy(cam.position);
            this.placeTitle(m, t, raise);
            return rush;
        }

        /** The 3D title hangs in front of the camera and flies up when the run starts. */
        placeTitle(m, t, raised) {
            const { root, letters, width, height } = this.title, depth = 12;
            const viewH = 2 * depth * Math.tan(this.camera.fov * Math.PI / 360), viewW = viewH * this.camera.aspect;
            root.visible = m > 0.02 && this.styleBlend < 0.98;
            root.scale.setScalar(Math.min(viewW * 0.86 / width, viewH * 0.3 / height));
            root.position.set(0, viewH * (0.31 + (1 - m) * 0.7 + this.styleBlend - raised * 0.7), -depth);
            root.rotation.x = -0.12;
            for (const l of letters) {
                l.position.y = l.userData.y + Math.sin(t * 2.6 - l.userData.phase) * 0.45;
                l.rotation.y = Math.sin(t * 1.3 - l.userData.phase) * 0.28;
            }
        }

        resize() {
            this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.4, 2][this.quality]));
            this.renderer.setSize(innerWidth, innerHeight, false);
            this.camera.aspect = innerWidth / innerHeight;
            this.camera.updateProjectionMatrix();
        }

        /** If this device can't keep up, lower the resolution, then drop real shadows. */
        watchSpeed(ms) {
            if (document.hidden || ms > 250) return;
            this.frames.push(ms);
            if (this.frames.length < 90) return;
            const median = this.frames.sort((a, b) => a - b)[45];
            this.frames = [];
            if (median > 21 && this.quality > 0) {
                this.quality--;
                if (this.quality === 0) { this.world.sun.castShadow = false; this.dino.blob.visible = true; }
                this.resize();
            }
        }

        hud() {
            const set = (id, value) => { const el = $(id); if (el.textContent !== value) el.textContent = value; };
            set('score', String(this.score).padStart(5, '0'));
            set('best', `BEST ${String(Math.max(this.best, this.score)).padStart(5, '0')}`);
            set('coins', String(this.coinCount));
            const full = this.charge >= C.mega.coins, roar = $('roar');
            roar.classList.toggle('ready', full);
            roar.classList.toggle('active', this.mega > 0);
            $('roar-fill').style.transform = `scaleY(${this.mega > 0 ? this.mega / this.megaFor : this.charge / C.mega.coins})`;
            const next = this.obstacles.find(o => !o.gone && o.x > -0.6); // the list is always nearest first
            $('duck').classList.toggle('now', this.mega <= 0 && this.fly <= 0 && next?.level === 'mid' && next.x < this.speed * 0.95 * (1 + (next.hazard?.rush ?? 0)));
            $('power-shield').hidden = !this.hasShield;
            $('power-magnet').hidden = this.magnet <= 0;
            const bar = (id, part) => { $(id).style.transform = `scaleX(${clamp01(part)})`; };
            bar('magnet-bar', this.magnet / this.magnetFor);
            $('power-rocket').hidden = this.fly <= 0;
            bar('rocket-bar', this.fly / this.flyFor);
            $('combo').hidden = this.combo < 3;
            set('combo-times', `x${this.times}`);
            bar('combo-bar', this.comboTime / C.combo.time);
            $('boss').hidden = !this.boss.fighting;
            bar('boss-bar', this.boss.energy / C.boss.energy);
            bar('again-bar', this.asking / C.again.time);
        }
    };
})();
