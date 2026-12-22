# T-Rex Runner

A colourful 3D take on Chrome's offline dinosaur game. It runs in any modern browser, on phones and computers, with no install and no internet needed once downloaded.

**Play it:** https://edwin-aby.github.io/TREX-GAME/

## What's in it

- Real 3D graphics with live shadows on a curved world, all built from coloured cubes in code
- Five worlds that blend into each other every 200 points: Sunny Desert, Sunset Canyon, Neon Night, Blossom Valley, Aurora Snow
- An animated dino that runs, ducks, blinks, wags its tail and squashes when it lands
- Cacti, rocks and flying pterosaurs: jump the low ones, duck under the middle ones, ignore the high ones
- MEGA REX: 20 coins charge the ROAR button. Press it to turn giant, breathe fire and smash everything for 6 seconds
- Missions: three goals at a time that pay coins, with a new one each time you finish one
- Close calls: clear something by a hair for 10 bonus points
- Installs like an app on phones, full screen, and works with no internet after the first visit
- A dress-up screen: 10 body colours, 10 spike colours and 7 hats. Coins you collect unlock the special ones
- Coins (5 points each), a shield that survives one crash, and a coin magnet
- Music and sound effects made live by the browser, and a saved best score
- Automatic quality: slower devices get a lower resolution, then simpler shadows

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Jump (hold for higher) | Space, Up or W | Tap |
| Duck, or drop faster in the air | Down or S | Hold DUCK, or swipe down and hold |
| Roar, when charged | R | ROAR button |
| Pause | P or Esc | Pause button |
| Sound | M | Speaker button |

The DUCK button can sit on the left or the right: pause the game to swap it.

## Run it on your computer

Double-click `index.html`. There is no build step.

**Publishing a change:** raise every `?v=` number in `index.html` first. Phones keep old files for a while, and a new number makes them fetch the new ones.

## Files

| File | Job |
|---|---|
| `js/config.js` | Speeds, jump, spacing and world colours. Start here to change the game |
| `js/models.js` | The dino, flyers, cacti, scenery and 3D title, built from boxes |
| `js/world.js` | Sky, light, ground, scenery, weather and blending between worlds |
| `js/dino.js` | The dino's animation |
| `js/outfits.js` | Dino colours, hats, prices and the dress-up screen |
| `js/missions.js` | The list of goals and their rewards |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home screen app and offline play |
| `js/effects.js` | Dust, sparkles, confetti and speed lines |
| `js/audio.js` | Music and sound effects |
| `js/game.js` | Rules, input, camera and main loop |
| `vendor/` | Three.js and the font, stored here so nothing loads from other sites |
| `classic/` | The earlier 2D version, still playable at `classic/index.html` |

## Two ideas worth knowing

- **Same speed on every screen.** The game moves by elapsed time, not by frame, and splits each frame into small equal steps. A 30 fps phone and a 120 fps monitor play the same game.
- **Few draw calls.** Hundreds of cubes, trees and particles are drawn as "instances": one shape sent once, with a list of positions. That keeps it smooth on phones.

## Credits

- Original idea: Chrome's offline Dino game (Google)
- [Three.js](https://threejs.org), MIT licence
- [Lilita One](https://fonts.google.com/specimen/Lilita+One) font, SIL Open Font License
- Game: Edwin Aby
