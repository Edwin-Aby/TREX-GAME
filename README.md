# T-Rex Runner — Enhanced Edition

An advanced, feature-rich clone of Chrome's famous offline dinosaur game, built with **p5.js** and **p5.play**. Playable offline, fully responsive, and packed with modern features.

![Game Screenshot](screenshot.png)

## 🎮 Features

### Core Gameplay
- **Smooth T-Rex Animation** — Running, ducking, and collision states
- **Procedural Obstacles** — 6 unique obstacle types (cacti, birds, pterodactyls) with weighted spawning
- **Physics-Based Jumping** — Gravity, variable jump height, and realistic landing
- **Ducking Mechanic** — Hold ↓ or S to duck under flying obstacles
- **Progressive Difficulty** — 7 difficulty tiers that increase speed and spawn rate based on score

### Visual Polish
- **Day/Night Cycle** — Smooth 30-second transitions with interpolated colors
- **Parallax Clouds** — Multi-layer clouds moving at different speeds
- **Particle Effects** — Dust clouds on jump, landing, and ducking
- **Ground Texture Scrolling** — Seamless looping ground
- **Responsive Canvas** — Adapts to any screen size (mobile to desktop)
- **High Contrast & Reduced Motion** — Accessibility support

### Audio
- **Web Audio API Sounds** — Zero external dependencies
- Jump, land, point milestone, game over, and UI click sounds
- Auto-initializes on first user interaction

### Data Persistence
- **High Score** — Saved to localStorage
- **Statistics Tracking** — Games played, total jumps, total ducks, max score, total distance
- **Survives browser restarts**

### Controls
| Action | Keyboard | Touch |
|--------|----------|-------|
| Jump | Space / ↑ / W | Tap upper screen |
| Duck | ↓ / S (hold) | Tap lower screen |
| Pause | P / Esc | Pause button |
| Restart | Space / Enter | Tap restart button |
| Toggle Hitboxes | H | — |

### Developer Features
- **Hitbox Debugging** — Press `H` to visualize collision boxes
- **Clean Code Architecture** — Modular, well-commented, ES6+
- **No Build Step** — Runs directly in browser

## 🚀 Quick Start

### Option 1: Direct Open
```bash
# Simply open index.html in any modern browser
# No server required for basic functionality
```

### Option 2: Local Server (Recommended)
```bash
# Using Python
python -m http.server 8000

# Using Node.js
npx serve .

# Using PHP
php -S localhost:8000
```
Then open `http://localhost:8000`

### Option 3: Deploy Anywhere
Works on GitHub Pages, Netlify, Vercel, or any static hosting.

## 📁 Project Structure

```
trexgame/
├── index.html          # Main HTML entry point
├── sketch.js           # Complete game logic (single file)
├── style.css           # Responsive styling
├── p5.js               # p5.js core library
├── p5.play.js          # p5.play sprite library
├── p5.dom.min.js       # p5.js DOM addon
├── p5.sound.min.js     # p5.js sound addon
├── *.png               # Game sprites (15 assets)
└── README.md           # This file
```

## 🎨 Customization

### Modify Difficulty Tiers
Edit `CONFIG.SPEED_TIERS` in `sketch.js`:
```javascript
SPEED_TIERS: [
    { score: 0, speed: 6, spawnRate: 1500, name: 'Easy' },
    { score: 100, speed: 8, spawnRate: 1300, name: 'Normal' },
    // ... add more tiers
]
```

### Adjust Physics
```javascript
GRAVITY: 0.6,           // Fall acceleration
JUMP_FORCE: -14.5,      // Initial jump velocity
MAX_FALL_SPEED: 16,     // Terminal velocity
```

### Change Day/Night Cycle
```javascript
DAY_DURATION: 30000,    // Cycle length (ms)
TRANSITION_DURATION: 3000, // Transition smoothness
```

### Color Themes
Modify `COLORS_DAY` and `COLORS_NIGHT` in CONFIG for custom themes.

## 🌐 Browser Support

| Browser | Version | Support |
|---------|---------|---------|
| Chrome | 60+ | ✅ Full |
| Firefox | 55+ | ✅ Full |
| Safari | 11+ | ✅ Full |
| Edge | 79+ | ✅ Full |
| Mobile Safari | 11+ | ✅ Full |
| Chrome Android | 60+ | ✅ Full |

Requires: `AudioContext`, `localStorage`, `requestAnimationFrame`

## 📱 Mobile Optimizations

- Touch-friendly controls (tap zones for jump/duck)
- Responsive canvas scales to viewport
- Prevents pull-to-refresh and overscroll
- No hover-only interactions
- Optimized particle count for performance

## ♿ Accessibility

- Semantic HTML structure
- Focus indicators on interactive elements
- `prefers-reduced-motion` support
- `prefers-contrast` support
- ARIA labels on buttons
- Keyboard-navigable menus
- Color-blind friendly palette

## 🔧 Technical Details

### Libraries Used
- **p5.js 1.9+** — Creative coding framework
- **p5.play 3.0+** — Sprite and collision system
- **p5.dom** — DOM integration
- **p5.sound** — Audio (unused, we use native Web Audio API)

### Architecture
- Single-file game logic (`sketch.js` ~500 lines)
- State machine: MENU → PLAYING → PAUSED / GAME_OVER
- Entity-component pattern via p5.play sprites
- Particle system with object pooling
- Time-based scoring (not frame-dependent)
- Responsive coordinate system

### Performance
- 60 FPS target
- Object pooling for particles
- Sprite lifetime management
- Off-screen culling
- ~2KB gzipped (excluding libraries)

## 📊 Game Statistics

Track your progress:
- **High Score** — Best single run
- **Games Played** — Total sessions
- **Total Jumps** — Lifetime jumps
- **Total Ducks** — Lifetime ducks
- **Max Score** — Highest achieved
- **Total Distance** — Cumulative score

All stored locally in your browser.

## 🎯 Difficulty Tiers

| Tier | Score | Speed | Spawn Rate | Name |
|------|-------|-------|------------|------|
| 1 | 0 | 6.0 | 1500ms | Easy |
| 2 | 100 | 8.0 | 1300ms | Normal |
| 3 | 300 | 10.0 | 1100ms | Fast |
| 4 | 600 | 12.0 | 950ms | Faster |
| 5 | 1000 | 14.0 | 850ms | Hard |
| 6 | 1500 | 16.0 | 750ms | Expert |
| 7 | 2500 | 18.0 | 650ms | Insane |

## 🐛 Known Issues / Limitations

- p5.play collision uses AABB — rotated sprites not perfectly accurate
- AudioContext requires user gesture to start (browser policy)
- Very high scores (>10,000) may experience minor floating-point drift
- Touch events on iOS Safari may have 300ms delay without `touch-action: none`

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly on mobile and desktop
5. Submit a pull request

## 📄 License

MIT License — Free for personal and commercial use.

## 🙏 Credits

- **Original Concept** — Chrome Offline Dino Game (Google)
- **p5.js** — Processing Foundation
- **p5.play** — Paolo Pedercini / Molleindustria
- **Sprite Assets** — Adapted from various open sources
- **Enhanced Edition** — Edwin Aby

---

**Enjoy the run!** 🦕💨

*Press H during gameplay to see collision hitboxes.*