'use strict';
// Every number worth tweaking lives here. Units: 1 = roughly half a dino, time in seconds.
window.TREX = {};

TREX.config = {
    jump: { velocity: 20, gravity: 55.5, releaseVelocity: 13, minHold: 0.08, fastFall: 2.6, buffer: 0.13, coyote: 0.07 },
    speed: { start: 14, extra: 20, ramp: 2600 }, // start -> start + extra, levelling off with distance
    gap: { min: [1.35, 1.0], random: [1.0, 0.7] }, // seconds between obstacles [easy, hard]
    firstObstacle: 34,
    spawnAhead: 115,
    unitsPerPoint: 3,
    coinPoints: 5,
    biomeEvery: 200, // points
    powerEvery: [650, 1000], // distance
    magnetTime: 9,
    closeCall: { gap: 0.35, points: 10 }, // clear something by less than this for a bonus
    mega: { coins: 20, time: 6, reach: 7, points: 10, scale: 1.2 }, // coins to charge ROAR, seconds it lasts, fire range, points per smash, extra size
    curve: 0.0026 // how strongly the world bends away
};

// sky: top/horizon, ground + path, hills, tufts, cactus tint, light, and what falls through the air
TREX.biomes = [
    { name: 'SUNNY DESERT', feature: 'saguaro', weather: 'dust', night: 0, aurora: 0, grid: 0,
      top: 0x2f9bff, horizon: 0xffe2b0, sun: 0xfff3c4, sunDir: [0.55, 0.42, -0.72], light: 0xfff0d0, lightPower: 2.9, ambient: 0xbfe0ff, soil: 0xd98b4a, ambientPower: 1.7,
      ground: 0xf2b45f, path: 0xffd58a, edge: 0xff7a45, hill: 0xe8703f, tuft: 0x7cc242, cactus: 0xffffff, cloud: 0xffffff, air: 0xffe9bd },
    { name: 'SUNSET CANYON', feature: 'spire', weather: 'embers', night: 0.15, aurora: 0, grid: 0,
      top: 0x5a2a9c, horizon: 0xff8f5c, sun: 0xffe07a, sunDir: [0.75, 0.13, -0.65], light: 0xffb27a, lightPower: 2.9, ambient: 0xd79bff, soil: 0xa84a5a, ambientPower: 1.6,
      ground: 0xd96a48, path: 0xffa066, edge: 0xffe066, hill: 0xa8327a, tuft: 0xffb13d, cactus: 0xfff0c0, cloud: 0xffb3a0, air: 0xffc04d },
    { name: 'NEON NIGHT', feature: 'crystal', weather: 'fireflies', night: 1, aurora: 0.25, grid: 1,
      top: 0x0a0730, horizon: 0x5b2bb8, sun: 0xff5fc8, sunDir: [0.72, 0.2, -0.66], light: 0xb9a4ff, lightPower: 2.3, ambient: 0x6f7bff, soil: 0x3a1a6e, ambientPower: 2.1,
      ground: 0x2a1a66, path: 0x44309c, edge: 0x2ff5ff, hill: 0x3b1f8f, tuft: 0x2ff5c8, cactus: 0xa8ffe8, cloud: 0x6a4fc4, air: 0x9dff6a },
    { name: 'BLOSSOM VALLEY', feature: 'blossom', weather: 'petals', night: 0, aurora: 0, grid: 0,
      top: 0x5cc8ff, horizon: 0xffd9ec, sun: 0xffffff, sunDir: [0.5, 0.45, -0.74], light: 0xfff4ee, lightPower: 2.8, ambient: 0xffd6f0, soil: 0x7fbf6a, ambientPower: 1.7,
      ground: 0x86d46b, path: 0xffe3b8, edge: 0xff6fae, hill: 0x5fb98a, tuft: 0xff7fb8, cactus: 0xffffff, cloud: 0xfff2fa, air: 0xff9ccc },
    { name: 'AURORA SNOW', feature: 'pine', weather: 'snow', night: 0.6, aurora: 1, grid: 0,
      top: 0x0b1f52, horizon: 0x5fa8cf, sun: 0xeafcff, sunDir: [0.6, 0.35, -0.72], light: 0xdff4ff, lightPower: 2.3, ambient: 0x9cc9ff, soil: 0x7aa5d8, ambientPower: 1.9,
      ground: 0xdff1ff, path: 0xa9d8f5, edge: 0x3f8cff, hill: 0x7fb0e0, tuft: 0x6fd0e0, cactus: 0xd8f5ff, cloud: 0xd8ecff, air: 0xffffff }
];
