'use strict';
// Dino colours, spikes and hats, plus the dress-up screen.
// To add one: copy a line, give it a new id, and pick colours. cost is in coins; leave it out for free.
(() => {
    const T = TREX, $ = id => document.getElementById(id);
    const RAINBOW = 0xff00ff; // this exact colour is swapped for a moving rainbow by the dino's material

    const bodies = [
        { id: 'lime', name: 'Lime', main: 0x74e03a, dark: 0x3fb62e, light: 0xb4f56b, belly: 0xfff0b8 },
        { id: 'ocean', name: 'Ocean', main: 0x2fa8ff, dark: 0x1a6fd6, light: 0x8fd8ff, belly: 0xe6f7ff },
        { id: 'bubblegum', name: 'Bubblegum', main: 0xff7ac2, dark: 0xe0489c, light: 0xffb8e0, belly: 0xfff0f8 },
        { id: 'lava', name: 'Lava', main: 0xff4a36, dark: 0xb81f2e, light: 0xff9a52, belly: 0xffd9a0 },
        { id: 'royal', name: 'Royal', main: 0x9a5cff, dark: 0x6a30d0, light: 0xc9a4ff, belly: 0xf0e4ff },
        { id: 'sunny', name: 'Sunny', main: 0xffcf2e, dark: 0xf09a12, light: 0xffec8a, belly: 0xfffbe0 },
        { id: 'mint', name: 'Mint', main: 0x38dcb8, dark: 0x18a08e, light: 0xa0f5de, belly: 0xf0fffa },
        { id: 'snow', name: 'Snow', main: 0xf4f7ff, dark: 0xb9c6e6, light: 0xffffff, belly: 0xffe3ee },
        { id: 'shadow', name: 'Shadow', main: 0x3a3a55, dark: 0x232338, light: 0x66668c, belly: 0x9a9ac4 },
        { id: 'rainbow', name: 'Rainbow', main: RAINBOW, dark: 0xb000b0, light: RAINBOW, belly: 0xffffff, cost: 150 }
    ];
    const spikes = [
        { id: 'orange', name: 'Orange', main: 0xff8a3d }, { id: 'red', name: 'Red', main: 0xff3350 }, { id: 'yellow', name: 'Yellow', main: 0xffd800 },
        { id: 'green', name: 'Green', main: 0x3ddc5a }, { id: 'cyan', name: 'Cyan', main: 0x24e4ff }, { id: 'blue', name: 'Blue', main: 0x3a62ff },
        { id: 'purple', name: 'Purple', main: 0xa03cff }, { id: 'pink', name: 'Pink', main: 0xff5fc0 }, { id: 'white', name: 'White', main: 0xffffff }, { id: 'black', name: 'Black', main: 0x26263a }
    ];

    // Boxes are [x, bottomY, z, width, height, depth, colour], measured from the dino's neck
    const GOLD = 0xffc928, INK = 0x1b1b2f, both = f => [1, -1].flatMap(f);
    const hats = [
        { id: 'none', name: 'No hat', boxes: [] },
        { id: 'cap', name: 'Cap', cost: 20, boxes: [[0.05, 0.6, 0, 0.8, 0.22, 0.8, 0xff3d4f], [0.05, 0.82, 0, 0.58, 0.12, 0.58, 0xff3d4f], [0.62, 0.6, 0, 0.5, 0.07, 0.7, 0xc81e3a], [0.05, 0.94, 0, 0.14, 0.07, 0.14, 0xffffff], [0.46, 0.65, 0, 0.03, 0.14, 0.28, 0xffffff]] },
        { id: 'shades', name: 'Shades', cost: 40, boxes: [...both(s => [[0.24, 0.24, s * 0.43, 0.42, 0.27, 0.08, INK], [0.14, 0.4, s * 0.475, 0.12, 0.05, 0.02, 0x7fe7ff], [-0.12, 0.42, s * 0.4, 0.4, 0.07, 0.06, INK]]), [0.47, 0.4, 0, 0.06, 0.1, 0.92, INK]] },
        { id: 'party', name: 'Party hat', cost: 60, boxes: [[0.05, 0.62, 0, 0.6, 0.2, 0.6, 0xff4fa0], [0.05, 0.82, 0, 0.46, 0.2, 0.46, 0xffd23f], [0.05, 1.02, 0, 0.32, 0.2, 0.32, 0x35c8ff], [0.05, 1.22, 0, 0.18, 0.18, 0.18, 0xff4fa0], [0.05, 1.38, 0, 0.24, 0.2, 0.24, 0xffffff]] },
        { id: 'phones', name: 'Headphones', cost: 80, boxes: [[0, 0.64, 0, 0.18, 0.12, 0.92, 0x5b2bd8], ...both(s => [[0, 0.3, s * 0.46, 0.16, 0.42, 0.1, 0x5b2bd8], [0, 0.1, s * 0.46, 0.36, 0.38, 0.16, 0xff4fa0], [0, 0.19, s * 0.55, 0.2, 0.2, 0.05, 0xffffff]])] },
        { id: 'crown', name: 'Crown', cost: 120, boxes: [[0.05, 0.62, 0, 0.72, 0.2, 0.72, GOLD], ...both(s => [[0.33, 0.82, s * 0.28, 0.16, 0.24, 0.16, GOLD], [-0.23, 0.82, s * 0.28, 0.16, 0.24, 0.16, GOLD], [0.05, 0.82, s * 0.28, 0.16, 0.16, 0.16, GOLD], [0.05, 0.67, s * 0.37, 0.14, 0.11, 0.03, 0xff3350]]), [0.42, 0.67, 0, 0.03, 0.11, 0.14, 0x2fc4ff], [0.33, 0.82, 0, 0.16, 0.32, 0.16, GOLD]] },
        { id: 'wizard', name: 'Wizard hat', cost: 160, boxes: [[0.03, 0.6, 0, 1.15, 0.08, 1.15, 0x4a2bc2], [0.03, 0.68, 0, 0.7, 0.14, 0.7, GOLD], [0.02, 0.82, 0, 0.62, 0.26, 0.62, 0x5f3be0], [-0.05, 1.08, 0, 0.46, 0.26, 0.46, 0x5f3be0], [-0.15, 1.34, 0, 0.3, 0.24, 0.3, 0x7a56ff], [-0.28, 1.56, 0, 0.18, 0.18, 0.18, 0x7a56ff], ...both(s => [[0.1, 0.92, s * 0.32, 0.13, 0.13, 0.03, 0xffe678]])] },
        { id: 'halo', name: 'Halo', cost: 200, boxes: [...both(s => [[0.02, 0.98, s * 0.34, 0.6, 0.1, 0.12, 0xfff0a0], [0.02 + s * 0.34, 0.98, 0, 0.12, 0.1, 0.6, 0xfff0a0]])] }
    ];

    T.outfits = { bodies, spikes, hats };
    const find = (list, id) => list.find(o => o.id === id) || list[0];
    const css = hex => '#' + hex.toString(16).padStart(6, '0');

    /** Small side-on picture of a hat, drawn from the same boxes as the 3D one. */
    function drawHat(canvas, boxes) {
        const c = canvas.getContext('2d');
        canvas.width = canvas.height = 96;
        if (!boxes.length) {
            c.strokeStyle = '#ffffffaa'; c.lineWidth = 8; c.lineCap = 'round';
            c.beginPath(); c.arc(48, 48, 26, 0, 7); c.moveTo(30, 66); c.lineTo(66, 30); c.stroke();
            return;
        }
        const x0 = Math.min(...boxes.map(b => b[0] - b[3] / 2)), x1 = Math.max(...boxes.map(b => b[0] + b[3] / 2));
        const y0 = Math.min(...boxes.map(b => b[1])), y1 = Math.max(...boxes.map(b => b[1] + b[4]));
        const k = 76 / Math.max(x1 - x0, y1 - y0, 0.9), ox = 48 - (x0 + x1) / 2 * k, oy = 48 + (y0 + y1) / 2 * k;
        for (const [x, y, , w, h, , hex] of [...boxes].sort((a, b) => (a[2] + a[5] / 2) - (b[2] + b[5] / 2))) {
            c.fillStyle = css(hex);
            c.fillRect(ox + (x - w / 2) * k, oy - (y + h) * k, w * k, h * k);
        }
    }

    T.Wardrobe = class {
        /** show(outfit) puts an outfit on the dino; store saves things between visits. */
        constructor(store, show) {
            this.store = store;
            this.show = show;
            this.coins = Math.max(0, parseInt(store.get('trexCoins', '0'), 10) || 0);
            this.owned = this.read('trexOwned', []);
            if (!Array.isArray(this.owned)) this.owned = [];
            this.worn = { body: 'lime', spikes: 'orange', hat: 'none', ...this.read('trexOutfit', {}) };
            this.trying = { ...this.worn };
            this.tab = 'body';
            this.lists = { body: bodies, spikes, hat: hats };
            document.querySelectorAll('#tabs button').forEach(b => b.addEventListener('click', () => { this.tab = b.dataset.tab; this.trying = { ...this.worn }; this.refresh(true); }));
            $('buy').addEventListener('click', () => this.buy());
            this.refresh(true);
        }

        read(key, fallback) { try { return JSON.parse(this.store.get(key, 'null')) ?? fallback; } catch { return fallback; } }
        isOwned(kind, item) { return !item.cost || this.owned.includes(`${kind}:${item.id}`); }
        resolve(o) { return { body: find(bodies, o.body), spikes: find(spikes, o.spikes), hat: find(hats, o.hat) }; }
        get outfit() { return this.resolve(this.trying); }

        earn(count) {
            this.coins += count;
            this.store.set('trexCoins', String(this.coins));
            this.refresh();
        }

        pick(item) {
            this.trying = { ...this.worn, [this.tab]: item.id };
            if (this.isOwned(this.tab, item)) this.wear();
            this.refresh(true);
        }

        wear() {
            this.worn = { ...this.trying };
            this.store.set('trexOutfit', JSON.stringify(this.worn));
        }

        buy() {
            const item = find(this.lists[this.tab], this.trying[this.tab]);
            if (this.isOwned(this.tab, item) || this.coins < item.cost) return;
            this.owned = [...this.owned, `${this.tab}:${item.id}`];
            this.store.set('trexOwned', JSON.stringify(this.owned));
            this.wear();
            this.earn(-item.cost);
            this.onBuy?.();
        }

        /** Leaving takes off anything that was only being tried on. */
        close() { this.trying = { ...this.worn }; this.refresh(true); }

        refresh(redress) {
            document.querySelectorAll('.bank').forEach(el => { el.textContent = this.coins; });
            document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === this.tab)));
            const grid = $('choices'), item = find(this.lists[this.tab], this.trying[this.tab]);
            grid.replaceChildren(...this.lists[this.tab].map(o => {
                const b = document.createElement('button'), owned = this.isOwned(this.tab, o);
                b.type = 'button';
                b.className = 'choice';
                b.setAttribute('aria-pressed', String(o === item));
                b.setAttribute('aria-label', owned ? o.name : `${o.name}, costs ${o.cost} coins`);
                if (this.tab === 'hat') { const c = document.createElement('canvas'); drawHat(c, o.boxes); b.append(c); }
                else b.style.background = o.main === RAINBOW ? 'linear-gradient(120deg,#ff4f6d,#ffd23f,#4fd66b,#2fc4ff,#9a6bff)' : css(o.main);
                if (!owned) { const tag = document.createElement('span'); tag.className = 'price'; tag.textContent = o.cost; b.append(tag); }
                b.addEventListener('click', () => this.pick(o));
                return b;
            }));
            const locked = !this.isOwned(this.tab, item), short = locked ? item.cost - this.coins : 0;
            $('choice-name').textContent = item.name;
            $('buy').hidden = !locked;
            $('buy').disabled = short > 0;
            $('buy').textContent = short > 0 ? `${short} more coins` : `Unlock for ${item.cost}`;
            if (redress) this.show(this.outfit);
        }
    };
})();
