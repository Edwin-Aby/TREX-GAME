# T-Rex Runner

A colourful 3D take on Chrome's offline dinosaur game. Play it in any modern browser, or install the Android app. No ads, no purchases, no tracking.

- **Play in the browser:** https://edwin-aby.github.io/TREX-GAME/
- **Android app (APK):** https://github.com/Edwin-Aby/TREX-GAME/releases/latest

## Install the Android app

1. On your phone, open the APK link above and download the `.apk` file.
2. Open the file. Android asks once if your browser may install apps: allow it, then tap **Install**.
3. Android may warn that it doesn't know the developer. That is normal for an app that isn't from the Play Store.

It needs Android 8 or newer. The whole game is inside, it never uses the internet, and its only permission is vibration. The app and the browser version keep separate scores and coins.

## What's in it

- Real 3D graphics with live shadows on a curved world, all built from coloured cubes in code
- Seven worlds that blend into each other: Sunny Desert, Sunset Canyon, Neon Night, Blossom Valley, Aurora Snow, Lava Land, Candy Sky
- An animated dino that runs, ducks, blinks, wags its tail and squashes when it lands
- Cacti, rocks and flying pterosaurs: jump the low ones, duck under the middle ones, ignore the high ones
- MEGA REX: 20 coins charge the ROAR button. Press it to turn giant, breathe fire and smash everything for 6 seconds
- Combos: coins, close calls and smashes build a multiplier for your points
- A boss: a giant pterosaur that throws fireballs. Dodge them until it tires, or roar at it
- Rocket rides through trails of coins
- Second chance: spend 30 coins to carry on once per run
- Levels, a daily gift, and power upgrades. Everything is bought with coins from the game
- Missions: three goals at a time that pay coins, with a new one each time you finish one
- Close calls: clear something by a hair for 10 bonus points
- Installs like an app on phones, full screen, and works with no internet after the first visit
- A dress-up screen: 10 body colours, 10 spike colours and 7 hats. Coins you collect unlock the special ones
- A shield that survives one crash, and a coin magnet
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

## Build the Android app

Needs JDK 17 and the Android SDK. In `android/`, raise `versionCode` in `app/build.gradle.kts`, then run `./gradlew assembleRelease`. The build copies the game files in by itself, and the APK lands in `app/build/outputs/apk/release/`.

The signing key is kept outside this repo. Without it the build still works but the APK is unsigned.

## Files

| File | Job |
|---|---|
| `js/config.js` | Speeds, jump, spacing and world colours. Start here to change the game |
| `js/models.js` | The dino, flyers, cacti, scenery and 3D title, built from boxes |
| `js/world.js` | Sky, light, ground, scenery, weather and blending between worlds |
| `js/dino.js` | The dino's animation |
| `js/outfits.js` | Dino colours, hats, prices and the dress-up screen |
| `js/missions.js` | The list of goals and their rewards |
| `js/progress.js` | Levels, daily gift and power upgrades |
| `js/boss.js` | The boss fight |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home screen app and offline play |
| `js/effects.js` | Dust, sparkles, confetti and speed lines |
| `js/audio.js` | Music and sound effects |
| `js/view.js` | Camera, on-screen numbers, messages and automatic quality |
| `js/game.js` | Rules, input and main loop |
| `android/` | The Android app: one small screen that shows the game from inside the app |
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
