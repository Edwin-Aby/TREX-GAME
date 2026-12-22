// ============================================================================
// T-REX RUNNER - Enhanced Chrome Dino Game Clone
// ============================================================================
// Features:
// - Day/Night cycle with smooth transitions
// - High score persistence (localStorage)
// - Ducking mechanic (Down arrow / S key)
// - Particle effects (dust on run, jump, land)
// - Sound effects via Web Audio API
// - Start screen with instructions
// - Pause functionality (P key / Escape)
// - Touch/mobile support
// - Responsive canvas
// - Parallax clouds
// - Ground texture scrolling
// - Speed progression with difficulty tiers
// - Proper collision detection with hitboxes
// - Game stats tracking
// - Accessibility support
// ============================================================================

// p5.play expects an older p5 and crashes on the first click or tap inside the canvas.
// Marking touch as already initialised skips the incompatible call.
p5.prototype._hasTouchInteracted = true;

// Game States
const STATE = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    GAME_OVER: 'gameOver'
};

// Constants
const CONFIG = {
    // Canvas
    BASE_WIDTH: 800,
    BASE_HEIGHT: 300,
    MIN_WIDTH: 400,
    MIN_HEIGHT: 200,

    // Physics
    GRAVITY: 0.6,
    JUMP_FORCE: -14.5,
    MAX_FALL_SPEED: 16,
    GROUND_Y_RATIO: 0.85,

    // Speeds
    INITIAL_SPEED: 6,
    MAX_SPEED: 18,
    SPEED_INCREMENT: 0.002,
    SPEED_TIERS: [
        { score: 0, speed: 6, spawnRate: 1500, name: 'Easy' },
        { score: 100, speed: 8, spawnRate: 1300, name: 'Normal' },
        { score: 300, speed: 10, spawnRate: 1100, name: 'Fast' },
        { score: 600, speed: 12, spawnRate: 950, name: 'Faster' },
        { score: 1000, speed: 14, spawnRate: 850, name: 'Hard' },
        { score: 1500, speed: 16, spawnRate: 750, name: 'Expert' },
        { score: 2500, speed: 18, spawnRate: 650, name: 'Insane' }
    ],

    // T-Rex
    TREX_X: 50,
    TREX_WIDTH: 44,
    TREX_HEIGHT: 47,
    TREX_DUCK_HEIGHT: 30,
    TREX_DUCK_WIDTH: 59,

    // Ground
    GROUND_HEIGHT: 16,

    // Obstacles
    OBSTACLE_MIN_GAP: 300,
    HITBOX_RATIO: 0.8, // Hitboxes are slightly smaller than the pictures, so near misses count as misses

    // Clouds
    CLOUD_SPAWN_RATE: 3000,
    CLOUD_SPEED_MULTIPLIER: 0.15,

    // Particles
    MAX_PARTICLES: 50,

    // Day/Night
    DAY_DURATION: 30000, // 30 seconds per cycle
    TRANSITION_DURATION: 3000,

    // Colors (Day)
    COLORS_DAY: {
        bg: '#f7f7f7',
        fg: '#535353',
        fgDark: '#333333',
        ground: '#e0e0e0',
        cloud: '#ffffff',
        particle: '#999999',
        ui: '#535353',
        uiAccent: '#4285f4'
    },

    // Colors (Night)
    COLORS_NIGHT: {
        bg: '#1a1a2e',
        fg: '#e0e0e0',
        fgDark: '#ffffff',
        ground: '#2d2d44',
        cloud: '#2a2a3e',
        particle: '#666688',
        ui: '#e0e0e0',
        uiAccent: '#64b5f6'
    }
};

// Game Variables
let gameState = STATE.MENU;
let currentConfig = { ...CONFIG };
let canvasWidth, canvasHeight;
let scaleFactor = 1;
let lastFrameTime = 0;
let deltaTime = 16.67;

// Sprites & Assets
let trex;
let trexFrame1, trexFrame3, trexFrame4, trexCollidedImg;
let groundSprite, groundImage;
let invisibleGround;
let cloudsGroup, cloudImage;
let obstaclesGroup;
let obstacleImages = [];
let gameOverImg, restartImg;
let gameOver, restart;

// Game Data
let score = 0;
let highScore = 0;
let gameSpeed = CONFIG.INITIAL_SPEED;
let currentTier = 0;
let frameCount = 0;
let distanceSinceObstacle = 0;
let lastCloudTime = 0;
let lastObstacleTime = 0;
let dayNightCycle = 0;
let isDay = true;
let transitionProgress = 1;

// Particle System
let particles = [];

// Audio Context
let audioCtx = null;
let sounds = {};

// Input State
let keys = {};
let jumpQueued = false; // Set by key or tap events, so a quick tap between frames still counts
let touchStartY = 0;
let touchStartX = 0;

// UI Elements
let startButton, pauseButton;
let showHitboxes = false;

// Statistics
let stats = {
    gamesPlayed: 0,
    totalJumps: 0,
    totalDucks: 0,
    maxScore: 0,
    totalDistance: 0
};

// ============================================================================
// PRELOAD - Load all assets
// ============================================================================
function preload() {
    // T-Rex animation frames (load individually)
    trexFrame1 = loadImage("trex1.png");
    trexFrame3 = loadImage("trex3.png");
    trexFrame4 = loadImage("trex4.png");
    trexCollidedImg = loadImage("trex_collided.png");

    // Environment
    groundImage = loadImage("ground2.png");
    cloudImage = loadImage("cloud.png");

    // Obstacles
    for (let i = 1; i <= 6; i++) {
        obstacleImages.push(loadImage(`obstacle${i}.png`));
    }

    // UI
    gameOverImg = loadImage("gameOver.png");
    restartImg = loadImage("restart.png");

    // Load high score and stats from localStorage
    loadGameData();
}

// ============================================================================
// SETUP - Initialize game
// ============================================================================
function setup() {
    // Calculate responsive canvas size
    calculateCanvasSize();
    let canvas = createCanvas(canvasWidth, canvasHeight);
    canvas.parent('game-container');

    // Initialize audio context on first user interaction
    setupAudio();

    // Create T-Rex
    trex = createSprite(currentConfig.TREX_X, getGroundY() - currentConfig.TREX_HEIGHT / 2,
                        currentConfig.TREX_WIDTH, currentConfig.TREX_HEIGHT);
    // Add animations using loaded image frames
    trex.addAnimation("running", trexFrame1, trexFrame3, trexFrame4);
    trex.addAnimation("ducking", trexFrame1, trexFrame3);
    trex.addAnimation("collided", trexCollidedImg);
    trex.changeAnimation("running");
    trex.scale = 0.5;
    setTrexCollider(false);
    trex.debug = false;

    // Ground
    groundSprite = createSprite(canvasWidth / 2, getGroundY() + currentConfig.GROUND_HEIGHT / 2,
                                canvasWidth, currentConfig.GROUND_HEIGHT);
    groundSprite.addImage("ground", groundImage);
    groundSprite.velocityX = -gameSpeed;

    // Invisible ground for collision
    invisibleGround = createSprite(canvasWidth / 2, getGroundY() + currentConfig.GROUND_HEIGHT / 2 + 5,
                                   canvasWidth, 10);
    invisibleGround.visible = false;

    // Game Over UI
    gameOver = createSprite(0, 0);
    gameOver.addImage(gameOverImg);
    gameOver.visible = false;

    restart = createSprite(0, 0);
    restart.addImage(restartImg);
    restart.visible = false;
    layoutGameOver();

    // Groups
    cloudsGroup = new Group();
    obstaclesGroup = new Group();

    // Initialize particles array
    particles = [];

    // Create UI buttons
    createUIButtons();

    // Reset game variables
    resetGameVariables();
    setSpritesMoving(false); // Nothing moves until the game starts

    // Set frame rate
    frameRate(60);

    // Prevent context menu on right click
    canvas.elt.oncontextmenu = (e) => e.preventDefault();
}

// ============================================================================
// CANVAS SIZE CALCULATION
// ============================================================================
function calculateCanvasSize() {
    const container = document.getElementById('game-container');
    const containerRect = container.getBoundingClientRect();
    const maxWidth = Math.min(containerRect.width * 0.98, 1000);
    const maxHeight = Math.min(containerRect.height * 0.9, 500);

    // Maintain aspect ratio close to 8:3
    const aspectRatio = CONFIG.BASE_WIDTH / CONFIG.BASE_HEIGHT;

    if (maxWidth / maxHeight > aspectRatio) {
        canvasHeight = Math.min(maxHeight, CONFIG.BASE_HEIGHT);
        canvasWidth = canvasHeight * aspectRatio;
    } else {
        canvasWidth = Math.min(maxWidth, CONFIG.BASE_WIDTH);
        canvasHeight = canvasWidth / aspectRatio;
    }

    // Clamp to minimums
    canvasWidth = Math.max(canvasWidth, CONFIG.MIN_WIDTH);
    canvasHeight = Math.max(canvasHeight, CONFIG.MIN_HEIGHT);

    scaleFactor = canvasWidth / CONFIG.BASE_WIDTH;
}

function layoutGameOver() {
    gameOver.position.x = canvasWidth / 2;
    gameOver.position.y = canvasHeight * 0.2;
    gameOver.scale = 0.6 * scaleFactor;
    restart.position.x = canvasWidth / 2;
    restart.position.y = canvasHeight * 0.36;
    restart.scale = 0.6 * scaleFactor;
}

// ============================================================================
// GET GROUND Y POSITION
// ============================================================================
function getGroundY() {
    return canvasHeight * CONFIG.GROUND_Y_RATIO;
}

// ============================================================================
// AUDIO SETUP
// ============================================================================
function setupAudio() {
    // Create audio context on first interaction
    document.addEventListener('click', initAudio, { once: true });
    document.addEventListener('keydown', initAudio, { once: true });
    document.addEventListener('touchstart', initAudio, { once: true });
}

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        createSounds();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

function createSounds() {
    // Jump sound
    sounds.jump = createTone(440, 0.1, 'square', 0.3);
    // Land sound
    sounds.land = createTone(220, 0.08, 'sine', 0.2);
    // Point sound (every 100 points)
    sounds.point = createTone(880, 0.05, 'sine', 0.4);
    // Game over sound
    sounds.gameOver = createToneSequence([330, 294, 262, 247], 0.15, 'sine', 0.3);
    // Button click
    sounds.click = createTone(660, 0.05, 'sine', 0.2);
}

function createTone(frequency, duration, type, volume) {
    return () => {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = type;
        osc.frequency.value = frequency;
        gain.gain.value = volume;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        const now = audioCtx.currentTime;
        osc.start(now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.stop(now + duration);
    };
}

function createToneSequence(frequencies, duration, type, volume) {
    return () => {
        if (!audioCtx) return;
        frequencies.forEach((freq, i) => {
            setTimeout(() => {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = type;
                osc.frequency.value = freq;
                gain.gain.value = volume;
                osc.connect(gain);
                gain.connect(audioCtx.destination);
                const now = audioCtx.currentTime;
                osc.start(now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
                osc.stop(now + duration);
            }, i * duration * 1000);
        });
    };
}

function playSound(soundName) {
    if (sounds[soundName] && audioCtx && audioCtx.state === 'running') {
        sounds[soundName]();
    }
}

// ============================================================================
// GAME DATA PERSISTENCE
// ============================================================================
function loadGameData() {
    try {
        highScore = parseInt(localStorage.getItem('trexHighScore')) || 0;
        const savedStats = localStorage.getItem('trexStats');
        if (savedStats) {
            stats = { ...stats, ...JSON.parse(savedStats) };
        }
    } catch (e) {
        console.warn('Could not load game data:', e);
    }
}

function saveGameData() {
    try {
        localStorage.setItem('trexHighScore', highScore.toString());
        localStorage.setItem('trexStats', JSON.stringify(stats));
    } catch (e) {
        console.warn('Could not save game data:', e);
    }
}

// ============================================================================
// UI BUTTONS
// ============================================================================
function createUIButtons() {
    // Start button (only shown in menu)
    startButton = createButton('START GAME');
    startButton.id('start-btn');
    startButton.style('position', 'absolute');
    startButton.style('font-family', 'inherit');
    startButton.style('font-size', '18px');
    startButton.style('font-weight', '600');
    startButton.style('padding', '14px 40px');
    startButton.style('background', '#4285f4');
    startButton.style('color', 'white');
    startButton.style('border', 'none');
    startButton.style('border-radius', '4px');
    startButton.style('cursor', 'pointer');
    startButton.style('z-index', '100');
    startButton.style('transition', 'background 0.2s, transform 0.1s');
    startButton.style('box-shadow', '0 2px 8px rgba(0,0,0,0.15)');
    startButton.mousePressed(() => {
        playSound('click');
        startGame();
    });
    startButton.mouseOver(() => startButton.style('background', '#3367d6'));
    startButton.mouseOut(() => startButton.style('background', '#4285f4'));
    startButton.parent('game-container');
    positionStartButton();

    // Pause button (shown during gameplay)
    pauseButton = createButton('⏸');
    pauseButton.id('pause-btn');
    pauseButton.style('position', 'absolute');
    pauseButton.style('font-size', '20px');
    pauseButton.style('width', '44px');
    pauseButton.style('height', '44px');
    pauseButton.style('background', 'rgba(255,255,255,0.9)');
    pauseButton.style('color', '#333');
    pauseButton.style('border', 'none');
    pauseButton.style('border-radius', '50%');
    pauseButton.style('cursor', 'pointer');
    pauseButton.style('z-index', '100');
    pauseButton.style('display', 'none');
    pauseButton.style('box-shadow', '0 2px 8px rgba(0,0,0,0.15)');
    pauseButton.style('transition', 'background 0.2s, transform 0.1s');
    pauseButton.mousePressed(() => {
        playSound('click');
        togglePause();
    });
    pauseButton.mouseOver(() => pauseButton.style('background', 'rgba(255,255,255,1)'));
    pauseButton.mouseOut(() => pauseButton.style('background', 'rgba(255,255,255,0.9)'));
    pauseButton.parent('game-container');
    positionPauseButton();
}

function positionStartButton() {
    if (startButton) {
        // Shrink with the canvas so it never covers the text on narrow phones
        const size = constrain(18 * scaleFactor, 11, 18);
        startButton.style('font-size', size + 'px');
        startButton.style('padding', `${size * 0.75}px ${size * 2.2}px`);
        const container = document.getElementById('game-container');
        const rect = container.getBoundingClientRect();
        startButton.position(
            rect.left + rect.width / 2 - startButton.elt.offsetWidth / 2,
            rect.top + rect.height / 2 + canvasHeight * 0.06 - startButton.elt.offsetHeight / 2
        );
    }
}

function positionPauseButton() {
    if (pauseButton) {
        const container = document.getElementById('game-container');
        const rect = container.getBoundingClientRect();
        pauseButton.position(
            rect.left + rect.width - 60,
            rect.top + 16
        );
    }
}

function showStartButton(show) {
    if (startButton) {
        startButton.style('display', show ? 'block' : 'none');
        if (show) positionStartButton();
    }
}

function showPauseButton(show) {
    if (pauseButton) {
        pauseButton.style('display', show ? 'flex' : 'none');
        pauseButton.elt.innerHTML = gameState === STATE.PAUSED ? '▶' : '⏸';
        pauseButton.elt.setAttribute('aria-label', gameState === STATE.PAUSED ? 'Resume' : 'Pause');
        if (show) positionPauseButton();
    }
}

// ============================================================================
// RESET GAME VARIABLES
// ============================================================================
function resetGameVariables() {
    score = 0;
    gameSpeed = CONFIG.INITIAL_SPEED;
    currentTier = 0;
    frameCount = 0;
    distanceSinceObstacle = canvasWidth;
    lastCloudTime = 0;
    lastObstacleTime = 0;
    dayNightCycle = 0;
    isDay = true;
    transitionProgress = 1;
    particles = [];
    jumpQueued = false;

    // Reset T-Rex
    trex.position.x = currentConfig.TREX_X;
    trex.position.y = getGroundY() - currentConfig.TREX_HEIGHT / 2;
    trex.velocity.y = 0;
    trex.changeAnimation("running");
    setTrexCollider(false);

    // Reset ground
    groundSprite.position.x = canvasWidth / 2;
    groundSprite.velocity.x = -gameSpeed;

    // Clear groups
    obstaclesGroup.removeSprites();
    cloudsGroup.removeSprites();

    // Hide game over UI
    gameOver.visible = false;
    restart.visible = false;
}

// p5.play's own updateSprites(false) sets this flag on the p5 instance, but its loop
// reads it from window, so set it there.
function setSpritesMoving(moving) {
    window.spriteUpdate = moving;
}

// ============================================================================
// START GAME
// ============================================================================
function startGame() {
    gameState = STATE.PLAYING;
    setSpritesMoving(true);
    showStartButton(false);
    showPauseButton(true);
    resetGameVariables();
    stats.gamesPlayed++;
    saveGameData();
}

// ============================================================================
// TOGGLE PAUSE
// ============================================================================
function togglePause() {
    if (gameState === STATE.PLAYING) {
        gameState = STATE.PAUSED;
        setSpritesMoving(false);
        showPauseButton(true);
    } else if (gameState === STATE.PAUSED) {
        gameState = STATE.PLAYING;
        setSpritesMoving(true);
        showPauseButton(true);
    }
}

// ============================================================================
// GAME OVER
// ============================================================================
function triggerGameOver() {
    gameState = STATE.GAME_OVER;
    setSpritesMoving(false);
    gameOver.visible = true;
    restart.visible = true;
    showPauseButton(false);

    // Play game over sound
    playSound('gameOver');

    // Update high score
    if (score > highScore) {
        highScore = Math.floor(score);
        saveGameData();
    }

    // Update stats
    stats.maxScore = Math.max(stats.maxScore, Math.floor(score));
    stats.totalDistance += Math.floor(score);
    saveGameData();

    // Change T-Rex animation
    trex.changeAnimation("collided");
    trex.velocity.y = 0;

    // Stop all movement
    groundSprite.velocity.x = 0;
    obstaclesGroup.setVelocityXEach(0);
    cloudsGroup.setVelocityXEach(0);
    obstaclesGroup.setLifetimeEach(-1);
    cloudsGroup.setLifetimeEach(-1);
}

// ============================================================================
// RESET GAME (from game over)
// ============================================================================
function resetGame() {
    playSound('click');
    startGame();
}

// ============================================================================
// MAIN DRAW LOOP
// ============================================================================
function draw() {
    // Calculate deltaTime manually
    const now = millis();
    deltaTime = lastFrameTime > 0 ? now - lastFrameTime : 16.67;
    lastFrameTime = now;

    // Update day/night cycle
    updateDayNightCycle(deltaTime);

    // Get current colors
    const colors = getCurrentColors();

    // Clear background
    background(colors.bg);

    // Handle game states
    switch (gameState) {
        case STATE.MENU:
            drawMenu(colors);
            break;
        case STATE.PLAYING:
            updateGame();
            drawGame(colors);
            break;
        case STATE.PAUSED:
            drawGame(colors);
            drawPauseOverlay(colors);
            break;
        case STATE.GAME_OVER:
            drawGame(colors);
            drawGameOver(colors);
            break;
    }

    // Draw particles (always on top)
    drawParticles(colors);

    // Draw UI (score, high score)
    if (gameState !== STATE.MENU) {
        drawUI(colors);
    }

    // Draw hitboxes for debugging
    if (showHitboxes) {
        drawHitboxes();
    }

    frameCount++;
}

// ============================================================================
// DAY/NIGHT CYCLE
// ============================================================================
function updateDayNightCycle(dt) {
    if (gameState !== STATE.PLAYING) return;

    dayNightCycle += dt;
    const half = CONFIG.DAY_DURATION / 2;
    const cyclePos = dayNightCycle % CONFIG.DAY_DURATION;
    isDay = cyclePos < half;

    // Fade during the last TRANSITION_DURATION ms of each half (1 = day, 0 = night)
    const fade = constrain((cyclePos % half - (half - CONFIG.TRANSITION_DURATION)) / CONFIG.TRANSITION_DURATION, 0, 1);
    transitionProgress = isDay ? 1 - fade : fade;
}

function getCurrentColors() {
    const day = CONFIG.COLORS_DAY;
    const night = CONFIG.COLORS_NIGHT;

    if (transitionProgress >= 1) return day;
    if (transitionProgress <= 0) return night;

    // Interpolate colors - convert hex strings to p5.Color first
    return {
        bg: lerpColor(color(night.bg), color(day.bg), transitionProgress),
        fg: lerpColor(color(night.fg), color(day.fg), transitionProgress),
        fgDark: lerpColor(color(night.fgDark), color(day.fgDark), transitionProgress),
        ground: lerpColor(color(night.ground), color(day.ground), transitionProgress),
        cloud: lerpColor(color(night.cloud), color(day.cloud), transitionProgress),
        particle: lerpColor(color(night.particle), color(day.particle), transitionProgress),
        ui: lerpColor(color(night.ui), color(day.ui), transitionProgress),
        uiAccent: lerpColor(color(night.uiAccent), color(day.uiAccent), transitionProgress)
    };
}

// ============================================================================
// UPDATE GAME LOGIC
// ============================================================================
function updateGame() {
    // Handle input
    handleInput();

    // Update speed based on score
    updateSpeed();

    // Update ground
    updateGround();

    // Update T-Rex physics
    updateTrex();

    // Spawn clouds
    spawnClouds();

    // Spawn obstacles
    spawnObstacles();

    // Check collisions
    checkCollisions();

    // Update particles
    updateParticles();

    // Update score
    updateScore();

    // Clean up off-screen sprites
    cleanupSprites();
}

function handleInput() {
    // Jump (Space, Up Arrow, W, Touch tap)
    const jumpPressed = jumpQueued || keys[' '] || keys['Space'] || keys['ArrowUp'] || keys[87]; // 87 = W
    jumpQueued = false;
    const isOnGround = trex.position.y >= getGroundY() - currentConfig.TREX_HEIGHT / 2 - 1;

    if (jumpPressed && isOnGround && !trex.isDucking) {
        trex.velocity.y = CONFIG.JUMP_FORCE * scaleFactor;
        trex.isJumping = true;
        playSound('jump');
        createJumpParticles();
        stats.totalJumps++;
    }

    // Duck (Down Arrow, S) - only when on ground
    const duckPressed = keys['ArrowDown'] || keys[83]; // 83 = S

    if (duckPressed && isOnGround && !trex.isJumping) {
        if (!trex.isDucking) {
            trex.isDucking = true;
            trex.changeAnimation("ducking");
            setTrexCollider(true);
            stats.totalDucks++;
            createDuckParticles();
        }
    } else if (trex.isDucking) {
        trex.isDucking = false;
        trex.changeAnimation("running");
        setTrexCollider(false);
    }
}

// p5.play multiplies collider sizes by the sprite's scale, so divide by it here
function setTrexCollider(ducking) {
    const width = ducking ? currentConfig.TREX_DUCK_WIDTH : currentConfig.TREX_WIDTH;
    const height = ducking ? currentConfig.TREX_DUCK_HEIGHT : currentConfig.TREX_HEIGHT;
    const ratio = CONFIG.HITBOX_RATIO / trex.scale;
    trex.setCollider("rectangle", 0, 0, width * ratio, height * ratio);
}

function updateSpeed() {
    // Find current tier
    let newTier = 0;
    for (let i = CONFIG.SPEED_TIERS.length - 1; i >= 0; i--) {
        if (score >= CONFIG.SPEED_TIERS[i].score) {
            newTier = i;
            break;
        }
    }

    if (newTier !== currentTier) {
        currentTier = newTier;
        const tier = CONFIG.SPEED_TIERS[currentTier];
        gameSpeed = tier.speed * scaleFactor;
    } else {
        // Smooth speed increase within tier
        const tier = CONFIG.SPEED_TIERS[currentTier];
        const nextTier = CONFIG.SPEED_TIERS[Math.min(currentTier + 1, CONFIG.SPEED_TIERS.length - 1)];
        const tierProgress = nextTier === tier ? 0 : (score - tier.score) / (nextTier.score - tier.score);
        gameSpeed = (tier.speed + (nextTier.speed - tier.speed) * tierProgress) * scaleFactor;
    }

    // Cap at max speed
    gameSpeed = min(gameSpeed, CONFIG.MAX_SPEED * scaleFactor);

    // Update ground speed
    groundSprite.velocity.x = -gameSpeed;
}

function updateGround() {
    // Loop ground texture
    if (groundSprite.position.x < -groundSprite.width / 2) {
        groundSprite.position.x = groundSprite.width / 2;
    }
}

function updateTrex() {
    // Apply gravity
    trex.velocity.y += CONFIG.GRAVITY * scaleFactor;

    // Cap fall speed
    trex.velocity.y = min(trex.velocity.y, CONFIG.MAX_FALL_SPEED * scaleFactor);

    // Ground collision
    const groundY = getGroundY();
    const trexBottom = trex.position.y + (trex.isDucking ? currentConfig.TREX_DUCK_HEIGHT : currentConfig.TREX_HEIGHT) / 2;

    // Only land when falling, otherwise the jump is cancelled on its first frame
    if (trex.velocity.y >= 0 && trexBottom >= groundY) {
        const wasJumping = trex.isJumping;
        trex.position.y = groundY - (trex.isDucking ? currentConfig.TREX_DUCK_HEIGHT : currentConfig.TREX_HEIGHT) / 2;
        trex.velocity.y = 0;
        trex.isJumping = false;

        // Play land sound and particles if we were jumping
        if (wasJumping) {
            playSound('land');
            createLandParticles();
        }
    }
}

function spawnClouds() {
    const now = millis();
    if (now - lastCloudTime > CONFIG.CLOUD_SPAWN_RATE) {
        // Random chance to spawn (not every time)
        if (random() < 0.7) {
            const cloud = createSprite(canvasWidth + 50, random(canvasHeight * 0.1, canvasHeight * 0.45));
            cloud.addImage(cloudImage);
            cloud.scale = random(0.4, 0.8) * scaleFactor;
            cloud.velocity.x = -gameSpeed * CONFIG.CLOUD_SPEED_MULTIPLIER;
            cloud.depth = -10 - cloud.scale * 10; // Parallax: smaller clouds further back
            cloud.lifetime = (canvasWidth + 100) / (gameSpeed * CONFIG.CLOUD_SPEED_MULTIPLIER) + 50;
            cloudsGroup.add(cloud);
        }
        lastCloudTime = now;
    }
}

function spawnObstacles() {
    const now = millis();
    const tier = CONFIG.SPEED_TIERS[currentTier];
    const spawnRate = tier.spawnRate;

    distanceSinceObstacle += gameSpeed;

    // Leave room to land and jump again, even at top speed
    const jumpFrames = 2 * Math.abs(CONFIG.JUMP_FORCE) / CONFIG.GRAVITY;
    const minGap = Math.max(CONFIG.OBSTACLE_MIN_GAP * scaleFactor, jumpFrames * gameSpeed * 1.2);

    if (now - lastObstacleTime > spawnRate && distanceSinceObstacle > minGap) {
        createObstacle();
        lastObstacleTime = now;
        distanceSinceObstacle = 0;
    }
}

function createObstacle() {
    // Bigger cactus groups are a little more common
    const rand = random();
    let imgIndex;
    if (rand < 0.15) imgIndex = 0;
    else if (rand < 0.3) imgIndex = 1;
    else if (rand < 0.45) imgIndex = 2;
    else if (rand < 0.6) imgIndex = 3;
    else if (rand < 0.8) imgIndex = 4;
    else imgIndex = 5;

    const img = obstacleImages[imgIndex];
    const obstacleScale = 0.5 * scaleFactor;
    const obstacle = createSprite(canvasWidth + img.width * obstacleScale / 2, getGroundY() - img.height * obstacleScale / 2);
    obstacle.addImage(img);
    obstacle.scale = obstacleScale;
    obstacle.velocity.x = -gameSpeed;
    obstacle.setCollider("rectangle", 0, 0, img.width * CONFIG.HITBOX_RATIO, img.height * CONFIG.HITBOX_RATIO);

    obstacle.lifetime = (canvasWidth + 100) / gameSpeed + 20;
    obstaclesGroup.add(obstacle);
}

function checkCollisions() {
    // Check collision with obstacles
    for (let obs of obstaclesGroup) {
        if (trex.overlap(obs)) {
            triggerGameOver();
            break;
        }
    }
}

function updateScore() {
    // Score increases based on distance traveled (speed * time)
    const scoreIncrement = (gameSpeed / (CONFIG.INITIAL_SPEED * scaleFactor)) * (deltaTime / 1000) * 10;
    score += scoreIncrement;

    // Play point sound every 100 points
    if (floor(score) % 100 === 0 && floor(score) > 0 && abs(score - round(score)) < scoreIncrement) {
        playSound('point');
    }
}

function cleanupSprites() {
    // Remove off-screen obstacles
    for (let obs of obstaclesGroup) {
        if (obs.position.x < -50) {
            obs.remove();
        }
    }

    // Remove off-screen clouds
    for (let cloud of cloudsGroup) {
        if (cloud.position.x < -100) {
            cloud.remove();
        }
    }
}

// ============================================================================
// PARTICLE SYSTEM
// ============================================================================
function createJumpParticles() {
    for (let i = 0; i < 8; i++) {
        particles.push({
            x: trex.position.x - 10,
            y: trex.position.y + 15,
            vx: random(-2, -0.5) * scaleFactor,
            vy: random(-1, 1) * scaleFactor,
            size: random(3, 6) * scaleFactor,
            life: 1,
            decay: random(0.02, 0.04),
            color: null // Will use current colors
        });
    }
}

function createLandParticles() {
    for (let i = 0; i < 12; i++) {
        particles.push({
            x: trex.position.x - 5 + random(-10, 10),
            y: getGroundY(),
            vx: random(-3, 3) * scaleFactor,
            vy: random(-4, -1) * scaleFactor,
            size: random(4, 8) * scaleFactor,
            life: 1,
            decay: random(0.015, 0.03),
            color: null
        });
    }
}

function createDuckParticles() {
    for (let i = 0; i < 5; i++) {
        particles.push({
            x: trex.position.x + random(-15, 15),
            y: trex.position.y + 10,
            vx: random(-1, 1) * scaleFactor,
            vy: random(-0.5, 0.5) * scaleFactor,
            size: random(2, 4) * scaleFactor,
            life: 1,
            decay: random(0.03, 0.05),
            color: null
        });
    }
}

function updateParticles() {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.1 * scaleFactor; // Gravity
        p.life -= p.decay;

        if (p.life <= 0) {
            particles.splice(i, 1);
        }
    }

    // Limit particle count
    if (particles.length > CONFIG.MAX_PARTICLES) {
        particles = particles.slice(-CONFIG.MAX_PARTICLES);
    }
}

function drawParticles(colors) {
    noStroke();
    for (const p of particles) {
        const alpha = p.life * 255;
        fill(red(colors.particle), green(colors.particle), blue(colors.particle), alpha);
        ellipse(p.x, p.y, p.size * p.life);
    }
}

// ============================================================================
// DRAW FUNCTIONS
// ============================================================================
function drawMenu(colors) {
    // Draw ground (static)
    drawGround(colors);

    // Draw some decorative clouds
    for (let i = 0; i < 5; i++) {
        const x = (canvasWidth / 5) * i + (frameCount * 0.05) % (canvasWidth / 5);
        const y = canvasHeight * 0.2 + sin(frameCount * 0.02 + i) * 20;
        drawCloud(x, y, 0.6 * scaleFactor, colors);
    }

    // Draw T-Rex (idle animation)
    const trexY = getGroundY() - currentConfig.TREX_HEIGHT / 2;
    const bounce = sin(frameCount * 0.1) * 3;
    drawTrex(currentConfig.TREX_X, trexY + bounce, 'running', colors);

    // Title
    push();
    textAlign(CENTER, CENTER);
    textFont('monospace');
    textSize(48 * scaleFactor);
    fill(colors.fgDark);
    text('T-REX RUNNER', canvasWidth / 2, canvasHeight * 0.14);

    textSize(16 * scaleFactor);
    fill(colors.fg);
    text('Enhanced Edition', canvasWidth / 2, canvasHeight * 0.26);

    // High score display
    textSize(18 * scaleFactor);
    fill(colors.uiAccent);
    text(`BEST: ${highScore}`, canvasWidth / 2, canvasHeight * 0.35);

    // Stats
    textSize(12 * scaleFactor);
    fill(colors.fg);
    text(`Games Played: ${stats.gamesPlayed}  |  Total Jumps: ${stats.totalJumps}`, canvasWidth / 2, canvasHeight * 0.43);
    pop();

    // Instructions
    drawInstructions(colors);
}

function drawInstructions(colors) {
    push();
    textAlign(CENTER, CENTER);
    textSize(14 * scaleFactor);
    fill(colors.fg);

    const startY = canvasHeight * 0.72;
    const lineHeight = 22 * scaleFactor;

    const instructions = [
        'Jump: SPACE / ↑ / W / tap      Duck: ↓ / S (hold)',
        'Pause: P / ESC      Show hitboxes: H'
    ];

    instructions.forEach((inst, i) => {
        fill(colors.fg);
        text(inst, canvasWidth / 2, startY + i * lineHeight);
    });
    pop();
}

function drawGame(colors) {
    // Draw clouds (behind everything)
    drawClouds(colors);

    // Draw ground
    drawGround(colors);

    // Draw obstacles
    drawSprites(obstaclesGroup);

    // Draw T-Rex
    drawTrexSprite();

    // Draw clouds group (p5.play sprites)
    drawSprites(cloudsGroup);
}

function drawGround(colors) {
    // Draw ground sprite
    drawSprite(groundSprite);

    // Draw ground line for definition
    stroke(colors.ground);
    strokeWeight(2 * scaleFactor);
    line(0, getGroundY() + currentConfig.GROUND_HEIGHT / 2, canvasWidth, getGroundY() + currentConfig.GROUND_HEIGHT / 2);
    noStroke();
}

function drawCloud(x, y, scaleVal, colors) {
    push();
    translate(x, y);
    scale(scaleVal);
    noStroke();
    fill(colors.cloud);
    // Draw cloud as multiple overlapping ellipses
    ellipse(0, 0, 60, 30);
    ellipse(25, -5, 40, 25);
    ellipse(-25, -5, 40, 25);
    ellipse(15, 10, 30, 20);
    ellipse(-15, 10, 30, 20);
    pop();
}

function drawClouds(colors) {
    // Clouds are drawn via p5.play sprites
    // But we can add extra decorative clouds here if needed
}

function drawTrexSprite() {
    // The trex sprite is drawn via drawSprites, but we need to ensure proper ordering
    // Draw it after obstacles but before UI
    if (trex) {
        drawSprite(trex);
    }
}

function drawTrex(x, y, anim, colors) {
    // Custom draw for menu T-Rex
    push();
    translate(x, y);
    scale(0.5 * scaleFactor);
    // Draw animation frame manually would be complex, so we'll use the sprite
    pop();
}

function drawUI(colors) {
    push();
    textFont('monospace');
    textAlign(RIGHT, TOP);
    textSize(20 * scaleFactor);
    fill(colors.ui);

    // Current score
    const scoreText = floor(score).toString().padStart(5, '0');
    text(scoreText, canvasWidth - 20, 20);

    // High score
    textAlign(LEFT, TOP);
    fill(colors.uiAccent);
    textSize(16 * scaleFactor);
    text(`HI ${highScore.toString().padStart(5, '0')}`, 20, 20);

    // Tier indicator
    if (currentTier > 0) {
        textAlign(CENTER, TOP);
        textSize(11 * scaleFactor);
        fill(colors.uiAccent);
        const tierName = CONFIG.SPEED_TIERS[currentTier].name;
        text(tierName, canvasWidth / 2, 20);
    }

    // Speed indicator (small)
    textAlign(RIGHT, TOP);
    textSize(10 * scaleFactor);
    fill(colors.fg);
    text(`${(gameSpeed / scaleFactor).toFixed(1)}x`, canvasWidth - 20, 48);

    pop();
}

function drawPauseOverlay(colors) {
    // Semi-transparent overlay
    fill(red(colors.bg), green(colors.bg), blue(colors.bg), 200);
    rect(0, 0, canvasWidth, canvasHeight);

    // Pause text
    push();
    textAlign(CENTER, CENTER);
    textFont('monospace');
    textSize(48 * scaleFactor);
    fill(colors.fgDark);
    text('PAUSED', canvasWidth / 2, canvasHeight / 2 - 20);

    textSize(16 * scaleFactor);
    fill(colors.fg);
    text('Press P or ESC to resume', canvasWidth / 2, canvasHeight / 2 + 30);
    pop();
}

function drawGameOver(colors) {
    drawSprite(gameOver);
    drawSprite(restart);

    push();
    textAlign(CENTER, CENTER);
    textFont('monospace');
    textSize(16 * scaleFactor);
    fill(colors.fg);
    text(`Score: ${floor(score)}`, canvasWidth / 2, canvasHeight * 0.53);

    if (score >= highScore && score > 0) {
        fill(colors.uiAccent);
        textSize(18 * scaleFactor);
        text('NEW HIGH SCORE!', canvasWidth / 2, canvasHeight * 0.62);
    }

    textSize(12 * scaleFactor);
    fill(colors.fg);
    text('Click RESTART or press SPACE', canvasWidth / 2, canvasHeight * 0.95);
    pop();
}

function drawHitboxes() {
    stroke(255, 0, 0);
    strokeWeight(2);
    noFill();

    drawHitbox(trex);
    for (const obs of obstaclesGroup) {
        drawHitbox(obs);
    }

    noStroke();
}

function drawHitbox(sprite) {
    if (!sprite.collider) return;
    // Collider sizes are stored before the sprite's scale is applied
    const w = sprite.collider.width * sprite.scale;
    const h = sprite.collider.height * sprite.scale;
    rect(sprite.position.x - w / 2, sprite.position.y - h / 2, w, h);
}

// ============================================================================
// INPUT HANDLERS
// ============================================================================
function keyPressed() {
    keys[keyCode] = true;
    keys[key] = true;
    if (gameState === STATE.PLAYING && [32, 38, 87].includes(keyCode)) jumpQueued = true;

    // Global shortcuts
    if (key === 'h' || key === 'H') {
        showHitboxes = !showHitboxes;
    }

    if (key === 'p' || key === 'P' || keyCode === ESCAPE) {
        if (gameState === STATE.PLAYING || gameState === STATE.PAUSED) {
            togglePause();
        }
    }

    // Space to start from menu or restart from game over
    if (key === ' ' || keyCode === 32) {
        if (gameState === STATE.MENU) {
            startGame();
        } else if (gameState === STATE.GAME_OVER) {
            resetGame();
        }
    }

    // Enter to start/restart
    if (keyCode === ENTER) {
        if (gameState === STATE.MENU) {
            startGame();
        } else if (gameState === STATE.GAME_OVER) {
            resetGame();
        }
    }

    // Prevent default for game keys
    if ([' ', 'ArrowUp', 'ArrowDown', 'KeyW', 'KeyS', 'KeyP'].includes(key) ||
        [32, 38, 40, 87, 83, 80, 27].includes(keyCode)) {
        return false;
    }
}

function keyReleased() {
    keys[keyCode] = false;
    keys[key] = false;
}

function touchStarted() {
    // Prevent default only for game area
    const canvas = document.querySelector('canvas');
    if (canvas && event.target === canvas) {
        event.preventDefault();
    }

    // Buttons handle their own touches
    if (event.target.tagName === 'BUTTON') return; // returning false here cancelled the tap, so START never fired on phones

    touchStartX = mouseX;
    touchStartY = mouseY;

    // Handle touch for jump/duck
    if (gameState === STATE.PLAYING) {
        // Tap on upper half = jump, lower half = duck (handled like the keys in handleInput)
        if (mouseY < canvasHeight / 2) {
            jumpQueued = true;
        } else {
            keys[83] = true;
        }
    } else if (gameState === STATE.MENU) {
        startGame();
    } else if (gameState === STATE.GAME_OVER) {
        // Check if restart button was tapped
        if (restart.visible &&
            dist(mouseX, mouseY, restart.position.x, restart.position.y) < restart.width * restart.scale / 2) {
            resetGame();
        }
    }

    return false;
}

function touchEnded() {
    // Stop ducking on touch end
    keys[83] = false;
    if (event.target.tagName === 'BUTTON') return; // let the button get its click
    return false;
}

function touchMoved() {
    return false; // Prevent scrolling
}

function mousePressed() {
    // Handle restart button click
    if (gameState === STATE.GAME_OVER && restart.visible) {
        const d = dist(mouseX, mouseY, restart.position.x, restart.position.y);
        if (d < restart.width * restart.scale / 2) {
            resetGame();
        }
    }
}

// ============================================================================
// WINDOW RESIZE HANDLER
// ============================================================================
function windowResized() {
    calculateCanvasSize();
    resizeCanvas(canvasWidth, canvasHeight);

    // Reposition UI buttons
    positionStartButton();
    positionPauseButton();

    // Adjust ground position
    if (groundSprite) {
        groundSprite.position.y = getGroundY() + currentConfig.GROUND_HEIGHT / 2;
    }
    if (invisibleGround) {
        invisibleGround.position.y = getGroundY() + currentConfig.GROUND_HEIGHT / 2 + 5;
    }
    if (gameOver && restart) {
        layoutGameOver();
    }
}

// ============================================================================
// FOCUS/VISIBILITY HANDLERS
// ============================================================================
function windowFocused() {
    // Resume audio context if needed
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
}

// Initialize on load
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
});