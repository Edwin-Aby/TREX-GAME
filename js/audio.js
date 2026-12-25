'use strict';
// All sound is synthesised live, so there are no audio files to load.
(() => {
    const T = TREX;
    // Four-chord loops, one per world (MIDI note numbers)
    const CHORDS = [
        [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]],
        [[52, 55, 59], [60, 64, 67], [55, 59, 62], [50, 54, 57]],
        [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]],
        [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]],
        [[55, 58, 62], [51, 55, 58], [58, 62, 65], [53, 57, 60]],
        [[50, 53, 57], [48, 52, 55], [46, 50, 53], [45, 49, 52]],
        [[60, 64, 67], [62, 65, 69], [64, 67, 71], [65, 69, 72]],
        [[52, 55, 58], [53, 56, 60], [52, 55, 58], [51, 54, 58]] // the boss
    ];
    const ARP = [0, 2, 1, 2, 0, 2, 1, 2];
    const hz = note => 440 * 2 ** ((note - 69) / 12);

    T.audio = {
        ctx: null, muted: false, playing: false, step: 0, nextAt: 0, world: 0, rush: 0,

        /** Browsers only allow sound after a tap or key press, so this runs on the first one. */
        unlock() {
            if (!this.ctx) {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return;
                this.ctx = new Ctx();
                this.out = this.ctx.createGain();
                this.out.gain.value = this.muted ? 0 : 0.5;
                const squash = this.ctx.createDynamicsCompressor();
                this.out.connect(squash).connect(this.ctx.destination);
                this.music = this.ctx.createGain();
                this.music.gain.value = 0;
                this.music.connect(this.out);
                const len = this.ctx.sampleRate * 0.4;
                this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
                const data = this.noise.getChannelData(0);
                for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
            }
            if (this.ctx.state !== 'running') this.ctx.resume().catch(() => { /* retried on the next tap */ });
        },

        setMuted(muted) {
            this.muted = muted;
            if (this.ctx) this.out.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.03);
        },

        tone(from, to, length, { type = 'square', volume = 0.2, delay = 0, at, bus } = {}) {
            if (!this.ctx) return;
            const t = at ?? this.ctx.currentTime + delay, osc = this.ctx.createOscillator(), env = this.ctx.createGain();
            osc.type = type;
            osc.frequency.setValueAtTime(from, t);
            osc.frequency.exponentialRampToValueAtTime(to, t + length);
            env.gain.setValueAtTime(volume, t);
            env.gain.exponentialRampToValueAtTime(0.0008, t + length);
            osc.connect(env).connect(bus || this.out);
            osc.start(t);
            osc.stop(t + length + 0.02);
        },

        hiss(length, frequency, volume, at, bus) {
            if (!this.ctx) return;
            const t = at ?? this.ctx.currentTime, src = this.ctx.createBufferSource(), filter = this.ctx.createBiquadFilter(), env = this.ctx.createGain();
            src.buffer = this.noise;
            filter.type = 'bandpass';
            filter.frequency.value = frequency;
            env.gain.setValueAtTime(volume, t);
            env.gain.exponentialRampToValueAtTime(0.0008, t + length);
            src.connect(filter).connect(env).connect(bus || this.out);
            src.start(t);
            src.stop(t + length);
        },

        jump() { this.tone(260, 620, 0.16, { volume: 0.13 }); },
        land() { this.tone(150, 60, 0.1, { type: 'sine', volume: 0.35 }); this.hiss(0.08, 700, 0.12); },
        coin(streak) { const n = 79 + Math.min(streak, 12); this.tone(hz(n), hz(n), 0.07, { volume: 0.1 }); this.tone(hz(n + 5), hz(n + 5), 0.18, { volume: 0.1, delay: 0.06 }); },
        milestone() { [72, 76, 79].forEach((n, i) => this.tone(hz(n), hz(n), 0.14, { volume: 0.11, delay: i * 0.08 })); },
        power() { [60, 64, 67, 72, 76].forEach((n, i) => this.tone(hz(n), hz(n), 0.16, { type: 'triangle', volume: 0.28, delay: i * 0.055 })); },
        newWorld() { [55, 62, 67, 71, 74, 79].forEach((n, i) => this.tone(hz(n), hz(n), 0.5, { type: 'triangle', volume: 0.16, delay: i * 0.07 })); },
        shieldBreak() { this.tone(900, 120, 0.35, { type: 'sawtooth', volume: 0.16 }); this.hiss(0.3, 2600, 0.35); },
        combo(level) { const n = 67 + level * 3; this.tone(hz(n), hz(n + 7), 0.16, { type: 'triangle', volume: 0.24 }); },
        rocket() { this.tone(110, 720, 0.7, { type: 'sawtooth', volume: 0.12 }); this.hiss(0.4, 900, 0.5); },
        boss() { [0, 0.28, 0.56].forEach(delay => this.tone(160, 110, 0.24, { type: 'sawtooth', volume: 0.26, delay })); },
        fireball() { this.tone(420, 130, 0.26, { type: 'sawtooth', volume: 0.12 }); },
        win() { [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.tone(hz(n), hz(n), 0.32, { volume: 0.13, delay: i * 0.09 })); },
        count() { this.tone(520, 520, 0.12, { type: 'triangle', volume: 0.26 }); },
        close() { this.tone(520, 1250, 0.13, { type: 'triangle', volume: 0.26 }); },
        ready() { [67, 71, 74, 79].forEach((n, i) => this.tone(hz(n), hz(n), 0.12, { volume: 0.12, delay: i * 0.06 })); },
        roar() {
            this.tone(190, 48, 1.1, { type: 'sawtooth', volume: 0.34 });
            this.tone(127, 36, 1.2, { type: 'square', volume: 0.2 });
            this.hiss(0.4, 420, 0.9);
        },
        smash() { this.tone(170, 45, 0.18, { type: 'square', volume: 0.2 }); this.hiss(0.2, 1100, 0.45); },
        thud() { this.tone(120, 38, 0.3, { type: 'sine', volume: 0.5 }); this.hiss(0.2, 380, 0.5); },
        erupt() { this.tone(90, 300, 0.3, { type: 'sawtooth', volume: 0.1 }); this.hiss(0.35, 1300, 0.45); },
        crash() { this.tone(300, 38, 0.6, { type: 'sawtooth', volume: 0.28 }); this.hiss(0.38, 500, 0.8); },

        startMusic() {
            if (!this.ctx) return;
            this.playing = true;
            this.step = 0;
            this.nextAt = this.ctx.currentTime + 0.06;
            this.music.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1);
        },
        stopMusic() {
            this.playing = false;
            if (this.ctx) this.music.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
        },

        /** Called every frame: queue the notes that fall in the next fraction of a second. */
        update(world, rush) {
            if (!this.playing || !this.ctx || this.ctx.state !== 'running') return;
            const now = this.ctx.currentTime, bus = this.music;
            if (this.nextAt < now - 0.3) this.nextAt = now + 0.05; // tab was asleep: skip what was missed
            while (this.nextAt < now + 0.14) {
                const s = this.step, t = this.nextAt, chord = CHORDS[world % CHORDS.length][(s >> 4) % 4], beat = s % 16, len = 60 / (118 + rush * 42) / 4;
                if (beat % 4 === 0) this.tone(150, 45, 0.13, { type: 'sine', volume: 0.42, at: t, bus });
                if (beat % 8 === 4) this.hiss(0.13, 1900, 0.2, t, bus);
                if (beat % 2 === 0) this.hiss(0.035, 7500, 0.09, t, bus);
                if ([0, 3, 6, 8, 11, 14].includes(beat)) this.tone(hz(chord[0] - 24), hz(chord[0] - 24), len * 2.2, { type: 'triangle', volume: 0.3, at: t, bus });
                this.tone(hz(chord[ARP[beat % 8]] + 12), hz(chord[ARP[beat % 8]] + 12), len * 1.3, { volume: 0.034, at: t, bus });
                this.step++;
                this.nextAt += len;
            }
        }
    };
})();
