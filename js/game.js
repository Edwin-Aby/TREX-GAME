'use strict';
// Rules, input and the main loop. How it looks is in view.js, which this builds on.
(() => {
    const T = TREX, C = T.config, $ = id => document.getElementById(id);
    const rand = (a, b) => a + Math.random() * (b - a), mix = (a, b, k) => a + (b - a) * k, clamp01 = v => Math.max(0, Math.min(1, v));
    const store = {
        get(key, fallback) { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } },
        set(key, value) { try { localStorage.setItem(key, value); } catch { /* private mode: play on without saving */ } }
    };
    const POOL = 5, { COINS, RESTING } = T;
    const SHOPS = ['style', 'powers'];

    T.Game = class extends T.View {
        constructor(canvas) {
            super();
            this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFShadowMap;
            this.scene = new THREE.Scene();
            this.camera = new THREE.PerspectiveCamera(50, 1, 0.3, 420);
            this.scene.add(this.camera);
            this.world = new T.World(this.scene);
            this.effects = new T.Effects(this.scene);
            this.dino = new T.Dino(this.scene);
            this.boss = new T.Boss(this.scene);
            this.best = parseInt(store.get('trexHighScore', '0'), 10) || 0;
            this.state = 'menu';
            this.held = { jump: false, duck: false };
            this.duckers = new Set(); // what is holding duck right now: key, swipe or button
            this.styleBlend = 0; // 1 = dress-up screen
            this.mouth = new THREE.Vector3();
            this.shake = 0;
            this.flyBlend = 0; // 1 = camera raised for a rocket ride
            this.menuBlend = 1; // 1 = close-up menu camera, 0 = running camera
            this.look = new THREE.Vector3();
            this.quality = 2;
            this.frames = [];
            this.buildPools();
            this.title = T.models.buildTitle();
            this.camera.add(this.title.root);
            this.wardrobe = new T.Wardrobe(store, outfit => this.dino.dress(outfit));
            const cheer = text => { T.audio.unlock(); T.audio.power(); this.toast(text); this.confetti(); };
            this.wardrobe.onBuy = () => cheer('UNLOCKED!');
            this.progress = new T.Progress(store, this.wardrobe, cheer);
            $('again-cost').textContent = C.again.cost;
            this.missions = new T.Missions(store, m => {
                T.audio.power();
                this.toast(`MISSION DONE! +${m.reward}`);
                this.confetti();
            });
            this.recoverRun();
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
            for (const hazard of T.hazards) add(hazard.kind, () => ({ ...hazard.make(), hazard }));
            for (const kind of ['shield', 'magnet', 'rocket', 'fireball']) {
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
            this.boss.reset();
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
            this.fly = 0;
            this.megaFor = this.progress.value('mega');
            this.magnetFor = this.progress.value('magnet');
            this.flyFor = this.progress.value('rocket');
            this.combo = this.comboTime = 0;
            this.usedAgain = false;
            this.asking = 0; // seconds left to take the second chance
            this.finishedAt = null;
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
            if (this.state === 'playing' || this.state === 'counting') {
                this.missions.show();
                this.setState('paused');
                this.letGo();
                T.audio.stopMusic();
                this.keepRun();
            } else if (this.state === 'paused') {
                T.audio.unlock();
                this.setState('counting');
                document.body.dataset.state = 'playing'; // same buttons as a run, so a thumb can get ready
                this.countLeft = C.countIn.from * C.countIn.beat;
                this.count = 0;
            }
        }

        /** 3-2-1 after a pause. The road stands still until it ends. */
        countIn(dt) {
            this.countLeft -= dt;
            if (this.countLeft <= 0) {
                this.setState('playing');
                T.audio.startMusic();
                return;
            }
            const count = Math.ceil(this.countLeft / C.countIn.beat);
            if (count === this.count) return;
            this.count = count;
            T.audio.count();
            this.toast(String(count), true);
        }

        /** Leave a paused run for good. It still pays out. */
        quit() {
            const paid = this.finishedAt !== null; // the results card has already shown the coins
            this.finish();
            this.reset();
            this.setState('menu');
            if (!paid && this.earned > 0) this.toast(`+${this.earned} COINS`);
        }

        restart() {
            this.finish();
            this.state = 'over'; // so the first world comes back at once
            this.start();
        }

        /** Note down a paused run, in case the phone closes the game before it ends. */
        keepRun() {
            this.missions.save();
            store.set('trexRun', JSON.stringify({ score: this.score, coins: this.coinCount + this.missions.owed }));
        }

        /** Pay out a run that was paused and never finished. */
        recoverRun() {
            const { score, coins } = this.wardrobe.read('trexRun', {}), whole = n => Number.isInteger(n) && n >= 0;
            store.set('trexRun', 'null');
            if (!whole(score) || !whole(coins)) return;
            if (score > this.best) { this.best = score; store.set('trexHighScore', String(score)); }
            const earned = coins + this.progress.addRun(score);
            this.wardrobe.earn(earned);
            if (earned > 0) this.toast(`LAST RUN: +${earned} COINS`);
        }

        /** screen: 'style' or 'powers' */
        openShop(screen) {
            if (this.state === 'over') this.reset();
            this.setState(screen);
            this.wardrobe.refresh(true);
            this.progress.show();
        }

        closeShop() {
            this.wardrobe.close();
            this.setState('menu');
        }

        /** The Android back button. Returns false when there is nothing to go back from. */
        back() {
            if (SHOPS.includes(this.state)) this.closeShop();
            else if (this.state === 'playing' || this.state === 'counting') this.togglePause();
            else if (this.state === 'over') this.quit();
            else return false;
            return true;
        }

        share() {
            const text = `I scored ${this.score} in T-Rex Runner! Can you beat me?`, url = 'https://edwin-aby.github.io/TREX-GAME/';
            if (window.AndroidApp) window.AndroidApp.share(`${text} ${url}`);
            else if (navigator.share) navigator.share({ text, url }).catch(() => { /* closed without sharing */ });
            else navigator.clipboard?.writeText(`${text} ${url}`).then(() => this.toast('COPIED!'), () => this.toast('COULD NOT COPY'));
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
            if (SHOPS.includes(this.state)) return;
            T.audio.unlock();
            if (this.state === 'menu') this.start();
            else if (this.state === 'over') { if (this.finishedAt !== null && this.deadFor - this.finishedAt > 0.35) this.start(); }
            else if (this.state === 'paused') this.togglePause();
            else if (this.state === 'counting') this.held.jump = true; // ready to climb if this is a rocket ride
            else { this.held.jump = true; this.jumpWanted = C.jump.buffer; }
        }

        bindInput() {
            const JUMP = ['Space', 'ArrowUp', 'KeyW'], DUCK = ['ArrowDown', 'KeyS'];
            addEventListener('keydown', e => {
                const onButton = document.activeElement?.tagName === 'BUTTON' && ['Space', 'Enter'].includes(e.code);
                if (onButton) return; // the browser presses the focused button itself
                if (this.asking > 0 && ['Enter', 'Escape'].includes(e.code)) { if (e.code === 'Enter') this.playOn(); else this.finish(); }
                else if (JUMP.includes(e.code) || (e.code === 'Enter' && this.state !== 'playing')) { e.preventDefault(); if (!e.repeat) this.press(); }
                else if (DUCK.includes(e.code)) { e.preventDefault(); this.duck('key', true); }
                else if (e.code === 'KeyR' && !e.repeat) this.roar();
                else if (e.code === 'Escape' && SHOPS.includes(this.state)) this.closeShop();
                else if (['KeyP', 'Escape'].includes(e.code) && !e.repeat) this.togglePause();
                else if (e.code === 'KeyM' && !e.repeat) this.toggleMute();
            });
            addEventListener('keyup', e => {
                if (JUMP.includes(e.code) || e.code === 'Enter') this.held.jump = false;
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
                if (e.pointerId === finger && ['playing', 'counting'].includes(this.state) && e.clientY - startY > 26) {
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
            click('restart', () => this.restart());
            click('quit', () => this.quit());
            click('pause', () => this.togglePause());
            click('mute', () => this.toggleMute());
            click('roar', () => this.roar());
            for (const shop of SHOPS) {
                click(`${shop}-open`, () => this.openShop(shop));
                click(`${shop}-again`, () => this.openShop(shop));
                click(`${shop}-back`, () => this.closeShop());
            }
            click('play-on', () => this.playOn());
            click('give-up', () => this.finish());
            click('share', () => this.share());
            click('swap', () => { this.setSide(this.side === 'left' ? 'right' : 'left'); store.set('trexDuckSide', this.side); });

            // Android browsers offer to install the game as an app; show our own button for it
            let offer = null;
            addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = false; });
            addEventListener('appinstalled', () => { $('install').hidden = true; });
            click('install', () => { offer?.prompt(); offer = null; $('install').hidden = true; });

            addEventListener('contextmenu', e => e.preventDefault());
            addEventListener('resize', () => this.resize());
            addEventListener('blur', () => this.letGo());
            document.addEventListener('visibilitychange', () => { 
                if (!document.hidden) return;
                if (this.state === 'playing' || this.state === 'counting') this.togglePause();
                else if (this.state === 'over') this.finish(); // save the run before the app may be closed
            });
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
            thing.gone = thing.taken = thing.behind = thing.ducked = thing.done = false;
            thing.gap = Infinity;
            thing.level = null;
            thing.base = 0; // height above the ground, for things that fly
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
            if (points > C.hazard.from) choices.push([T.hazards[Math.floor(points / C.biomeEvery) % T.hazards.length].kind, C.hazard.weight]);
            let roll = Math.random() * choices.reduce((n, c) => n + c[1], 0);
            for (const [kind, weight] of choices) if ((roll -= weight) <= 0) return kind;
            return 'small';
        }

        spawn() {
            if (this.boss.fighting) return;
            if (this.distance + this.nextObstacle > this.boss.next) { // leave the road clear, then let the boss in
                if (this.fly <= 0 && !this.obstacles.some(o => o.x > 0)) this.bossArrives();
                return;
            }
            while (this.nextObstacle < C.spawnAhead) {
                const x = this.nextObstacle, at = this.distance + x, speed = this.speedAt(at), hard = clamp01(at / 5000);
                const kind = this.pickKind(at / C.unitsPerPoint), thing = this.take(kind);
                if (thing) {
                    thing.x = x;
                    if (kind === 'ptero') {
                        thing.level = ['low', 'mid', 'mid', 'high'][Math.floor(rand(0, 4))];
                        thing.base = C.heights[thing.level];
                        thing.w = 1.5;
                        thing.h = 0.5;
                        thing.phase = rand(0, 6);
                    } else if (thing.hazard) {
                        const { w, h, rush, levels } = thing.hazard;
                        Object.assign(thing, { w, h, level: levels?.[Math.floor(rand(0, levels.length))] ?? null });
                        thing.base = C.heights[thing.level] ?? 0;
                        thing.x = x + rush * Math.min(x, C.hazard.near); // starts further back, so it still arrives in its own gap
                        thing.hazard.move(thing, this);
                    } else {
                        thing.w = T.models.obstacles[kind].w;
                        thing.h = T.models.obstacles[kind].h;
                    }
                    this.obstacles.push(thing);
                }
                const gap = speed * (mix(...C.gap.min, hard) + Math.random() * mix(...C.gap.random, hard)) + (thing ? thing.w : 0);
                this.spawnTreats(x, gap, speed, !thing?.level, at);
                this.nextObstacle += gap;
            }
        }

        spawnTreats(x, gap, speed, jumpable, at) {
            const luck = Math.random();
            if (luck < 0.34 && jumpable) {
                for (let i = -3; i <= 3; i++) this.addCoin(x + i * 0.085 * speed, 1.3 + 3.3 * (1 - (i / 4.2) ** 2)); // follows the jump
            } else if (luck < 0.62) {
                for (let i = 0; i < 5; i++) this.addCoin(x + gap / 2 + (i - 2) * 1.5, 1.1);
            }
            if (at > this.nextPower) {
                this.nextPower = at + rand(...C.powerEvery) * this.progress.value('luck');
                const power = this.take(['shield', 'magnet', 'rocket'][Math.floor(rand(0, 3))]);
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
            if (this.fly > 0) { this.steerRocket(dt); return; }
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
            const low = o.base ? o.base - 0.2 : 0;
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
            if (o.ducked) { this.missions.add('ducks'); this.addCombo(C.combo.duck); }
            if (o.kind === 'fireball' && this.boss.fighting) this.hurtBoss(1);
            if (o.gap >= C.closeCall.gap) return;
            this.addCombo(C.combo.close);
            const points = C.closeCall.points * this.times;
            this.bonus += points;
            this.missions.add('close');
            this.note(`CLOSE! +${points}`);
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
            this.comboTime -= dt;
            if (this.comboTime <= 0) this.combo = 0;
            this.boss.step(dt, (x, y) => this.throwFireball(x, y));

            for (const o of this.obstacles) {
                const rush = o.hazard?.rush ?? 0;
                o.x -= dx * (o.x < C.hazard.near * (1 + rush) ? 1 + rush : 1) + (o.kind === 'fireball' ? C.boss.fireball * dt : 0);
                o.hazard?.move(o, this);
            }
            for (const p of this.pickups) p.x -= dx;
            this.gatherTreats(dt, dx);
            for (const o of this.obstacles) {
                if (o.gone || o.behind) continue;
                if (o.x + o.w / 2 < -0.5) { this.passed(o); continue; }
                if (this.safe > 0 || this.mega > 0 || this.fly > 0 || !this.hits(o)) continue;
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
            this.score = Math.floor(this.distance / C.unitsPerPoint) + this.bonus;
            if (Math.floor(this.score / 100) > Math.floor(before / 100)) { T.audio.milestone(); this.pulse('score'); }
            if (!this.beatBest && this.best > 0 && this.score > this.best) {
                this.beatBest = true;
                this.toast('NEW BEST!');
                this.confetti();
            }
            this.missions.reach('score', this.score);
            const level = Math.floor(this.distance / C.unitsPerPoint / C.biomeEvery);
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
            this.addCombo(1);
            this.bonus += C.coinPoints * this.times;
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
            if (p.kind === 'rocket') { this.launch(); return; }
            const shield = p.kind === 'shield';
            T.audio.power();
            if (shield) this.hasShield = true; else this.magnet = this.magnetFor;
            this.toast(shield ? 'SHIELD!' : 'COIN MAGNET!');
            this.effects.burst(24, p.x, 1.5, 0, [shield ? 0x35b8ff : 0xff3d55, 0xffffff], { power: 6, up: 7, size: 0.2, life: 0.7, drift: 0.2 });
        }

        // ------------------------------------------------------------ combo
        /** What points are multiplied by right now. */
        get times() { return Math.min(C.combo.max, 1 + Math.floor(this.combo / C.combo.every)); }

        /** Every coin and trick keeps the combo alive and builds it up. */
        addCombo(hits) {
            const before = this.times;
            this.combo += hits;
            this.comboTime = C.combo.time;
            if (this.times === before) return;
            this.missions.reach('combo', this.times);
            T.audio.combo(this.times);
            this.pulse('combo');
        }

        // ------------------------------------------------------------ rocket ride
        launch() {
            this.fly = this.flyFor;
            this.grounded = false;
            this.jumpWanted = 0;
            this.missions.add('rocket');
            T.audio.rocket();
            this.toast('HOLD TO FLY UP!');
            for (let x = 16; x < this.speed * this.fly - 4; x += 2.3) this.addCoin(x, 7.6 + 1.7 * Math.sin(x * 0.11));
        }

        /** Hold to climb, let go to sink. Nothing on the ground can reach. */
        steerRocket(dt) {
            const r = C.rocket;
            this.fly -= dt;
            this.vy = this.held.jump || this.y < r.low ? r.rise : -r.sink;
            this.y = Math.min(r.high, this.y + this.vy * dt);
            this.fireTimer -= dt;
            if (this.fireTimer <= 0) {
                this.fireTimer = 0.03;
                this.effects.burst(3, -1.1, this.y + 0.5, 0, [0xff4a1c, 0xffb31f, 0xfff3b0], { power: 1.5, up: -6, size: 0.34, life: 0.5, drift: 0.5, gravity: 0 });
            }
            if (this.fly > 0) return;
            this.fly = 0;
            this.vy = 0;
            this.safe = 1.6; // long enough to land and get ready
        }

        // ------------------------------------------------------------ boss
        bossArrives() {
            this.boss.begin();
            this.shake = 0.6;
            T.audio.boss();
            this.toast('BOSS FIGHT!');
        }

        throwFireball(x, from) {
            const ball = this.take('fireball');
            if (!ball) return;
            const level = Math.random() < 0.5 ? 'low' : 'mid'; // low: jump it. mid: duck
            Object.assign(ball, { x, from, level, base: C.heights[level], w: 0.8, h: 0.5 });
            this.obstacles.push(ball);
            T.audio.fireball();
        }

        hurtBoss(amount) {
            const b = this.boss;
            if (!b.hurt(amount, this.distance)) return;
            const points = C.boss.points * this.times;
            this.bonus += points;
            this.missions.add('boss');
            this.shake = 1;
            T.audio.win();
            T.audio.smash();
            this.toast(`BOSS BEATEN! +${points}`);
            this.effects.burst(70, b.x, b.y, 0, [0x7a35e8, 0xff7ad0, 0xffd23f, 0xffffff], { power: 14, up: 12, size: 0.5, life: 1.4, drift: 0.3 });
            for (const o of this.obstacles) o.gone = true; // its last fireballs fizzle out
            for (let i = 0; i < C.boss.coins; i++) this.addCoin(16 + i * 1.5, 1.1);
            this.nextObstacle = 60;
        }

        // ------------------------------------------------------------ MEGA REX
        roar() {
            if (this.state !== 'playing' || this.mega > 0 || this.charge < C.mega.coins) return;
            this.charge = 0;
            this.mega = this.megaFor;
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
            if (this.boss.fighting) this.hurtBoss(C.boss.fire * dt);
            this.fireTimer -= dt;
            if (this.fireTimer <= 0) {
                this.fireTimer = 0.03;
                const m = this.dino.jaw.getWorldPosition(this.mouth);
                this.effects.burst(4, m.x + 1.7, m.y, 0, [0xff1a00, 0xff4a00, 0xff8400, 0xffc400], { power: 2.4, up: -7, size: 0.5, life: 0.42, drift: 0, gravity: -6, push: this.boss.fighting ? 52 : 17 });
            }
            for (const o of this.obstacles) {
                if (o.gone || o.x > C.mega.reach || o.x < -2) continue;
                o.gone = true;
                this.addCombo(C.combo.smash);
                this.bonus += C.mega.points * this.times;
                this.missions.add('smash');
                this.shake = Math.max(this.shake, 0.35);
                T.audio.smash();
                this.pulse('score');
                this.effects.burst(26, o.x, o.base || 1, 0, [0x3fc46f, 0xff8a1f, 0xffd23f, 0x3a2a2a], { power: 9, up: 11, size: 0.32, life: 0.9, drift: 0.2 });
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
        }

        /** One second chance per run, paid with coins already in the bank. */
        playOn() {
            if (this.asking <= 0) return;
            this.usedAgain = true;
            this.asking = 0;
            this.wardrobe.earn(-C.again.cost);
            for (const o of this.obstacles) o.gone = true;
            this.nextObstacle = Math.max(this.nextObstacle, 45);
            this.y = this.vy = 0;
            this.grounded = true;
            this.safe = 2.5;
            this.shake = 0;
            this.letGo();
            this.setState('playing');
            T.audio.startMusic();
            T.audio.power();
            this.toast('GO!');
            this.confetti();
        }

        askToPlayOn() {
            this.asking = C.again.time;
            document.body.dataset.state = 'again';
        }

        /** The run is really over: save everything and show the results. */
        finish() {
            if (this.finishedAt !== null) return;
            this.finishedAt = this.deadFor;
            this.asking = 0;
            this.shown = true;
            this.record = this.score > this.best;
            if (this.record) { this.best = this.score; store.set('trexHighScore', String(this.best)); }
            const earned = this.earned = this.coinCount + this.missions.settle() + this.progress.addRun(this.score);
            this.wardrobe.earn(earned);
            store.set('trexRun', 'null'); // paid, so it must not be paid again
            document.body.classList.add('played');
            $('final').textContent = this.score;
            $('final-best').textContent = $('menu-best').textContent = this.best;
            $('final-coins').textContent = `+${earned}`;
            $('record').hidden = !this.record;
            document.body.dataset.state = 'card';
            if (this.record) this.confetti();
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
            if (this.state === 'counting') { this.countIn(dt); return; }
            let speed = RESTING.includes(this.state) ? 9 : this.speed, visual = dt;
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
                    if (!this.usedAgain && this.wardrobe.coins >= C.again.cost) this.askToPlayOn(); else this.finish();
                } else if (this.asking > 0) {
                    this.asking -= dt;
                    if (this.asking <= 0) this.finish();
                }
            }
            this.world.update(visual, speed);
            this.animate(visual, speed);
            const rush = this.placeCamera(dt);
            this.effects.update(visual, speed, this.state === 'playing' ? rush : 0);
            T.audio.update(this.boss.fighting ? T.biomes.length : this.world.index, rush);
            this.hud();
        }
    };

    try {
        T.game = new T.Game($('view'));
        // Runs after the first picture is drawn, so the menu never shows before it works
        requestAnimationFrame(() => { document.body.dataset.state = T.game.state; });
    } catch (error) {
        console.error(error);
        document.body.dataset.state = 'broken';
    }

    // Playing without internet. The Android app already carries every file, and a page opened from a folder cannot use it.
    if ('serviceWorker' in navigator && !window.AndroidApp && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(error => console.info('Offline play is off:', error.message));
})();
