<p align="center"><img src="docs/images/banner.jpg" alt="T-Rex Runner title in coloured 3D blocks above a green dino running through a desert"></p>

# T-Rex Runner

A colourful 3D take on Chrome's offline dinosaur game. Jump, duck, build combos, beat the boss, then try to beat your own score. It's free, with no ads, purchases or tracking.

**[▶ Play in your browser](https://edwin-aby.github.io/TREX-GAME/)** &nbsp;·&nbsp; **[📱 Download the Android app](https://github.com/Edwin-Aby/TREX-GAME/releases/latest)**

<p align="center"><img src="docs/images/gameplay.gif" alt="The dino runs from the desert into a neon city, turns giant and breathes fire"></p>

## What makes it fun

<table>
<tr>
<td align="center" width="33%"><img src="docs/images/boss.jpg" alt="A purple flying boss throws a fireball at the dino"></td>
<td align="center" width="33%"><img src="docs/images/mega-rex.jpg" alt="A giant dino breathing fire"></td>
<td align="center" width="33%"><img src="docs/images/rocket.jpg" alt="The dino flying on a rocket above a trail of coins"></td>
</tr>
<tr>
<td valign="top"><b>Boss fight</b><br>A giant pterosaur throws fireballs. Dodge until it tires, or roar at it.</td>
<td valign="top"><b>MEGA REX</b><br>20 coins charge the ROAR button. Turn giant and smash everything for 6 seconds.</td>
<td valign="top"><b>Rocket ride</b><br>Strap on a rocket and fly through trails of coins.</td>
</tr>
</table>

- **Combos:** coins, close calls and smashes multiply your points, up to x5
- **Close calls:** clear something by a hair for bonus points
- **Missions:** three goals at a time, and a new one each time you finish one
- **Second chance:** spend 30 coins to carry on once per run
- **Levels and a daily gift** that pay you coins
- **Power upgrades** bought with those coins, never real money
- **Dress-up:** 10 body colours, 10 spike colours and 7 hats
- **Pick-ups:** a shield that survives one crash, and a coin magnet

## Seven worlds

They blend into each other as you run, each with its own weather, music and special hazard.

<table>
<tr>
<td align="center"><img src="docs/images/world-sunny-desert.jpg" alt="The dino running through Sunny Desert"><br><b>Sunny Desert</b></td>
<td align="center"><img src="docs/images/world-sunset-canyon.jpg" alt="The dino running through Sunset Canyon"><br><b>Sunset Canyon</b></td>
<td align="center"><img src="docs/images/world-neon-night.jpg" alt="The dino running through Neon Night"><br><b>Neon Night</b></td>
</tr>
<tr>
<td align="center"><img src="docs/images/world-blossom-valley.jpg" alt="The dino running through Blossom Valley"><br><b>Blossom Valley</b></td>
<td align="center"><img src="docs/images/world-aurora-snow.jpg" alt="The dino running through Aurora Snow"><br><b>Aurora Snow</b></td>
<td align="center"><img src="docs/images/world-lava-land.jpg" alt="The dino running through Lava Land"><br><b>Lava Land</b></td>
</tr>
<tr>
<td colspan="3" align="center"><img src="docs/images/world-candy-sky.jpg" width="33%" alt="The dino running through Candy Sky"><br><b>Candy Sky</b></td>
</tr>
</table>

## Made for phones too

<p align="center">
<img src="docs/images/phone-play.jpg" width="30%" alt="Playing upright on a phone, with big DUCK and ROAR buttons">
<img src="docs/images/phone-style.jpg" width="30%" alt="The STYLE screen with a yellow dino and colour choices">
<img src="docs/images/phone-powers.jpg" width="30%" alt="The POWERS screen with four upgrades">
</p>

## Controls

| Action | Keyboard | Touch |
|---|---|---|
| Jump (hold for higher) | Space, Up or W | Tap |
| Duck, or drop faster in the air | Down or S | Hold DUCK, or swipe down and hold |
| Roar, when charged | R | ROAR button |
| Pause | P or Esc | Pause button |
| Sound | M | Speaker button |

The DUCK button can sit on the left or the right: pause the game to swap it.

## Install it

**Android app**

1. On your phone, open the [latest release](https://github.com/Edwin-Aby/TREX-GAME/releases/latest) and download the `.apk` file.
2. Open the file. If Android asks, allow your browser to install apps, then tap **Install**.
3. Android may warn that it doesn't know the developer. That is normal for an app that isn't from the Play Store.

It needs Android 8 or newer. The whole game is inside, it never uses the internet, and its only permission is vibration.

**From the browser**

Open the [game](https://edwin-aby.github.io/TREX-GAME/) and tap **INSTALL** on the menu, or choose **Add to Home screen** in your browser's menu. It works with no internet after the first visit.

The Android app and the browser version keep separate scores and coins.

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
| `js/hazards.js` | Each world's own hazard: how it looks and moves |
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
| `docs/images/` | The pictures on this page |
| `classic/` | The earlier 2D version, still playable at `classic/index.html` |

## How it works

- **Same speed on every screen.** The game moves by elapsed time, not by frame, and splits each frame into small equal steps. A 30 fps phone and a 120 fps monitor play the same game.
- **Few draw calls.** Hundreds of cubes, trees and particles are drawn as "instances": one shape sent once, with a list of positions. That keeps it smooth on phones.
- **Automatic quality.** Slower devices get a lower resolution, then simpler shadows.
- **Sound without sound files.** The browser makes the music and effects live.

## Credits

- Original idea: Chrome's offline Dino game (Google)
- [Three.js](https://threejs.org), MIT licence
- [Lilita One](https://fonts.google.com/specimen/Lilita+One) font, SIL Open Font License
- Game: Edwin Aby
