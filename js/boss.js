'use strict';
// The boss: a giant flyer that throws fireballs. Dodge them, or ROAR at it, until its energy runs out.
(() => {
    const T = TREX, B = T.config.boss;
    const SCALE = 3.3, PLACE = 25, HEIGHT = 5.6; // where it hovers

    T.Boss = class {
        constructor(scene) {
            Object.assign(this, T.models.buildPtero({ main: 0x7a35e8, dark: 0x4a1ba8, light: 0xff7ad0 }));
            this.root.scale.setScalar(SCALE);
            scene.add(this.root);
            this.reset();
        }

        reset() {
            this.phase = 'away'; // away -> fight -> falling -> away
            this.next = B.first;
            this.energy = 0;
            this.root.visible = false;
        }

        get fighting() { return this.phase === 'fight'; }

        begin() {
            this.phase = 'fight';
            this.energy = B.energy;
            this.x = 75;
            this.y = HEIGHT;
            this.throwIn = B.firstThrow;
            this.root.visible = true;
        }

        /** Move and attack. onThrow(x, y) launches a fireball. */
        step(dt, onThrow) {
            if (this.phase === 'fight') {
                this.x += (PLACE - this.x) * (1 - Math.exp(-dt * 2.2));
                this.throwIn -= dt;
                if (this.throwIn > 0) return;
                const [fresh, tired] = B.throwEvery;
                this.throwIn = tired + (fresh - tired) * (this.energy / B.energy); // faster as it tires
                onThrow(this.x - 3.6, this.y);
            } else if (this.phase === 'falling') {
                this.x += 6 * dt;
                this.y -= 9 * dt;
                if (this.y < -6) { this.phase = 'away'; this.root.visible = false; }
            }
        }

        /** Returns true when this was the final blow. */
        hurt(amount, distance) {
            this.energy -= amount;
            if (this.energy > 0) return false;
            this.energy = 0;
            this.phase = 'falling';
            this.next = distance + B.every;
            return true;
        }

        animate(t) {
            if (this.phase === 'away') return;
            const flap = Math.sin(t * 5), falling = this.phase === 'falling';
            this.root.position.set(this.x, this.y + Math.sin(t * 1.7) * 0.5, -0.5);
            this.root.rotation.z = falling ? t * 5 : Math.sin(t * 1.7) * 0.06;
            for (const w of this.wings) { w.inner.rotation.x = -w.s * flap * 0.5; w.outer.rotation.x = -w.s * (flap * 0.5 - 0.15); }
        }
    };
})();
