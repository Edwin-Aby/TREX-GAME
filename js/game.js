'use strict';
// Rules, input, camera and the main loop.
(() => {
    const T = TREX, C = T.config, $ = id => document.getElementById(id);
    const rand = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k, clamp01 = v => Math.max(0, Math.min(1, v));
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const store = {
        get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode: play on without saving */ } }
    };
    const POOL = 5, COINS = 60;

    T.Game = class {
        constructor(canvas) {
            this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFShadowMap;
            this.scene = new THREE.Scene();
            this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 420);
            this.scene.add(this.camera);
            this.world = new T.World(this.scene);
            this.effects = new T.Effects(this.scene);
            this.dino = new T.Dino(this.scene);
            this.best = parseInt(store.get('trexHighScore', '0'), 10) || 0;
            this.state = 'menu';
            this.held = { jump: false, duck: false };
            this.duckers = new Set(); // what is holding duck right now: key, swipe or button
            this.styleBlend = 0; // 1 = dress-up screen
            this.mouth = new THREE.Vector3();
            this.shake = 0;
            this.menuBlend = 1; // 1 = close-up menu camera, 0 = running camera
            this.look = new THREE.Vector3();
            this.quality = 2;
            this.frames = [];
            this.buildPools();
            this.title = T.models.buildTitle();
            this.camera.add(this.title.root);
            this.wardrobe = new T.Wardrobe(store, outfit => this.dino.dress(outfit));
            this.wardrobe.onBuy = () => { T.audio.power(); this.confetti(); };
            this.missions = new T.Missions(store, m => {
                T.audio.power();
                this.toast(`MISSION DONE! +${m.reward}`);
                this.confetti();
            });
            document.body.classList.toggle('played', this.best > 0);
            this.setSide(store.get('trexDuckSide', 'left'));
            this.reset();
            this.bindInput();
            T.audio.setMuted(store.get('trexMuted', '0') === '1');
            this.showMuted();
            $('menu-best').textContent = this.best;
            this.resize();
            this.renderer.compile(this.scene, this.camera);
            this.last = performance.now();
            this.renderer.setAnimationLoop(now => this.frame(now));
        }

        // ------------------------------------------------------------ setup
        buildPools() {
            const { vox, solid, litMaterial, obstacles, items, buildPtero } = T.models;
            const cactusMaterial = litMaterial();
            cactusMaterial.color = this.world.now.cactus;
            this.pools = {};
            const add = (kind, make) => {
                this.pools[kind] = Array.from({ length: POOL }, () => {
                    const thing = make();
                    thing.root.visible = false;
                    thing.kind = kind;
                    this.scene.add(thing.root);
                    return thing;
                });
            };
            for (const [kind, def] of Object.entries(obstacles)) {
                const geo = vox(def.boxes);
                add(kind, () => { const root = new THREE.Mesh(geo, cactusMaterial); root.castShadow = true; return { root }; });
            }
            add('ptero', () => buildPtero());
            for (const kind of ['shield', 'magnet']) {
                const geo = vox(items[kind]);
                add(kind, () => { const root = new THREE.Mesh(geo, solid); root.castShadow = true; root.scale.setScalar(1.35); return { root }; });
            }
            this.coinMesh = new THREE.InstancedMesh(vox(items.coin), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0xff9500, emissiveIntensity: 0.28 }), COINS);
            this.coinMesh.frustumCulled = false;
            this.coinMesh.castShadow = true;
            this.scene.add(this.coinMesh);
            this.dummy = new THREE.Object3D();
        }

        reset() {
            for (const pool of Object.values(this.pools)) pool.forEach(thing => this.release(thing));
            this.obstacles = [];
            this.pickups = [];
            this.coins = [];
            this.distance = 0;
            this.missions.renew();
            this.coinCount = 0;
            this.bonus = 0;
            this.charge = 0;
            this.mega = 0;
            this.fireTimer = 0;
            this.score = 0;
            this.speed = C.speed.start;
            this.nextObstacle = C.firstObstacle;
            this.nextPower = rand(260, 420);
            this.y = 0;
            this.vy = 0;
            this.grounded = true;
            this.sinceGround = 0;
            this.jumpWanted = 0;
            this.ducking = this.dive = this.hadDuck = false;
            this.hasShield = false;
            this.magnet = 0;
            this.safe = 0;
            this.streak = 0;
            this.streakTime = 0;
            this.slow = 1;
            this.deadFor = 0;
            this.level = 0;
            this.beatBest = false;
            this.dustTimer = 0;
        }

        start() {
            T.audio.unlock();
            this.reset();
            this.world.setBiome(0, this.state === 'over');
            this.setState('playing');
            T.audio.startMusic();
            this.jump();
            this.toast(this.world.biome.name);
        }

        setState(state) {
            this.state = state;
            document.body.dataset.state = state;
            $('pause').setAttribute('aria-label', state === 'paused' ? 'Resume' : 'Pause');
        }

        togglePause() {
            if (this.state === 'playing') {
                this.missions.show();
                this.setState('paused');
                this.letGo();
                T.audio.stopMusic();
            } else if (this.state === 'paused') {
                T.audio.unlock();
                this.setState('playing');
                T.audio.startMusic();
            }
        }

        openStyle() {
            if (this.state === 'over') this.reset();
            this.setState('style');
            this.wardrobe.refresh(true);
        }

        closeStyle() {
            this.wardrobe.close();
            this.setState('menu');
        }

        /** Which thumb ducks. ROAR always sits on the other side. */
        setSide(side) {
            this.side = side === 'right' ? 'right' : 'left';
            document.body.dataset.side = this.side;
            $('swap').textContent = `DUCK BUTTON: ${this.side.toUpperCase()}`;
        }

        // ------------------------------------------------------------ input
        /** Duck stays on until every key and finger holding it has let go. */
        duck(source, on) {
            if (on) this.duckers.add(source); else this.duckers.delete(source);
            this.held.duck = this.duckers.size > 0;
        }

        letGo() {
            this.duckers.clear();
            this.held.jump = this.held.duck = false;
            $('duck').classList.remove('down');
        }

        press() {
            if (this.state === 'style') return;
            T.audio.unlock();
            if (this.state === 'menu') this.start();
            else if (this.state === 'over') { if (this.deadFor > 1.1) this.start(); }
            else if (this.state === 'paused') this.togglePause();
            else { this.held.jump = true; this.jumpWanted = C.jump.buffer; }
        }

        bindInput() {
            const JUMP = ['Space', 'ArrowUp', 'KeyW'], DUCK = ['ArrowDown', 'KeyS'];
            addEventListener('keydown', e => {
                const onButton = document.activeElement?.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code);
                if (onButton) return; // the browser presses the focused button itself
                if (JUMP.includes(e.code) || (e.code === 'Enter' && this.state !== 'playing')) { e.preventDefault(); if (!e.repeat) this.press(); }
                else if (DUCK.includes(e.code)) { e.preventDefault(); this.duck('key', true); }
                else if (e.code === 'KeyR' && !e.repeat) this.roar();
                else if (e.code === 'Escape' && this.state === 'style') this.closeStyle();
                else if (['KeyP', 'Escape'].includes(e.code) && !e.repeat) this.togglePause();
                else if (e.code === 'KeyM' && !e.repeat) this.toggleMute();
            });
            addEventListener('keyup', e => {
                if (JUMP.includes(e.code)) this.held.jump = false;
                if (DUCK.includes(e.code)) this.duck('key', false);
            });

            // Touch and mouse: tap = jump, swipe down and hold = duck
            let finger = null, startY = 0;
            $('stage').addEventListener('pointerdown', e => {
                e.preventDefault();
                document.activeElement?.blur?.();
                finger = e.pointerId;
                startY = e.clientY;
                this.press();
            });
            addEventListener('pointermove', e => {
                if (e.pointerId === finger && this.state === 'playing' && e.clientY - startY > 26) {
                    this.duck('swipe', true);
                    this.held.jump = false;
                    this.jumpWanted = 0;
                }
            });
            const lift = e => { if (e.pointerId === finger) { finger = null; this.held.jump = false; this.duck('swipe', false); } };
            addEventListener('pointerup', lift);
            addEventListener('pointercancel', lift);

            // The button keeps hold of the finger that pressed it, so sliding off does not let go
            const duck = $('duck');
            duck.addEventListener('pointerdown', e => {
                e.preventDefault();
                duck.setPointerCapture(e.pointerId);
                this.duck('button', true);
                duck.classList.add('down');
                navigator.vibrate?.(12);
            });
            for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) duck.addEventListener(type, () => { this.duck('button', false); duck.classList.remove('down'); });
            $('roar').addEventListener('pointerdown', e => { e.preventDefault(); this.roar(); });

            const click = (id, action) => $(id).addEventListener('click', () => { $(id).blur(); T.audio.unlock(); action(); });
            click('play', () => this.start());
            click('again', () => this.start());
            click('resume', () => this.togglePause());
            click('pause', () => this.togglePause());
            click('mute', () => this.toggleMute());
            click('roar', () => this.roar());
            click('style-open', () => this.openStyle());
            click('style-again', () => this.openStyle());
            click('style-back', () => this.closeStyle());
            click('swap', () => { this.setSide(this.side === 'left' ? 'right' : 'left'); store.set('trexDuckSide', this.side); });

            // Android browsers offer to install the game as an app; show our own button for it
            let offer = null;
            addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = false; });
            addEventListener('appinstalled', () => { $('install').hidden = true; });
            click('install', () => { offer?.prompt(); offer = null; $('install').hidden = true; });

            addEventListener('contextmenu', e => e.preventDefault());
            addEventListener('resize', () => this.resize());
            addEventListener('blur', () => this.letGo());
            document.addEventListener('visibilitychange', () => { if (document.hidden && this.state === 'playing') this.togglePause(); });
        }

        toggleMute() {
            T.audio.setMuted(!T.audio.muted);
            store.set('trexMuted', T.audio.muted ? '1' : '0');
            this.showMuted();
        }

        showMuted() {
            document.body.classList.toggle('muted', T.audio.muted);
            $('mute').setAttribute('aria-label', T.audio.muted ? 'Turn sound on' : 'Turn sound off');
        }

        // ------------------------------------------------------------ spawning
        take(kind) {
            const thing = this.pools[kind].find(t => !t.busy);
            if (!thing) return null;
            thing.busy = true;
            thing.gone = thing.taken = thing.behind = thing.ducked = false;
            thing.gap = Infinity;
            thing.level = null;
            thing.root.visible = true;
            thing.root.rotation.set(0, 0, 0);
            return thing;
        }

        release(thing) { thing.busy = false; thing.root.visible = false; }

        speedAt(distance) { return C.speed.start + C.speed.extra * (1 - Math.exp(-distance / C.speed.ramp)); }

        pickKind(points) {
            const choices = [['small', 4]];
            if (points > 25) choices.push(['tall', 3], ['rocks', 2]);
            if (points > 60) choices.push(['trio', 3]);
            if (points > 90) choices.push(['ptero', 4]);
            if (points > 160) choices.push(['twins', 3]);
            let roll = Math.random() * choices.reduce((n, c) => n + c[1], 0);
            for (const [kind, weight] of choices) if ((roll -= weight) <= 0) return kind;
            return 'small';
        }

        spawn() {
            while (this.nextObstacle < C.spawnAhead) {
                const x = this.nextObstacle, at = this.distance + x, speed = this.speedAt(at), hard = clamp01(at / 5000);
                const kind = this.pickKind(at / C.unitsPerPoint), thing = this.take(kind);
                if (thing) {
                    thing.x = x;
                    if (kind === 'ptero') {
                        // low: jump it. mid: duck. high: harmless, just keep running
                        thing.level = ['low', 'mid', 'mid', 'high'][Math.floor(rand(0, 4))];
                        thing.base = { low: 0.85, mid: 2.15, high: 4.1 }[thing.level];
                        thing.w = 1.5;
                        thing.h = 0.5;
                        thing.phase = rand(0, 6);
                    } else {
                        thing.w = T.models.obstacles[kind].w;
                        thing.h = T.models.obstacles[kind].h;
                    }
                    this.obstacles.push(thing);
                }
                const gap = speed * (mix(...C.gap.min, hard) + Math.random() * mix(...C.gap.random, hard)) + (thing ? thing.w : 0);
                this.spawnTreats(x, gap, speed, kind, at);
                this.nextObstacle += gap;
            }
        }

        spawnTreats(x, gap, speed, kind, at) {
            const luck = Math.random();
            if (luck < 0.34 && kind !== 'ptero') {
                for (let i = -3; i <= 3; i++) this.addCoin(x + i * 0.085 * speed, 1.3 + 3.3 * (1 - (i / 4.2) ** 2)); // follows the jump
            } else if (luck < 0.62) {
                for (let i = 0; i < 5; i++) this.addCoin(x + gap / 2 + (i - 2) * 1.5, 1.1);
            }
            if (at > this.nextPower) {
                this.nextPower = at + rand(...C.powerEvery);
                const power = this.take(Math.random() < 0.5 ? 'shield' : 'magnet');
                if (power) { power.x = x + gap * 0.55; this.pickups.push(power); }
            }
        }

        addCoin(x, y) { if (this.coins.length < COINS) this.coins.push({ x, y, pull: 0 }); }

        // ------------------------------------------------------------ rules
        jump() {
            this.vy = C.jump.velocity;
            this.dive = false;
            this.grounded = false;
            this.sinceGround = 1;
            this.sinceJump = 0;
            this.jumpWanted = 0;
            this.dino.kick(3.2);
            this.missions.add('jumps');
            T.audio.jump();
            this.effects.burst(9, -0.2, 0.15, 0, [this.world.now.path, 0xffffff], { power: 3, up: 3, size: 0.2, life: 0.5 });
        }

        move(dt) {
            const j = C.jump;
            this.jumpWanted -= dt;
            if (this.held.duck !== this.hadDuck) this.dive = this.hadDuck = this.held.duck; // only a new press dives, so jumping while holding DUCK still works
            this.sinceGround = this.grounded ? 0 : this.sinceGround + dt;
            if (this.jumpWanted > 0 && this.sinceGround < j.coyote) this.jump();
            if (!this.grounded) {
                this.sinceJump += dt;
                if (!this.held.jump && this.sinceJump > j.minHold && this.vy > j.releaseVelocity) this.vy = j.releaseVelocity;
                this.vy -= j.gravity * (this.dive ? j.fastFall : 1) * dt;
                this.y += this.vy * dt;
                if (this.y <= 0) {
                    this.y = 0;
                    this.vy = 0;
                    this.grounded = true;
                    this.dino.kick(-4.6);
                    T.audio.land();
                    this.effects.burst(12, 0.1, 0.12, 0, [this.world.now.path, 0xffffff], { power: 4.5, up: 2.4, size: 0.2, life: 0.5 });
                }
            }
            this.ducking = this.held.duck && this.grounded;
        }

        hits(o) {
            const left = this.ducking ? -0.45 : -0.32, right = this.ducking ? 1.25 : 0.85;
            const top = this.y + (this.ducking ? 1.35 : 2.15), bottom = this.y + 0.12;
            const low = o.kind === 'ptero' ? o.base - 0.2 : 0;
            if (right <= o.x - o.w / 2 || left >= o.x + o.w / 2) return false;
            if (top > low && bottom < low + o.h) return true;
            // over or under it: remember the tightest gap
            o.gap = Math.min(o.gap, bottom >= low + o.h ? bottom - low - o.h : low - top);
            if (this.ducking && o.level === 'mid') o.ducked = true;
            return false;
        }

        /** Called once, when something is safely behind the dino. */
        passed(o) {
            o.behind = true;
            if (o.kind === 'ptero' && o.ducked) this.missions.add('ducks');
            if (o.gap >= C.closeCall.gap) return;
            this.bonus += C.closeCall.points;
            this.missions.add('close');
            this.note(`CLOSE! +${C.closeCall.points}`);
            T.audio.close();
        }

        step(dt) {
            this.speed = this.speedAt(this.distance);
            const dx = this.speed * dt;
            this.distance += dx;
            this.nextObstacle -= dx;
            this.move(dt);
            this.magnet = Math.max(0, this.magnet - dt);
            this.safe = Math.max(0, this.safe - dt);
            if (this.mega > 0) this.rampage(dt);
            this.streakTime -= dt;
            if (this.streakTime <= 0) this.streak = 0;

            for (const o of this.obstacles) o.x -= dx;
            for (const p of this.pickups) p.x -= dx;
            this.gatherTreats(dt, dx);
            for (const o of this.obstacles) {
                if (o.gone || o.behind) continue;
                if (o.x + o.w / 2 < -0.5) { this.passed(o); continue; }
                if (this.safe > 0 || this.mega > 0 || !this.hits(o)) continue;
                if (!this.hasShield) { this.die(); return; }
                this.breakShield(o);
            }

            const keep = t => { if (t.x > -30 && !t.taken && !t.gone) return true; this.release(t); return false; };
            this.obstacles = this.obstacles.filter(keep);
            this.pickups = this.pickups.filter(keep);
            this.coins = this.coins.filter(c => !c.taken && c.x > -16);
            this.spawn();
            this.countScore();
        }

        gatherTreats(dt, dx) {
            const cx = 0.25, cy = this.y + (this.ducking ? 0.8 : 1.2), reach = this.mega > 0 ? 2.2 : 1;
            for (const c of this.coins) {
                c.x -= dx;
                if (this.magnet > 0 && c.x < 13 && c.x > -4) {
                    c.pull = Math.min(1, c.pull + dt * 3.5);
                    const k = 1 - Math.exp(-dt * 16 * c.pull);
                    c.x += (cx - c.x) * k;
                    c.y += (cy - c.y) * k;
                }
                if (Math.abs(c.x - cx) < 0.95 * reach && Math.abs(c.y - cy) < 1.45 * reach) { c.taken = true; this.collect(c); }
            }
            for (const p of this.pickups) if (Math.abs(p.x - cx) < 1.2 && this.y < 2.4) { p.taken = true; this.powerUp(p); }
        }

        countScore() {
            const before = this.score;
            this.score = Math.floor(this.distance / C.unitsPerPoint) + this.coinCount * C.coinPoints + this.bonus;
            if (Math.floor(this.score / 100) > Math.floor(before / 100)) { T.audio.milestone(); this.pulse('score'); }
            if (!this.beatBest && this.best > 0 && this.score > this.best) {
                this.beatBest = true;
                this.toast('NEW BEST!');
                this.confetti();
            }
            this.missions.reach('score', this.score);
            const level = Math.floor(this.score / C.biomeEvery);
            if (level > this.level) {
                this.level = level;
                this.world.setBiome(level);
                this.missions.reach('world', level + 1);
                this.toast(this.world.biome.name);
                T.audio.newWorld();
            }
        }

        collect(c) {
            this.coinCount++;
            this.streak++;
            this.streakTime = 1.2;
            this.missions.add('coins');
            if (this.mega <= 0 && this.charge < C.mega.coins && ++this.charge === C.mega.coins) {
                T.audio.ready();
                this.toast(matchMedia('(pointer: coarse)').matches ? 'TAP ROAR!' : 'PRESS R TO ROAR!');
            }
            T.audio.coin(this.streak);
            this.effects.burst(6, c.x, c.y, 0, [0xffd23f, 0xfff3b0, 0xff9d14], { power: 3, up: 5, size: 0.15, life: 0.45, drift: 0.3 });
            this.pulse('coins');
        }

        powerUp(p) {
            const shield = p.kind === 'shield';
            T.audio.power();
            if (shield) this.hasShield = true; else this.magnet = C.magnetTime;
            this.toast(shield ? 'SHIELD!' : 'COIN MAGNET!');
            this.effects.burst(24, p.x, 1.5, 0, [shield ? 0x35b8ff : 0xff3d55, 0xffffff], { power: 6, up: 7, size: 0.2, life: 0.7, drift: 0.2 });
        }

        // ------------------------------------------------------------ MEGA REX
        roar() {
            if (this.state !== 'playing' || this.mega > 0 || this.charge < C.mega.coins) return;
            this.charge = 0;
            this.mega = C.mega.time;
            this.shake = 1;
            T.audio.roar();
            navigator.vibrate?.([60, 40, 120]);
            this.toast('MEGA REX!');
            this.missions.add('mega');
            this.effects.burst(50, 0.3, 1.5, 0, [0xff4a1c, 0xffb31f, 0xfff3b0], { power: 11, up: 9, size: 0.3, life: 0.9, drift: 0.2 });
        }

        /** While giant: breathe fire and smash whatever comes into range. */
        rampage(dt) {
            this.mega -= dt;
            if (this.mega <= 0) { this.mega = 0; this.safe = 1.5; return; } // a moment to shrink safely
            this.fireTimer -= dt;
            if (this.fireTimer <= 0) {
                this.fireTimer = 0.03;
                const m = this.dino.jaw.getWorldPosition(this.mouth);
                this.effects.burst(4, m.x + 1.7, m.y, 0, [0xff1a00, 0xff4a00, 0xff8400, 0xffc400], { power: 2.4, up: -7, size: 0.5, life: 0.42, drift: 0, gravity: -6, push: 17 });
            }
            for (const o of this.obstacles) {
                if (o.gone || o.x > C.mega.reach || o.x < -2) continue;
                o.gone = true;
                this.bonus += C.mega.points;
                this.missions.add('smash');
                this.shake = Math.max(this.shake, 0.35);
                T.audio.smash();
                this.pulse('score');
                this.effects.burst(26, o.x, o.kind === 'ptero' ? o.base : 1, 0, [0x3fc46f, 0xff8a1f, 0xffd23f, 0x3a2a2a], { power: 9, up: 11, size: 0.32, life: 0.9, drift: 0.2 });
            }
        }

        breakShield(o) {
            this.hasShield = false;
            this.safe = 1.3;
            o.gone = true;
            this.shake = 0.5;
            T.audio.shieldBreak();
            this.effects.burst(30, o.x, 1.2, 0, [0x35b8ff, 0xffffff, 0x5fd68a], { power: 8, up: 9, size: 0.26, life: 0.8, drift: 0.2 });
        }

        confetti() {
            this.effects.burst(60, 2, 3.5, 0, [0xff4f6d, 0xffd23f, 0x4fd66b, 0x2fc4ff, 0x9a6bff], { power: 8, up: 10, size: 0.22, life: 1.6, gravity: 12, drift: 0.1 });
        }

        die() {
            this.setState('over');
            this.shake = 1;
            this.slow = 0.12;
            this.deadFor = 0;
            this.shown = false;
            T.audio.crash();
            T.audio.stopMusic();
            navigator.vibrate?.(120);
            this.effects.burst(34, 0.8, 1.3, 0, [0xffd23f, 0xff8a3d, 0xffffff, 0x35c46a], { power: 8, up: 9, size: 0.26, life: 1, drift: 0.1 });
            this.record = this.score > this.best;
            if (this.record) { this.best = this.score; store.set('trexHighScore', String(this.best)); }
            const earned = this.coinCount + this.missions.settle();
            this.wardrobe.earn(earned);
            document.body.classList.add('played');
            $('final').textContent = this.score;
            $('final-best').textContent = $('menu-best').textContent = this.best;
            $('final-coins').textContent = `+${earned}`;
            $('record').hidden = !this.record;
        }

        // ------------------------------------------------------------ picture
        replay(id, name) {
            const el = $(id);
            el.classList.remove(name);
            void el.offsetWidth; // makes the browser restart the animation
            el.classList.add(name);
        }
        toast(text) { $('toast').textContent = text; this.replay('toast', 'show'); }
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
                } else {
                    o.root.position.set(o.x, 0, 0);
                    if (o.kind !== 'rocks') o.root.rotation.z = Math.sin(t * 3 + o.x * 0.4) * 0.025;
                }
            }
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
                shield: this.hasShield, blink: this.state === 'playing' && this.safe > 0, mega: this.mega > 0
            });
        }

        /** Wide screens see the run from the side; upright phones from behind, so there is always time to react. */
        placeCamera(dt) {
            const cam = this.camera, t = this.world.time, tall = 1 - clamp01((cam.aspect - 0.6) / 0.8);
            const rush = calm ? 0 : clamp01((this.speed - C.speed.start) / C.speed.extra), lift = this.y * 0.13;
            const dressing = this.state === 'style', big = this.dino.big;
            this.menuBlend += ((this.state === 'menu' || dressing ? 1 : 0) - this.menuBlend) * (1 - Math.exp(-dt * 3.2));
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
            const raise = m > 0.002 ? 0.06 * tall * m * (1 - slide) : 0; // upright phones: raise the dino above the menu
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
            $('roar-fill').style.transform = `scaleY(${this.mega > 0 ? this.mega / C.mega.time : this.charge / C.mega.coins})`;
            const next = this.obstacles.find(o => !o.gone && o.x > -0.6); // the list is always nearest first
            $('duck').classList.toggle('now', this.mega <= 0 && next?.level === 'mid' && next.kind === 'ptero' && next.x < this.speed * 0.95);
            $('power-shield').hidden = !this.hasShield;
            $('power-magnet').hidden = this.magnet <= 0;
            $('magnet-bar').style.transform = `scaleX(${this.magnet / C.magnetTime})`;
        }

        frame(now) {
            const ms = now - this.last;
            this.last = now;
            this.watchSpeed(ms);
            this.tick(Math.min(Math.max(ms, 0) / 1000, 0.05));
            this.renderer.render(this.scene, this.camera);
        }

        /** Advance by dt seconds. Rules run in small equal steps, so 30, 60 and 120 fps screens all play the same. */
        tick(dt) {
            if (this.state === 'paused') return;
            let speed = this.state === 'menu' || this.state === 'style' ? 9 : this.speed, visual = dt;
            if (this.state === 'playing') {
                const n = Math.ceil(dt / 0.009);
                for (let i = 0; i < n && this.state === 'playing'; i++) this.step(dt / n);
                speed = this.speed;
            }
            if (this.state === 'over') {
                this.deadFor += dt;
                this.slow = Math.min(1, this.slow + dt * 1.3);
                visual = dt * this.slow; // slow motion right after the crash
                speed = 0;
                this.y = Math.max(0, this.y - 9 * visual);
                if (this.deadFor > 0.75 && !this.shown) {
                    this.shown = true;
                    document.body.dataset.state = 'card';
                    if (this.record) this.confetti();
                }
            }
            this.world.update(visual, speed);
            this.animate(visual, speed);
            const rush = this.placeCamera(dt);
            this.effects.update(visual, speed, this.state === 'playing' ? rush : 0);
            T.audio.update(this.world.index, rush);
            this.hud();
        }
    };

    try {
        T.game = new T.Game($('view'));
    } catch (error) {
        console.error(error);
        document.body.dataset.state = 'broken';
    }

    // Playing without internet. Not available when the file is opened straight from a folder.
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(error => console.info('Offline play is off:', error.message));
})();
