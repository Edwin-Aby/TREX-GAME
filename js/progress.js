'use strict';
// What carries on between runs: player level, the daily gift and the power upgrades.
(() => {
    const T = TREX, C = T.config, $ = id => document.getElementById(id);
    const whole = n => Number.isInteger(n) && n >= 0;
    const xpFor = level => 150 + 100 * (level - 1); // points needed to finish this level
    const levelPay = level => 10 + 5 * Math.min(level, 10); // coins for reaching this level
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

    T.Progress = class {
        /** wardrobe holds the coins. onCheer(text) celebrates a gift or an upgrade. */
        constructor(store, wardrobe, onCheer) {
            this.store = store;
            this.wardrobe = wardrobe;
            this.onCheer = onCheer;
            this.xp = Math.max(0, parseInt(store.get('trexXp', '0'), 10) || 0);
            const gift = wardrobe.read('trexGift', {}), powers = wardrobe.read('trexPowers', {});
            this.gift = { day: String(gift.day ?? ''), count: whole(gift.count) ? gift.count : 0 };
            this.levels = Object.fromEntries(C.powers.map(p => [p.id, whole(powers[p.id]) ? Math.min(powers[p.id], C.powerCosts.length) : 0]));
            $('gift').addEventListener('click', () => this.openGift());
            this.show();
        }

        /** Level, points into it and points it needs, worked out from the total. */
        get rank() {
            let level = 1, have = this.xp;
            while (have >= xpFor(level)) have -= xpFor(level++);
            return { level, have, need: xpFor(level) };
        }

        /** End of a run: the score counts as experience. Returns the coins earned by levelling up. */
        addRun(score) {
            const before = this.rank.level;
            this.xp += score;
            this.store.set('trexXp', String(this.xp));
            const { level } = this.rank;
            let coins = 0;
            for (let l = before + 1; l <= level; l++) coins += levelPay(l);
            this.showRank();
            $('level-up').hidden = level === before;
            $('level-up').textContent = `LEVEL UP! +${coins}`;
            return coins;
        }

        /** Current strength of a power, e.g. how many seconds MEGA REX lasts. */
        value(id) {
            const p = C.powers.find(power => power.id === id);
            return p.base + p.step * this.levels[id];
        }

        upgrade(id) {
            const cost = C.powerCosts[this.levels[id]];
            if (cost === undefined || this.wardrobe.coins < cost) return;
            this.levels = { ...this.levels, [id]: this.levels[id] + 1 };
            this.store.set('trexPowers', JSON.stringify(this.levels));
            this.wardrobe.earn(-cost);
            this.show();
            this.onCheer('UPGRADED!');
        }

        /** One gift a day. It grows with every visit, and missing a day never resets it. */
        openGift() {
            if (this.gift.day === today()) return;
            const coins = C.gifts[this.gift.count % C.gifts.length];
            this.gift = { day: today(), count: this.gift.count + 1 };
            this.store.set('trexGift', JSON.stringify(this.gift));
            this.wardrobe.earn(coins);
            this.show();
            this.onCheer(`+${coins} COINS!`);
        }

        showRank() {
            const { level, have, need } = this.rank;
            document.querySelectorAll('.level').forEach(el => { el.textContent = level; });
            $('xp').style.transform = `scaleX(${have / need})`;
        }

        show() {
            this.showRank();
            $('gift').hidden = this.gift.day === today();
            $('power-list').replaceChildren(...C.powers.map(p => {
                const li = document.createElement('li'), level = this.levels[p.id], cost = C.powerCosts[level];
                const add = (tag, name, text, parent = li) => { const el = document.createElement(tag); el.className = name; el.textContent = text; parent.append(el); return el; };
                const words = add('div', 'words', '');
                add('strong', '', p.name, words);
                add('span', '', p.text, words);
                const pips = add('span', 'pips', '', words);
                C.powerCosts.forEach((_, i) => add('i', i < level ? 'on' : '', '', pips));
                const buy = add('button', 'small', cost === undefined ? 'MAX' : cost);
                buy.type = 'button';
                buy.disabled = cost === undefined || this.wardrobe.coins < cost;
                buy.setAttribute('aria-label', cost === undefined ? `${p.name}: fully upgraded` : `Upgrade ${p.name} for ${cost} coins`);
                buy.addEventListener('click', () => this.upgrade(p.id));
                return li;
            }));
        }
    };
})();
