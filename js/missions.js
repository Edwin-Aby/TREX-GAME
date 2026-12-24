'use strict';
// Three goals at a time. Finish one for coins, and the next run brings a new one.
(() => {
    // text, goal and reward (coins). kind matches the calls in game.js. After the last one the list starts again.
    const LIST = [
        { kind: 'coins', goal: 25, reward: 10, text: 'Collect 25 coins' },
        { kind: 'jumps', goal: 20, reward: 10, text: 'Jump 20 times' },
        { kind: 'score', goal: 200, reward: 15, text: 'Score 200 in one run' },
        { kind: 'ducks', goal: 5, reward: 15, text: 'Duck under 5 flyers' },
        { kind: 'mega', goal: 1, reward: 20, text: 'Become MEGA REX' },
        { kind: 'close', goal: 5, reward: 15, text: 'Get 5 close calls' },
        { kind: 'world', goal: 3, reward: 25, text: 'Reach Neon Night' },
        { kind: 'smash', goal: 15, reward: 20, text: 'Smash 15 things' },
        { kind: 'coins', goal: 80, reward: 25, text: 'Collect 80 coins' },
        { kind: 'score', goal: 600, reward: 30, text: 'Score 600 in one run' },
        { kind: 'close', goal: 15, reward: 30, text: 'Get 15 close calls' },
        { kind: 'mega', goal: 4, reward: 35, text: 'Become MEGA REX 4 times' },
        { kind: 'world', goal: 5, reward: 40, text: 'Reach Aurora Snow' },
        { kind: 'ducks', goal: 20, reward: 30, text: 'Duck under 20 flyers' },
        { kind: 'jumps', goal: 150, reward: 30, text: 'Jump 150 times' },
        { kind: 'score', goal: 1200, reward: 60, text: 'Score 1200 in one run' },
        { kind: 'smash', goal: 60, reward: 50, text: 'Smash 60 things' },
        { kind: 'coins', goal: 250, reward: 60, text: 'Collect 250 coins' },
        { kind: 'boss', goal: 1, reward: 50, text: 'Beat the boss' },
        { kind: 'rocket', goal: 3, reward: 30, text: 'Ride 3 rockets' },
        { kind: 'combo', goal: 5, reward: 40, text: 'Reach a x5 combo' },
        { kind: 'boss', goal: 5, reward: 100, text: 'Beat 5 bosses' }
    ];
    const SLOTS = 3, whole = n => Number.isInteger(n) && n >= 0;

    TREX.Missions = class {
        /** onDone(mission) runs the moment a goal is reached. Coins are paid when the run ends. */
        constructor(store, onDone) {
            this.store = store;
            this.onDone = onDone;
            this.owed = 0;
            let saved = null;
            try { saved = JSON.parse(store.get('trexMissions', 'null')); } catch { /* damaged save: start fresh */ }
            const good = saved && whole(saved.next) && Array.isArray(saved.slots) && saved.slots.length === SLOTS && saved.slots.every(s => s && whole(s.id) && whole(s.have));
            this.next = good ? saved.next : SLOTS;
            this.slots = good ? saved.slots.map(({ id, have }) => ({ id, have })) : Array.from({ length: SLOTS }, (_, id) => ({ id, have: 0 }));
            this.renew();
        }

        mission(slot) { return LIST[slot.id % LIST.length]; }
        isDone(slot) { return slot.have >= this.mission(slot).goal; }

        /** Swap finished missions for new ones. */
        renew() {
            this.slots = this.slots.map(s => this.isDone(s) ? { id: this.next++, have: 0 } : s);
            this.show();
        }

        add(kind, count = 1) { this.progress(kind, have => have + count); }
        reach(kind, value) { this.progress(kind, have => Math.max(have, value)); }

        progress(kind, change) {
            for (const slot of this.slots) {
                const m = this.mission(slot);
                if (m.kind !== kind || this.isDone(slot)) continue;
                slot.have = Math.min(m.goal, change(slot.have));
                if (this.isDone(slot)) { this.owed += m.reward; this.onDone(m); }
            }
        }

        save() { this.store.set('trexMissions', JSON.stringify({ next: this.next, slots: this.slots })); }

        /** End of a run: save, and return the coins earned. */
        settle() {
            const coins = this.owed;
            this.owed = 0;
            this.save();
            this.show();
            return coins;
        }

        show() {
            document.querySelectorAll('.missions').forEach(list => list.replaceChildren(...this.slots.map(slot => {
                const m = this.mission(slot), li = document.createElement('li'), done = this.isDone(slot);
                const add = (tag, name, text) => { const el = document.createElement(tag); el.className = name; el.textContent = text; li.append(el); return el; };
                li.classList.toggle('done', done);
                add('span', 'goal', m.text);
                add('span', 'count', done ? 'DONE' : `${slot.have}/${m.goal}`);
                add('span', 'pay', `+${m.reward}`);
                add('i', 'bar', '').style.transform = `scaleX(${slot.have / m.goal})`;
                return li;
            })));
        }
    };
})();
