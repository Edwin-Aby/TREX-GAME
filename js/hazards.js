'use strict';
// One special hazard per world, in the same order as TREX.biomes.
(() => {
    const T = TREX, { vox, solid } = T.models;
    const clamp01 = v => Math.max(0, Math.min(1, v));
    const FALL = 0.9, LAND = 1; // boulder: seconds in the air, seconds before it reaches the dino that it lands
    const ERUPT = 1.1; // lava: seconds before it reaches the dino that it bursts out
    const HOP = Math.PI / 16, HOP_HEIGHT = 3.6; // gumball

    /** A chunky ball around its own middle, so it can roll. spots: [colour, ...] stuck on the outside. */
    const ball = (r, main, dark, spots) => {
        const box = (x, y, z, c) => [0, -y * r, 0, x * 2 * r, y * 2 * r, z * 2 * r, c];
        return [
            box(0.96, 0.42, 0.42, main), box(0.42, 0.96, 0.42, main), box(0.42, 0.42, 0.96, main),
            box(0.72, 0.72, 0.36, dark), box(0.72, 0.36, 0.72, dark), box(0.36, 0.72, 0.72, dark), box(0.58, 0.58, 0.58, main),
            ...spots.map((c, i) => {
                const a = i * Math.PI / 2 + 0.7, size = r * 0.42;
                return [Math.cos(a) * r * 0.66, Math.sin(a) * r * 0.66 - size / 2, (i % 2 ? 1 : -1) * r * 0.4, size, size, size, c];
            })
        ];
    };
    const single = boxes => () => { const root = new THREE.Mesh(vox(boxes), solid); root.castShadow = true; return { root }; };
    /** Rolls towards the dino, turning as far as it travels. */
    const roll = r => o => { o.root.position.set(o.x, o.base + r, 0); o.root.rotation.z = -o.x / r; };

    const bee = (x, y, z) => [
        [x, y, z, 0.78, 0.5, 0.52, 0xffc21f], [x + 0.14, y - 0.01, z, 0.15, 0.52, 0.54, 0x3a2a2a], [x - 0.16, y - 0.01, z, 0.15, 0.52, 0.54, 0x3a2a2a],
        [x - 0.4, y + 0.16, z + 0.15, 0.06, 0.18, 0.12, 0x1b1b2a], [x - 0.4, y + 0.16, z - 0.15, 0.06, 0.18, 0.12, 0x1b1b2a], [x + 0.46, y + 0.14, z, 0.16, 0.1, 0.1, 0x3a2a2a],
        [x, y + 0.52, z + 0.3, 0.38, 0.08, 0.5, 0xffffff], [x, y + 0.52, z - 0.3, 0.38, 0.08, 0.5, 0xffffff]
    ];

    // w, h: size for crashes. rush: how much faster than the road it comes. levels: heights it can arrive at
    // (none or low: jump it, mid: duck, high: just keep running). move(o, game) runs with the rules, draw(o, t) with the picture.
    T.hazards = [
        { // Sunny Desert: rolls in with small hops, always on the ground when it arrives
            kind: 'tumbleweed', w: 1.2, h: 1.25, rush: 0.3,
            make: single(ball(0.65, 0xb9793a, 0x8a5526, [0xe0a860, 0x6e4220, 0xe0a860, 0x6e4220])),
            move(o) { o.base = 0.9 * Math.sin(o.x * 0.22) ** 2; },
            draw: roll(0.65)
        },
        { // Sunset Canyon: drops out of the sky well ahead, then lies in the way
            kind: 'boulder', w: 1.5, h: 1.5, rush: 0,
            make: single(ball(0.78, 0x7a5aa8, 0x5c3f8a, [0xb497dc, 0x432a6b, 0xb497dc, 0x432a6b])),
            move(o, game) {
                const air = o.done ? 0 : o.x / game.speed - LAND; // seconds until it lands
                o.base = air <= 0 ? 0 : 22 * (1 - clamp01(1 - air / FALL) ** 2);
                o.root.visible = air < FALL;
                if (o.done || air > 0) return;
                o.done = true;
                game.shake = Math.max(game.shake, 0.3);
                T.audio.thud();
                game.effects.burst(18, o.x, 0.2, 0, [game.world.now.path, 0xb497dc], { power: 6, up: 6, size: 0.3, life: 0.7 });
            },
            draw(o) { o.root.position.set(o.x, o.base + 0.78, 0); o.root.rotation.z = o.base * 0.3; }
        },
        { // Neon Night: a beam at head height
            kind: 'laser', w: 0.5, h: 0.5, rush: 0, levels: ['mid'],
            make() {
                const post = z => [[0, 0, z, 0.5, 0.3, 0.5, 0x2ff5ff], [0, 0.3, z, 0.26, 2.5, 0.26, 0x6a4fc4], [0, 1.85, z, 0.55, 0.75, 0.42, 0x2ff5ff]];
                const root = new THREE.Mesh(vox([...post(-2.1), ...post(2.1)]), solid), beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 3.9), new THREE.MeshBasicMaterial({ color: 0xff2f8f }));
                beam.position.y = 2.2;
                root.add(beam);
                root.castShadow = beam.castShadow = true;
                return { root, beam };
            },
            move() { /* stands still */ },
            draw(o, t) { o.root.position.set(o.x, 0, 0); o.beam.scale.x = o.beam.scale.y = 1 + Math.sin(t * 24) * 0.22; }
        },
        { // Blossom Valley: weaves up and down, then settles on a height in time to react
            kind: 'bees', w: 1.5, h: 0.5, rush: 0.15, levels: ['low', 'mid'],
            make: single([...bee(-0.42, -0.15, 0.1), ...bee(0.5, 0, -0.5), ...bee(0.45, -0.22, 0.75)]),
            move(o) { o.base = T.config.heights[o.level] + 0.6 * Math.sin(o.x * 0.35) * clamp01((o.x - 9) / 12); },
            draw(o, t) { o.root.position.set(o.x, o.base + Math.sin(t * 19) * 0.05, 0); o.root.rotation.x = Math.sin(t * 7) * 0.12; }
        },
        { // Aurora Snow: a big snowball, the fastest thing on the road
            kind: 'snowball', w: 1.5, h: 1.6, rush: 0.45,
            make: single(ball(0.82, 0xffffff, 0x9cc8f2, [0x4f9be0, 0xffffff, 0x4f9be0, 0xffffff])),
            move(o) { o.base = 0; },
            draw: roll(0.82)
        },
        { // Lava Land: a small vent that bursts open
            kind: 'lava', w: 0.9, h: 1.7, rush: 0,
            make() {
                const root = new THREE.Mesh(vox([[0, 0, 0, 1.7, 0.22, 1.7, 0x4a2433], [0, 0.22, 0, 1.2, 0.16, 1.2, 0x743646], [0, 0.38, 0, 0.8, 0.05, 0.8, 0xffc02e]]), solid);
                const plume = new THREE.Mesh(vox([[0, 0, 0, 0.72, 1, 0.72, 0xff5a1c], [0, 0, 0, 0.4, 1.15, 0.78, 0xffb31f], [0, 0, 0, 0.78, 0.8, 0.4, 0xffb31f], [0, 1, 0, 0.36, 0.3, 0.36, 0xfff0a0]]), solid);
                plume.position.y = 0.4;
                root.add(plume);
                root.castShadow = plume.castShadow = true;
                return { root, plume };
            },
            move(o, game) {
                if (o.done || o.x > game.speed * ERUPT) return;
                o.done = true;
                o.since = game.world.time;
                T.audio.erupt();
                game.effects.burst(20, o.x, 0.8, 0, [0xff4a1c, 0xffb31f, 0xfff0a0], { power: 3, up: 12, size: 0.28, life: 0.8 });
            },
            draw(o, t) {
                o.root.position.set(o.x, 0, 0);
                const grow = o.done ? clamp01((t - o.since) / 0.15) : 0;
                o.plume.visible = grow > 0;
                o.plume.scale.set(1, 0.01 + grow * (1.05 + Math.sin(t * 22) * 0.08), 1);
            }
        },
        { // Candy Sky: takes huge bounces. low: jump it. high: run underneath
            kind: 'gumball', w: 1.2, h: 1.3, rush: 0.15, levels: ['low', 'high'],
            make: single(ball(0.68, 0xff4fa0, 0xd42f83, [0xffffff, 0x35d0ff, 0xffffff, 0x35d0ff])),
            move(o) { o.base = HOP_HEIGHT * (o.level === 'low' ? Math.sin(o.x * HOP) : Math.cos(o.x * HOP)) ** 2; },
            draw: roll(0.68)
        }
    ];
})();
