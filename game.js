// Battlezone Game - Complete Implementation with 2-Player Support
"use strict";

// Game Constants
const FIELD_SIZE = 300;
const TANK_MAX_SPEED = 0.025;
const TANK_ACCELERATION = 0.0008;
const TANK_DECELERATION = 0.0006;
const TANK_FRICTION = 0.00015;
const TANK_TURN_SPEED = 0.01;
const TANK_SLIDE_FACTOR = 0.3;
const SHOT_SPEED = 0.25;
const SHOT_GRAVITY = 0.00003;
const RAPID_FIRE_SPEED = 0.4;
const RAPID_FIRE_INTERVAL = 100;
const RECOIL_FORCE = 0.003;
const ENEMY_SPEED = 0.018;
const ENEMY_TURN_SPEED = 0.007;
const ENEMY_SHOOT_INTERVAL = 5000;
const ENEMY_MIN_DISTANCE = 20;
const ENEMY_CLUSTER_DISTANCE = 25;
const MAX_ENEMIES_IN_AREA = 2;
const SPAWN_INVULNERABILITY = 5000;
const RADAR_SIZE = 0.2;
const ENEMY_FOLLOW_CHANCE = 0.3;
const BASE_ENEMIES_PER_LEVEL = 4;
const UFO_SPAWN_INTERVAL = 30000;
const UFO_DURATION = 5000;
const UFO_FOR_LIFE = 10;
const POWERUP_DURATION = 20000;
const BONUS_ROUND_DURATION = 60000;
const COLLISION_BOUNCE = 0.5;

// Player 2 AI Constants
const P2_AI_SHOOT_INTERVAL = 2000;
const P2_AI_IDLE_TIMEOUT = 15000; // 15 seconds to switch back to AI
const P2_AI_TURN_CHANCE = 0.02;
const P2_AI_SPEED_MULT = 0.8;
const P2_RESPAWN_DELAY = 10000; // 10 seconds to respawn after all lives lost
const P2_EVADE_DISTANCE = 15; // Distance to start evading enemy shots

// Team Score Constants
const TEAM_SCORE_PER_LEVEL = 15; // Team score needed to level up

// Damage constants
const RED_TANK_BASE_DAMAGE = 20;
const ORANGE_TANK_BASE_DAMAGE = 40;
const ANTENNA_DAMAGE_BONUS = 20;

// Game State
const game = {
    gl: null,
    canvas: null,
    shaderProgram: null,
    cubeBuffer: null,
    groundBuffer: null,
    circleBuffer: null,
    sphereBuffer: null,
    audioContext: null,
    player: { 
        x: 0, y: 0, angle: 0, lives: 10, health: 100, canShoot: true,
        invulnerable: false, invulnerableUntil: 0,
        velocity: 0, targetVelocity: 0,
        lateralVelocity: 0,
        tilt: 0,
        recoil: 0
    },
    // Player 2 - Blue ally tank
    player2: {
        x: 10, y: 10, angle: Math.PI, lives: 10, health: 100, canShoot: true,
        invulnerable: false, invulnerableUntil: 0,
        velocity: 0, targetVelocity: 0,
        lateralVelocity: 0,
        tilt: 0,
        recoil: 0,
        lastAIShoot: 0,
        aiTargetAngle: 0,
        aiState: 'wander', // 'wander', 'chase', 'evade'
        dead: false, // Track if completely dead (for revival)
        respawnTime: 0 // When to auto-respawn after all lives lost
    },
    player2ControlMode: "AI", // "AI" or "human"
    player2LastInputTime: 0,
    teamScore: 0,
    teamScoreForNextLevel: TEAM_SCORE_PER_LEVEL,
    playerShot: null,
    playerShots: [],
    player2Shot: null,
    player2Shots: [],
    enemies: [],
    enemyShots: [],
    obstacles: [],
    mountains: [],
    explosions: [],
    ufos: [],
    bonusUfos: [],
    powerUps: [],
    ufoKills: 0,
    bonusUfoKills: 0,
    currentLevel: 1,
    enemiesKilledThisLevel: 0,
    score: 0,
    keys: {},
    lastTime: 0,
    lastEnemyShootTime: {},
    lastUFOSpawn: 0,
    lastPowerUpSpawn: 0,
    lastRapidFire: 0,
    lastRapidFireP2: 0,
    enhancedMode: false,
    thirdPersonView: false,
    gameFrozen: false,
    activePowerUp: null,
    powerUpEndTime: 0,
    bonusRoundActive: false,
    bonusRoundStartTime: 0,
    bonusRoundsCompleted: 0,
    antennaCount: 0,
    lastBonusUfoSpawn: 0,
    screenShake: 0,
    screenShakeX: 0,
    screenShakeY: 0
};

// Shaders
const vsSource = `
    attribute vec3 aPosition;
    attribute vec3 aColor;
    uniform mat4 uModelViewMatrix;
    uniform mat4 uProjectionMatrix;
    varying vec3 vColor;
    void main() {
        gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.0);
        vColor = aColor;
    }
`;

const fsSource = `
    precision mediump float;
    varying vec3 vColor;
    void main() {
        gl_FragColor = vec4(vColor, 1.0);
    }
`;

// ============================================================================
// AUDIO SYSTEM
// ============================================================================

function initAudio() {
    try {
        game.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch(e) {
        console.log('Audio not supported');
    }
}

function playBeep(frequency, duration) {
    if (!game.audioContext || !game.enhancedMode) return;
    const osc = game.audioContext.createOscillator();
    const gain = game.audioContext.createGain();
    osc.connect(gain);
    gain.connect(game.audioContext.destination);
    osc.frequency.value = frequency;
    gain.gain.value = 0.1;
    osc.start();
    gain.gain.exponentialRampToValueAtTime(0.01, game.audioContext.currentTime + duration);
    osc.stop(game.audioContext.currentTime + duration);
}

function playShootSound() {
    playBeep(800, 0.1);
}

function playExplosionSound() {
    if (!game.audioContext || !game.enhancedMode) return;
    const osc = game.audioContext.createOscillator();
    const gain = game.audioContext.createGain();
    osc.connect(gain);
    gain.connect(game.audioContext.destination);
    osc.type = 'sawtooth';
    osc.frequency.value = 100;
    gain.gain.value = 0.3;
    osc.start();
    osc.frequency.exponentialRampToValueAtTime(20, game.audioContext.currentTime + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.01, game.audioContext.currentTime + 0.3);
    osc.stop(game.audioContext.currentTime + 0.3);
}

function playVictorySound() {
    if (!game.audioContext || !game.enhancedMode) return;
    const notes = [523, 659, 784];
    notes.forEach((freq, i) => {
        setTimeout(() => playBeep(freq, 0.15), i * 100);
    });
}

function playRadarBeep() {
    playBeep(1200, 0.05);
}

function playPowerUpSound() {
    if (!game.audioContext || !game.enhancedMode) return;
    const notes = [440, 554, 659, 880];
    notes.forEach((freq, i) => {
        setTimeout(() => playBeep(freq, 0.1), i * 50);
    });
}

function playBonusRoundSound() {
    if (!game.audioContext || !game.enhancedMode) return;
    const notes = [262, 330, 392, 523, 659, 784, 1047];
    notes.forEach((freq, i) => {
        setTimeout(() => playBeep(freq, 0.2), i * 100);
    });
}

// ============================================================================
// UI UPDATES
// ============================================================================

function updateLivesDisplay() {
    const livesNum = document.getElementById('lives');
    const livesIcons = document.getElementById('livesIcons');
    
    if (game.enhancedMode) {
        livesNum.style.display = 'none';
        livesIcons.style.display = 'block';
        livesIcons.innerHTML = '';
        for (let i = 0; i < game.player.lives; i++) {
            const icon = document.createElement('div');
            icon.className = 'lifeIcon';
            livesIcons.appendChild(icon);
        }
    } else {
        livesNum.style.display = 'inline';
        livesIcons.style.display = 'none';
        livesNum.textContent = game.player.lives;
    }
}

function updateHealthDisplay() {
    const healthText = document.getElementById('healthText');
    const healthBar = document.getElementById('healthBarFill');
    if (healthText) healthText.textContent = Math.max(0, game.player.health);
    if (healthBar) healthBar.style.width = Math.max(0, game.player.health) + '%';
}

function updateTeamScoreDisplay() {
    let teamScoreEl = document.getElementById('teamScore');
    if (!teamScoreEl) {
        // Create team score display if it doesn't exist
        const hud = document.querySelector('.hud') || document.body;
        teamScoreEl = document.createElement('div');
        teamScoreEl.id = 'teamScore';
        teamScoreEl.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);color:#00ffff;font-size:18px;font-family:monospace;text-shadow:0 0 10px #00ffff;z-index:100;';
        hud.appendChild(teamScoreEl);
    }
    
    let allyStatus;
    if (game.player2.dead && game.player2.respawnTime > 0) {
        const respawnIn = Math.ceil((game.player2.respawnTime - Date.now()) / 1000);
        allyStatus = `💀 Reviving: ${respawnIn}s`;
    } else if (game.player2.lives <= 0) {
        allyStatus = "💀 DOWN";
    } else {
        allyStatus = game.player2ControlMode === "AI" ? "🤖 AI" : "🎮 P2";
    }
    
    teamScoreEl.innerHTML = `TEAM: ${game.teamScore} | Next Lvl: ${game.teamScoreForNextLevel} | Ally: ${allyStatus} (❤️${game.player2.lives})`;
}

function updatePowerUpTimer() {
    const timerEl = document.getElementById('powerUpTimer');
    
    if (game.bonusRoundActive) {
        const remaining = Math.ceil((BONUS_ROUND_DURATION - (Date.now() - game.bonusRoundStartTime)) / 1000);
        timerEl.textContent = `BONUS ROUND: ${remaining}s | UFOs: ${game.bonusUfoKills}`;
        timerEl.style.display = 'block';
        timerEl.style.color = '#ff69b4';
        return;
    }
    
    if (game.activePowerUp && Date.now() < game.powerUpEndTime) {
        const remaining = Math.ceil((game.powerUpEndTime - Date.now()) / 1000);
        timerEl.textContent = `${game.activePowerUp.toUpperCase()}: ${remaining}s`;
        timerEl.style.display = 'block';
        timerEl.style.color = '#ff0';
    } else {
        timerEl.style.display = 'none';
    }
}

function showCenterMessage(msg, duration = 2000) {
    const el = document.getElementById('centerMessage');
    if (el) {
        el.textContent = msg;
        el.style.display = 'block';
        setTimeout(() => { el.style.display = 'none'; }, duration);
    }
}

function showDeathEffect() {
    if (!game.enhancedMode) return;
    const overlay = document.getElementById('deathOverlay');
    if (overlay) {
        overlay.innerHTML = '<div class="fire"></div>';
        overlay.style.display = 'block';
        setTimeout(() => { overlay.style.display = 'none'; }, 2000);
    }
}

function triggerScreenShake(intensity) {
    if (!game.enhancedMode) return;
    game.screenShake = Math.max(game.screenShake, intensity);
}

// ============================================================================
// WEBGL INITIALIZATION
// ============================================================================

function initGL() {
    game.canvas = document.getElementById('gameCanvas');
    game.canvas.width = window.innerWidth;
    game.canvas.height = window.innerHeight;
    game.gl = game.canvas.getContext('webgl') || game.canvas.getContext('experimental-webgl');
    if (!game.gl) return false;
    
    const gl = game.gl;
    gl.clearColor(0.0, 0.0, 0.1, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.viewport(0, 0, game.canvas.width, game.canvas.height);
    return true;
}

function compileShader(gl, source, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error('Shader error:', gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}

function initShaders() {
    const gl = game.gl;
    const vs = compileShader(gl, vsSource, gl.VERTEX_SHADER);
    const fs = compileShader(gl, fsSource, gl.FRAGMENT_SHADER);
    if (!vs || !fs) return false;
    
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
    
    game.shaderProgram = {
        program: prog,
        attribLocations: {
            position: gl.getAttribLocation(prog, 'aPosition'),
            color: gl.getAttribLocation(prog, 'aColor')
        },
        uniformLocations: {
            projectionMatrix: gl.getUniformLocation(prog, 'uProjectionMatrix'),
            modelViewMatrix: gl.getUniformLocation(prog, 'uModelViewMatrix')
        }
    };
    return true;
}

// ============================================================================
// GEOMETRY BUFFERS
// ============================================================================

function createCubeBuffers(gl) {
    const pos = new Float32Array([
        -0.5,-0.5,0.5, 0.5,-0.5,0.5, 0.5,0.5,0.5, -0.5,-0.5,0.5, 0.5,0.5,0.5, -0.5,0.5,0.5,
        -0.5,-0.5,-0.5, -0.5,0.5,-0.5, 0.5,0.5,-0.5, -0.5,-0.5,-0.5, 0.5,0.5,-0.5, 0.5,-0.5,-0.5,
        -0.5,0.5,-0.5, -0.5,0.5,0.5, 0.5,0.5,0.5, -0.5,0.5,-0.5, 0.5,0.5,0.5, 0.5,0.5,-0.5,
        -0.5,-0.5,-0.5, 0.5,-0.5,-0.5, 0.5,-0.5,0.5, -0.5,-0.5,-0.5, 0.5,-0.5,0.5, -0.5,-0.5,0.5,
        0.5,-0.5,-0.5, 0.5,0.5,-0.5, 0.5,0.5,0.5, 0.5,-0.5,-0.5, 0.5,0.5,0.5, 0.5,-0.5,0.5,
        -0.5,-0.5,-0.5, -0.5,-0.5,0.5, -0.5,0.5,0.5, -0.5,-0.5,-0.5, -0.5,0.5,0.5, -0.5,0.5,-0.5
    ]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    return { position: buf, vertexCount: 36 };
}

function createGroundBuffers(gl) {
    const s = FIELD_SIZE;
    const pos = new Float32Array([-s,0,-s, s,0,-s, s,0,s, -s,0,-s, s,0,s, -s,0,s]);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    return { position: buf, vertexCount: 6 };
}

function createCircleBuffers(gl) {
    const segments = 32;
    const vertices = [];
    for (let i = 0; i < segments; i++) {
        const angle1 = (i / segments) * Math.PI * 2;
        const angle2 = ((i + 1) / segments) * Math.PI * 2;
        vertices.push(0, 0, 0);
        vertices.push(Math.cos(angle1) * 0.5, 0, Math.sin(angle1) * 0.5);
        vertices.push(Math.cos(angle2) * 0.5, 0, Math.sin(angle2) * 0.5);
    }
    const pos = new Float32Array(vertices);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    return { position: buf, vertexCount: segments * 3 };
}

function createSphereBuffers(gl) {
    const latBands = 16;
    const longBands = 16;
    const vertices = [];
    
    for (let lat = 0; lat < latBands; lat++) {
        const theta1 = (lat / latBands) * Math.PI;
        const theta2 = ((lat + 1) / latBands) * Math.PI;
        
        for (let lon = 0; lon < longBands; lon++) {
            const phi1 = (lon / longBands) * Math.PI * 2;
            const phi2 = ((lon + 1) / longBands) * Math.PI * 2;
            
            const x1 = Math.sin(theta1) * Math.cos(phi1) * 0.5;
            const y1 = Math.cos(theta1) * 0.5;
            const z1 = Math.sin(theta1) * Math.sin(phi1) * 0.5;
            
            const x2 = Math.sin(theta1) * Math.cos(phi2) * 0.5;
            const y2 = Math.cos(theta1) * 0.5;
            const z2 = Math.sin(theta1) * Math.sin(phi2) * 0.5;
            
            const x3 = Math.sin(theta2) * Math.cos(phi1) * 0.5;
            const y3 = Math.cos(theta2) * 0.5;
            const z3 = Math.sin(theta2) * Math.sin(phi1) * 0.5;
            
            const x4 = Math.sin(theta2) * Math.cos(phi2) * 0.5;
            const y4 = Math.cos(theta2) * 0.5;
            const z4 = Math.sin(theta2) * Math.sin(phi2) * 0.5;
            
            vertices.push(x1, y1, z1);
            vertices.push(x2, y2, z2);
            vertices.push(x3, y3, z3);
            
            vertices.push(x2, y2, z2);
            vertices.push(x4, y4, z4);
            vertices.push(x3, y3, z3);
        }
    }
    
    const pos = new Float32Array(vertices);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    return { position: buf, vertexCount: vertices.length / 3 };
}

function drawObject(buf, mv, color, transparent = false) {
    const gl = game.gl;
    const p = game.shaderProgram;
    
    if (transparent) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
    }
    
    gl.bindBuffer(gl.ARRAY_BUFFER, buf.position);
    gl.vertexAttribPointer(p.attribLocations.position, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(p.attribLocations.position);
    
    const colors = new Float32Array(buf.vertexCount * 3);
    for (let i = 0; i < buf.vertexCount; i++) {
        colors[i*3] = color[0];
        colors[i*3+1] = color[1];
        colors[i*3+2] = color[2];
    }
    const cb = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cb);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
    gl.vertexAttribPointer(p.attribLocations.color, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(p.attribLocations.color);
    
    gl.uniformMatrix4fv(p.uniformLocations.modelViewMatrix, false, mv);
    gl.drawArrays(gl.TRIANGLES, 0, buf.vertexCount);
    gl.deleteBuffer(cb);
    
    if (transparent) {
        gl.disable(gl.BLEND);
        gl.depthMask(true);
    }
}

// ============================================================================
// GAME STATE RESET
// ============================================================================

function resetGameState() {
    // Reset player 1
    game.player.x = 0;
    game.player.y = 0;
    game.player.angle = 0;
    game.player.lives = 10;
    game.player.health = 100;
    game.player.canShoot = true;
    game.player.invulnerable = false;
    game.player.invulnerableUntil = 0;
    game.player.velocity = 0;
    game.player.targetVelocity = 0;
    game.player.lateralVelocity = 0;
    game.player.tilt = 0;
    game.player.recoil = 0;
    
    // Reset player 2
    game.player2.x = 15;
    game.player2.y = 15;
    game.player2.angle = Math.PI;
    game.player2.lives = 10;
    game.player2.health = 100;
    game.player2.canShoot = true;
    game.player2.invulnerable = false;
    game.player2.invulnerableUntil = 0;
    game.player2.velocity = 0;
    game.player2.targetVelocity = 0;
    game.player2.lateralVelocity = 0;
    game.player2.tilt = 0;
    game.player2.recoil = 0;
    game.player2.lastAIShoot = 0;
    game.player2.aiTargetAngle = 0;
    game.player2.aiState = 'wander';
    game.player2.dead = false;
    game.player2.respawnTime = 0;
    
    // Reset player 2 control mode
    game.player2ControlMode = "AI";
    game.player2LastInputTime = 0;
    
    // Reset game state
    game.playerShot = null;
    game.playerShots = [];
    game.player2Shot = null;
    game.player2Shots = [];
    game.enemies = [];
    game.enemyShots = [];
    game.ufos = [];
    game.bonusUfos = [];
    game.powerUps = [];
    game.explosions = [];
    game.ufoKills = 0;
    game.bonusUfoKills = 0;
    game.currentLevel = 1;
    game.enemiesKilledThisLevel = 0;
    game.score = 0;
    game.teamScore = 0;
    game.teamScoreForNextLevel = TEAM_SCORE_PER_LEVEL;
    game.lastEnemyShootTime = {};
    game.gameFrozen = false;
    game.activePowerUp = null;
    game.powerUpEndTime = 0;
    game.bonusRoundActive = false;
    game.bonusRoundStartTime = 0;
    game.bonusRoundsCompleted = 0;
    game.antennaCount = 0;
    game.screenShake = 0;
    
    // Update UI
    document.getElementById('score').textContent = game.score;
    document.getElementById('level').textContent = game.currentLevel;
    updateLivesDisplay();
    updateHealthDisplay();
    updateTeamScoreDisplay();
    
    // Spawn fresh enemies
    spawnLevelEnemies();
}

// ============================================================================
// GAME OBJECT INITIALIZATION
// ============================================================================

function getEnemiesForLevel() {
    return BASE_ENEMIES_PER_LEVEL + Math.floor((game.currentLevel - 1) * 1.5);
}

function getEnemyFollowChance() {
    return Math.min(0.9, ENEMY_FOLLOW_CHANCE + (game.currentLevel - 1) * 0.2);
}

function getMaxPowerUps() {
    return 2 + Math.floor((game.currentLevel - 1) / 2);
}

function initGameObjects() {
    if (game.obstacles.length === 0) {
        for (let i = 0; i < 15; i++) {
            let x, y;
            do {
                x = (Math.random()-0.5)*FIELD_SIZE*0.8;
                y = (Math.random()-0.5)*FIELD_SIZE*0.8;
            } while (Math.sqrt(x*x + y*y) < 30);
            
            game.obstacles.push({
                x: x, y: y,
                width: 3+Math.random()*3,
                height: 2+Math.random()*3,
                depth: 3+Math.random()*3
            });
        }
    }
    
    if (game.mountains.length === 0) {
        for (let i = 0; i < 30; i++) {
            const a = (i/30)*Math.PI*2;
            const r = FIELD_SIZE*0.95;
            game.mountains.push({
                x: Math.cos(a)*r,
                y: Math.sin(a)*r,
                width: 8+Math.random()*5,
                height: 5+Math.random()*5,
                depth: 8+Math.random()*5
            });
        }
    }
    
    spawnLevelEnemies();
}

function countEnemiesNearPosition(x, y, excludeIndex = -1) {
    let count = 0;
    for (let i = 0; i < game.enemies.length; i++) {
        if (i === excludeIndex) continue;
        const e = game.enemies[i];
        const dist = Math.sqrt((x - e.x)**2 + (y - e.y)**2);
        if (dist < ENEMY_CLUSTER_DISTANCE) {
            count++;
        }
    }
    return count;
}

function findSpreadOutPosition() {
    let bestX, bestY;
    let bestScore = -Infinity;
    
    for (let attempt = 0; attempt < 50; attempt++) {
        const a = Math.random() * Math.PI * 2;
        const r = FIELD_SIZE * (0.3 + Math.random() * 0.4);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        
        if (Math.sqrt(x*x + y*y) < 50) continue;
        if (checkCollision(x, y, 2)) continue;
        
        const nearbyCount = countEnemiesNearPosition(x, y);
        
        let minDistToEnemy = Infinity;
        for (const e of game.enemies) {
            const dist = Math.sqrt((x - e.x)**2 + (y - e.y)**2);
            minDistToEnemy = Math.min(minDistToEnemy, dist);
        }
        
        const score = minDistToEnemy - nearbyCount * 20;
        
        if (score > bestScore && nearbyCount < MAX_ENEMIES_IN_AREA) {
            bestScore = score;
            bestX = x;
            bestY = y;
        }
    }
    
    if (bestX === undefined) {
        const a = Math.random() * Math.PI * 2;
        const r = FIELD_SIZE * 0.6;
        bestX = Math.cos(a) * r;
        bestY = Math.sin(a) * r;
    }
    
    return { x: bestX, y: bestY };
}

function spawnLevelEnemies() {
    game.enemies = [];
    game.enemiesKilledThisLevel = 0;
    game.lastEnemyShootTime = {};
    
    const numEnemies = getEnemiesForLevel();
    
    for (let i = 0; i < numEnemies; i++) {
        const isSmart = game.currentLevel >= 2 && i < Math.ceil(numEnemies * 0.4);
        spawnEnemy(isSmart);
    }
}

function spawnEnemy(isSmart = false) {
    const pos = findSpreadOutPosition();
    const antennas = game.enhancedMode ? game.antennaCount : 0;
    
    game.enemies.push({
        x: pos.x, 
        y: pos.y,
        angle: Math.random() * Math.PI * 2,
        health: 1,
        isSmart: isSmart,
        antennaCount: antennas
    });
    game.lastEnemyShootTime[game.enemies.length - 1] = Date.now();
}

function spawnReplacementEnemy() {
    const isSmart = game.currentLevel >= 2 && Math.random() < 0.4;
    spawnEnemy(isSmart);
}

function spawnPowerUp() {
    const types = ['shield', 'beast'];
    const type = types[Math.floor(Math.random() * types.length)];
    
    let x, y;
    let attempts = 0;
    do {
        x = (Math.random()-0.5)*FIELD_SIZE*0.7;
        y = (Math.random()-0.5)*FIELD_SIZE*0.7;
        attempts++;
    } while ((Math.sqrt((x-game.player.x)**2 + (y-game.player.y)**2) < 20 || checkCollision(x, y, 2)) && attempts < 50);
    
    game.powerUps.push({
        x: x, y: y,
        type: type,
        rotation: 0
    });
}

function spawnUFO() {
    if (!game.enhancedMode || game.currentLevel < 2) return;
    
    const locations = [
        { x: 0, y: 0 },
        { x: FIELD_SIZE * 0.5, y: FIELD_SIZE * 0.5 },
        { x: -FIELD_SIZE * 0.5, y: FIELD_SIZE * 0.5 },
        { x: FIELD_SIZE * 0.5, y: -FIELD_SIZE * 0.5 },
        { x: -FIELD_SIZE * 0.5, y: -FIELD_SIZE * 0.5 }
    ];
    
    const loc = locations[Math.floor(Math.random() * locations.length)];
    game.ufos.push({
        x: loc.x,
        y: loc.y,
        spawnTime: Date.now()
    });
}

function spawnBonusUFO() {
    let x, y;
    let attempts = 0;
    do {
        x = (Math.random() - 0.5) * FIELD_SIZE * 0.8;
        y = (Math.random() - 0.5) * FIELD_SIZE * 0.8;
        attempts++;
    } while (checkCollision(x, y, 2) && attempts < 50);
    
    game.bonusUfos.push({
        x: x,
        y: y,
        baseHeight: 3 + Math.random() * 3,
        bouncePhase: Math.random() * Math.PI * 2,
        bounceSpeed: 0.003 + Math.random() * 0.002,
        spawnTime: Date.now()
    });
}

function activatePowerUp(type) {
    playPowerUpSound();
    
    if (game.activePowerUp === type && Date.now() < game.powerUpEndTime) {
        game.powerUpEndTime += POWERUP_DURATION;
        showCenterMessage(`${type.toUpperCase()} +${POWERUP_DURATION/1000}s!`, 1500);
    } else {
        if (game.activePowerUp && game.activePowerUp !== type) {
            deactivatePowerUp();
        }
        
        game.activePowerUp = type;
        game.powerUpEndTime = Date.now() + POWERUP_DURATION;
        
        if (type === 'shield') {
            game.player.invulnerable = true;
        }
    }
}

function deactivatePowerUp() {
    if (game.activePowerUp === 'shield') {
        game.player.invulnerable = false;
    }
    game.activePowerUp = null;
}

// ============================================================================
// BONUS ROUND SYSTEM (Enhanced Mode Only)
// ============================================================================

function shouldStartBonusRound() {
    return game.enhancedMode && game.currentLevel > 1 && game.currentLevel % 2 === 0;
}

function startBonusRound() {
    game.bonusRoundActive = true;
    game.bonusRoundStartTime = Date.now();
    game.bonusUfoKills = 0;
    game.bonusUfos = [];
    
    game.activePowerUp = 'beast';
    game.powerUpEndTime = Date.now() + BONUS_ROUND_DURATION;
    
    game.enemies = [];
    game.enemyShots = [];
    
    playBonusRoundSound();
    showCenterMessage("BONUS ROUND!", 3000);
    
    for (let i = 0; i < 15; i++) {
        setTimeout(() => {
            if (game.bonusRoundActive) {
                spawnBonusUFO();
            }
        }, i * 200);
    }
}

function endBonusRound() {
    game.bonusRoundActive = false;
    game.bonusRoundsCompleted++;
    game.antennaCount++;
    
    const livesEarned = Math.floor(game.bonusUfoKills / UFO_FOR_LIFE);
    if (livesEarned > 0) {
        game.player.lives += livesEarned;
        updateLivesDisplay();
        showCenterMessage(`+${livesEarned} LIVES!`, 2000);
    } else {
        showCenterMessage("BONUS ROUND COMPLETE!", 2000);
    }
    
    game.bonusUfos = [];
    deactivatePowerUp();
    
    setTimeout(() => {
        game.currentLevel++;
        document.getElementById('level').textContent = game.currentLevel;
        showCenterMessage(`LEVEL ${game.currentLevel}`, 2000);
        game.gameFrozen = true;
        setTimeout(() => {
            game.gameFrozen = false;
            spawnLevelEnemies();
        }, 2000);
    }, 2500);
}

// ============================================================================
// COLLISION AND UTILITY FUNCTIONS
// ============================================================================

function createExplosion(x, y) {
    if (!game.enhancedMode) return;
    
    triggerScreenShake(0.5);
    
    for (let i = 0; i < 20; i++) {
        const angle = (i / 20) * Math.PI * 2;
        const speed = 0.1 + Math.random() * 0.2;
        game.explosions.push({
            x: x, y: y, z: 1,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            vz: Math.random() * 0.3,
            life: 1.0,
            size: 0.3 + Math.random() * 0.5
        });
    }
}

function updateExplosions(dt) {
    for (let i = game.explosions.length - 1; i >= 0; i--) {
        const exp = game.explosions[i];
        exp.x += exp.vx * dt;
        exp.y += exp.vy * dt;
        exp.z += exp.vz * dt;
        exp.vz -= 0.001 * dt;
        exp.life -= 0.02 * dt;
        
        if (exp.life <= 0 || exp.z < 0) {
            game.explosions.splice(i, 1);
        }
    }
}

function checkCollision(x, y, r) {
    for (const o of game.obstacles) {
        if (Math.abs(x-o.x) < o.width/2+r && Math.abs(y-o.y) < o.depth/2+r) return true;
    }
    for (const m of game.mountains) {
        if (Math.abs(x-m.x) < m.width/2+r && Math.abs(y-m.y) < m.depth/2+r) return true;
    }
    return Math.abs(x) > FIELD_SIZE*0.95 || Math.abs(y) > FIELD_SIZE*0.95;
}

function checkCollisionWithBounce(x, y, r, oldX, oldY) {
    for (const o of game.obstacles) {
        if (Math.abs(x-o.x) < o.width/2+r && Math.abs(y-o.y) < o.depth/2+r) {
            const dx = x - o.x;
            const dy = y - o.y;
            return { hit: true, normalX: Math.sign(dx), normalY: Math.sign(dy), type: 'obstacle' };
        }
    }
    for (const m of game.mountains) {
        if (Math.abs(x-m.x) < m.width/2+r && Math.abs(y-m.y) < m.depth/2+r) {
            const dx = x - m.x;
            const dy = y - m.y;
            return { hit: true, normalX: Math.sign(dx), normalY: Math.sign(dy), type: 'mountain' };
        }
    }
    if (Math.abs(x) > FIELD_SIZE*0.95) {
        return { hit: true, normalX: -Math.sign(x), normalY: 0, type: 'boundary' };
    }
    if (Math.abs(y) > FIELD_SIZE*0.95) {
        return { hit: true, normalX: 0, normalY: -Math.sign(y), type: 'boundary' };
    }
    return { hit: false };
}

function findNearestObstacle(x, y) {
    let nearest = null;
    let minDist = Infinity;
    for (const o of game.obstacles) {
        const dist = Math.sqrt((x-o.x)**2 + (y-o.y)**2);
        if (dist < minDist) {
            minDist = dist;
            nearest = o;
        }
    }
    return nearest;
}

function calculateDamage(enemy) {
    const baseDamage = enemy.isSmart ? ORANGE_TANK_BASE_DAMAGE : RED_TANK_BASE_DAMAGE;
    const antennaDamage = (enemy.antennaCount || 0) * ANTENNA_DAMAGE_BONUS;
    return baseDamage + antennaDamage;
}

// Find nearest enemy for AI targeting
function findNearestEnemy(x, y) {
    let nearest = null;
    let minDist = Infinity;
    for (const e of game.enemies) {
        const dist = Math.sqrt((x - e.x)**2 + (y - e.y)**2);
        if (dist < minDist) {
            minDist = dist;
            nearest = e;
        }
    }
    return { enemy: nearest, dist: minDist };
}

// ============================================================================
// TEAM SCORE SYSTEM
// ============================================================================

function addTeamScore(points) {
    game.teamScore += points;
    updateTeamScoreDisplay();
    
    // Check for team-based level up
    if (game.teamScore >= game.teamScoreForNextLevel) {
        game.teamScoreForNextLevel += TEAM_SCORE_PER_LEVEL + game.currentLevel * 5;
        showCenterMessage("TEAM LEVEL UP!", 2000);
        playVictorySound();
        
        // Bonus for team level up
        game.player.lives++;
        game.player2.lives++;
        updateLivesDisplay();
    }
}

// ============================================================================
// GAME UPDATE FUNCTIONS
// ============================================================================

function updateScreenShake(dt) {
    if (game.screenShake > 0) {
        game.screenShakeX = (Math.random() - 0.5) * game.screenShake * 2;
        game.screenShakeY = (Math.random() - 0.5) * game.screenShake * 2;
        game.screenShake *= 0.9;
        if (game.screenShake < 0.01) {
            game.screenShake = 0;
            game.screenShakeX = 0;
            game.screenShakeY = 0;
        }
    }
}

function updatePlayer(dt) {
    if (game.gameFrozen) return;
    
    const p = game.player;
    
    if (p.invulnerable && p.invulnerableUntil > 0 && Date.now() > p.invulnerableUntil) {
        if (game.activePowerUp !== 'shield') {
            p.invulnerable = false;
        }
        p.invulnerableUntil = 0;
    }
    
    const oldX = p.x;
    const oldY = p.y;
    
    let turnAmount = 0;
    if (game.keys['ArrowLeft']) turnAmount = TANK_TURN_SPEED * dt;
    if (game.keys['ArrowRight']) turnAmount = -TANK_TURN_SPEED * dt;
    
    if (turnAmount !== 0) {
        p.angle += turnAmount;
        if (Math.abs(p.velocity) > TANK_MAX_SPEED * 0.3) {
            p.lateralVelocity += turnAmount * p.velocity * TANK_SLIDE_FACTOR;
        }
    }
    
    if (game.keys['ArrowUp']) {
        p.targetVelocity = TANK_MAX_SPEED;
        p.tilt = Math.min(p.tilt + 0.001 * dt, 0.1);
    } else if (game.keys['ArrowDown']) {
        p.targetVelocity = -TANK_MAX_SPEED * 0.7;
        p.tilt = Math.max(p.tilt - 0.001 * dt, -0.1);
    } else {
        p.targetVelocity = 0;
        p.tilt *= 0.95;
    }
    
    if (game.keys['ArrowUp'] || game.keys['ArrowDown']) {
        if (p.velocity < p.targetVelocity) {
            p.velocity = Math.min(p.velocity + TANK_ACCELERATION * dt, p.targetVelocity);
        } else if (p.velocity > p.targetVelocity) {
            p.velocity = Math.max(p.velocity - TANK_DECELERATION * dt, p.targetVelocity);
        }
    } else {
        if (Math.abs(p.velocity) > 0.0001) {
            const frictionForce = TANK_FRICTION * dt;
            if (p.velocity > 0) {
                p.velocity = Math.max(0, p.velocity - frictionForce - TANK_DECELERATION * dt * 0.5);
            } else {
                p.velocity = Math.min(0, p.velocity + frictionForce + TANK_DECELERATION * dt * 0.5);
            }
        } else {
            p.velocity = 0;
        }
    }
    
    p.lateralVelocity *= 0.95;
    if (Math.abs(p.lateralVelocity) < 0.0001) p.lateralVelocity = 0;
    
    p.recoil *= 0.9;
    if (Math.abs(p.recoil) < 0.0001) p.recoil = 0;
    
    const forwardX = Math.sin(p.angle) * (p.velocity - p.recoil);
    const forwardY = Math.cos(p.angle) * (p.velocity - p.recoil);
    const lateralX = Math.cos(p.angle) * p.lateralVelocity;
    const lateralY = -Math.sin(p.angle) * p.lateralVelocity;
    
    const totalVx = (forwardX + lateralX) * dt;
    const totalVy = (forwardY + lateralY) * dt;
    
    if (Math.abs(totalVx) > 0.0001 || Math.abs(totalVy) > 0.0001) {
        const nx = p.x + totalVx;
        const ny = p.y + totalVy;
        
        const collision = checkCollisionWithBounce(nx, ny, 1.5, oldX, oldY);
        
        if (!collision.hit) {
            let ok = true;
            for (const e of game.enemies) {
                if (Math.sqrt((nx-e.x)**2 + (ny-e.y)**2) < 3) { 
                    ok = false;
                    p.velocity *= -COLLISION_BOUNCE;
                    break; 
                }
            }
            // Don't collide with player 2
            if (ok && Math.sqrt((nx-game.player2.x)**2 + (ny-game.player2.y)**2) < 4) {
                ok = false;
                p.velocity *= -COLLISION_BOUNCE * 0.5;
            }
            if (ok) { p.x = nx; p.y = ny; }
        } else {
            p.velocity *= -COLLISION_BOUNCE;
            p.lateralVelocity *= -COLLISION_BOUNCE * 0.5;
            triggerScreenShake(0.2);
        }
    }
    
    // Shooting
    const now = Date.now();
    if (game.activePowerUp === 'beast' || game.bonusRoundActive) {
        if (game.keys[' '] && now - game.lastRapidFire > RAPID_FIRE_INTERVAL) {
            game.playerShots.push({ 
                x: p.x, y: p.y, 
                vx: Math.sin(p.angle) * RAPID_FIRE_SPEED, 
                vy: Math.cos(p.angle) * RAPID_FIRE_SPEED,
                height: 1,
                vHeight: 0.001,
                owner: 1
            });
            game.lastRapidFire = now;
            playShootSound();
            p.recoil += RECOIL_FORCE * 0.5;
        }
    } else {
        if (game.keys[' '] && p.canShoot && !game.playerShot) {
            game.playerShot = { 
                x: p.x, y: p.y, 
                vx: Math.sin(p.angle) * SHOT_SPEED, 
                vy: Math.cos(p.angle) * SHOT_SPEED,
                height: 1,
                vHeight: 0.002,
                owner: 1
            };
            p.canShoot = false;
            playShootSound();
            p.recoil += RECOIL_FORCE;
            triggerScreenShake(0.15);
        }
        if (!game.keys[' ']) p.canShoot = true;
    }
    
    // Power-up collision
    for (let i = game.powerUps.length-1; i >= 0; i--) {
        const pu = game.powerUps[i];
        if (Math.sqrt((p.x-pu.x)**2 + (p.y-pu.y)**2) < 3) {
            activatePowerUp(pu.type);
            game.powerUps.splice(i, 1);
        }
    }
    
    if (!game.bonusRoundActive && game.activePowerUp && Date.now() >= game.powerUpEndTime) {
        deactivatePowerUp();
    }
}

// ============================================================================
// PLAYER 2 UPDATE (AI + Human Control)
// ============================================================================

function updatePlayer2(dt) {
    if (game.gameFrozen) return;
    
    const p2 = game.player2;
    const now = Date.now();
    
    // Check if player 2 is completely dead and needs respawn
    if (p2.dead) {
        // Check if it's time to auto-respawn
        if (p2.respawnTime > 0 && now >= p2.respawnTime) {
            // Respawn player 2!
            p2.dead = false;
            p2.lives = 5; // Respawn with 5 lives
            p2.health = 100;
            p2.x = game.player.x + 10;
            p2.y = game.player.y + 10;
            p2.angle = game.player.angle;
            p2.velocity = 0;
            p2.lateralVelocity = 0;
            p2.tilt = 0;
            p2.recoil = 0;
            p2.invulnerable = true;
            p2.invulnerableUntil = now + SPAWN_INVULNERABILITY;
            p2.respawnTime = 0;
            showCenterMessage("ALLY REVIVED!", 2000);
            playPowerUpSound();
        }
        return; // Still dead, waiting for respawn
    }
    
    // Check if player 2 has no lives left
    if (p2.lives <= 0) {
        if (!p2.dead) {
            // Just died - set up respawn timer
            p2.dead = true;
            p2.respawnTime = now + P2_RESPAWN_DELAY;
            showCenterMessage("ALLY DOWN! Reviving in 10s...", 2000);
        }
        return;
    }
    
    // Check spawn invulnerability expiry
    if (p2.invulnerable && p2.invulnerableUntil > 0 && Date.now() > p2.invulnerableUntil) {
        p2.invulnerable = false;
        p2.invulnerableUntil = 0;
    }
    
    // Check if should switch back to AI (15 seconds idle)
    if (game.player2ControlMode === "human" && now - game.player2LastInputTime > P2_AI_IDLE_TIMEOUT) {
        game.player2ControlMode = "AI";
        showCenterMessage("ALLY: AI MODE", 1500);
    }
    
    const oldX = p2.x;
    const oldY = p2.y;
    
    // Determine control mode
    if (game.player2ControlMode === "human") {
        updatePlayer2Human(dt, p2);
    } else {
        updatePlayer2AI(dt, p2);
    }
    
    // Physics (same for both modes)
    p2.lateralVelocity *= 0.95;
    if (Math.abs(p2.lateralVelocity) < 0.0001) p2.lateralVelocity = 0;
    
    p2.recoil *= 0.9;
    if (Math.abs(p2.recoil) < 0.0001) p2.recoil = 0;
    
    // Movement
    const forwardX = Math.sin(p2.angle) * (p2.velocity - p2.recoil);
    const forwardY = Math.cos(p2.angle) * (p2.velocity - p2.recoil);
    const lateralX = Math.cos(p2.angle) * p2.lateralVelocity;
    const lateralY = -Math.sin(p2.angle) * p2.lateralVelocity;
    
    const totalVx = (forwardX + lateralX) * dt;
    const totalVy = (forwardY + lateralY) * dt;
    
    if (Math.abs(totalVx) > 0.0001 || Math.abs(totalVy) > 0.0001) {
        const nx = p2.x + totalVx;
        const ny = p2.y + totalVy;
        
        const collision = checkCollisionWithBounce(nx, ny, 1.5, oldX, oldY);
        
        if (!collision.hit) {
            let ok = true;
            for (const e of game.enemies) {
                if (Math.sqrt((nx-e.x)**2 + (ny-e.y)**2) < 3) { 
                    ok = false;
                    p2.velocity *= -COLLISION_BOUNCE;
                    break; 
                }
            }
            // Don't collide with player 1
            if (ok && Math.sqrt((nx-game.player.x)**2 + (ny-game.player.y)**2) < 4) {
                ok = false;
                p2.velocity *= -COLLISION_BOUNCE * 0.5;
            }
            if (ok) { p2.x = nx; p2.y = ny; }
        } else {
            p2.velocity *= -COLLISION_BOUNCE;
            p2.lateralVelocity *= -COLLISION_BOUNCE * 0.5;
        }
    }
}

function updatePlayer2Human(dt, p2) {
    // Human control with WASD
    let turnAmount = 0;
    if (game.keys['a'] || game.keys['A']) turnAmount = TANK_TURN_SPEED * dt;
    if (game.keys['d'] || game.keys['D']) turnAmount = -TANK_TURN_SPEED * dt;
    
    if (turnAmount !== 0) {
        p2.angle += turnAmount;
        if (Math.abs(p2.velocity) > TANK_MAX_SPEED * 0.3) {
            p2.lateralVelocity += turnAmount * p2.velocity * TANK_SLIDE_FACTOR;
        }
    }
    
    if (game.keys['w'] || game.keys['W']) {
        p2.targetVelocity = TANK_MAX_SPEED;
        p2.tilt = Math.min(p2.tilt + 0.001 * dt, 0.1);
    } else if (game.keys['s'] || game.keys['S']) {
        p2.targetVelocity = -TANK_MAX_SPEED * 0.7;
        p2.tilt = Math.max(p2.tilt - 0.001 * dt, -0.1);
    } else {
        p2.targetVelocity = 0;
        p2.tilt *= 0.95;
    }
    
    // Velocity physics
    if (game.keys['w'] || game.keys['W'] || game.keys['s'] || game.keys['S']) {
        if (p2.velocity < p2.targetVelocity) {
            p2.velocity = Math.min(p2.velocity + TANK_ACCELERATION * dt, p2.targetVelocity);
        } else if (p2.velocity > p2.targetVelocity) {
            p2.velocity = Math.max(p2.velocity - TANK_DECELERATION * dt, p2.targetVelocity);
        }
    } else {
        if (Math.abs(p2.velocity) > 0.0001) {
            const frictionForce = TANK_FRICTION * dt;
            if (p2.velocity > 0) {
                p2.velocity = Math.max(0, p2.velocity - frictionForce - TANK_DECELERATION * dt * 0.5);
            } else {
                p2.velocity = Math.min(0, p2.velocity + frictionForce + TANK_DECELERATION * dt * 0.5);
            }
        } else {
            p2.velocity = 0;
        }
    }
    
    // Shooting with F key
    const now = Date.now();
    if (game.keys['f'] || game.keys['F']) {
        if (game.activePowerUp === 'beast' || game.bonusRoundActive) {
            if (now - game.lastRapidFireP2 > RAPID_FIRE_INTERVAL) {
                game.player2Shots.push({ 
                    x: p2.x, y: p2.y, 
                    vx: Math.sin(p2.angle) * RAPID_FIRE_SPEED, 
                    vy: Math.cos(p2.angle) * RAPID_FIRE_SPEED,
                    height: 1,
                    vHeight: 0.001,
                    owner: 2
                });
                game.lastRapidFireP2 = now;
                playShootSound();
                p2.recoil += RECOIL_FORCE * 0.5;
            }
        } else {
            if (p2.canShoot && !game.player2Shot) {
                game.player2Shot = { 
                    x: p2.x, y: p2.y, 
                    vx: Math.sin(p2.angle) * SHOT_SPEED, 
                    vy: Math.cos(p2.angle) * SHOT_SPEED,
                    height: 1,
                    vHeight: 0.002,
                    owner: 2
                };
                p2.canShoot = false;
                playShootSound();
                p2.recoil += RECOIL_FORCE;
            }
        }
    }
    if (!game.keys['f'] && !game.keys['F']) p2.canShoot = true;
}

function updatePlayer2AI(dt, p2) {
    const now = Date.now();
    
    // PRIORITY 1: Evade incoming enemy shots
    let evading = false;
    let evadeAngle = 0;
    
    for (const shot of game.enemyShots) {
        const distToShot = Math.sqrt((shot.x - p2.x)**2 + (shot.y - p2.y)**2);
        
        if (distToShot < P2_EVADE_DISTANCE) {
            // Check if shot is heading towards us
            const shotAngle = Math.atan2(shot.vx, shot.vy);
            const angleToUs = Math.atan2(p2.x - shot.x, p2.y - shot.y);
            let angleDiff = Math.abs(shotAngle - angleToUs);
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            
            if (Math.abs(angleDiff) < 0.5) { // Shot is heading our way
                evading = true;
                // Dodge perpendicular to shot direction
                evadeAngle = shotAngle + Math.PI / 2;
                if (Math.random() > 0.5) evadeAngle += Math.PI; // Random left or right
                break;
            }
        }
    }
    
    if (evading) {
        // Evade! Turn perpendicular and move fast
        let angleDiff = evadeAngle - p2.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        p2.angle += Math.sign(angleDiff) * ENEMY_TURN_SPEED * dt * 3; // Turn fast!
        p2.targetVelocity = TANK_MAX_SPEED; // Move fast!
        p2.tilt = 0.1;
        
        // Apply velocity and return early
        if (p2.velocity < p2.targetVelocity) {
            p2.velocity = Math.min(p2.velocity + TANK_ACCELERATION * dt * 2, p2.targetVelocity);
        }
        return; // Skip normal AI when evading
    }
    
    // PRIORITY 2: Find nearest enemy and engage
    const { enemy: nearestEnemy, dist: distToEnemy } = findNearestEnemy(p2.x, p2.y);
    
    // AI State machine (similar to red enemy tank behavior)
    if (nearestEnemy) {
        const dx = nearestEnemy.x - p2.x;
        const dy = nearestEnemy.y - p2.y;
        const targetAngle = Math.atan2(dx, dy);
        
        // Turn towards enemy
        let angleDiff = targetAngle - p2.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        if (Math.abs(angleDiff) > 0.1) {
            p2.angle += Math.sign(angleDiff) * ENEMY_TURN_SPEED * dt * 1.5;
        }
        
        // Move towards enemy if far, away if too close
        if (distToEnemy > 30) {
            p2.targetVelocity = TANK_MAX_SPEED * P2_AI_SPEED_MULT;
            p2.tilt = Math.min(p2.tilt + 0.001 * dt, 0.1);
        } else if (distToEnemy < 15) {
            p2.targetVelocity = -TANK_MAX_SPEED * P2_AI_SPEED_MULT * 0.5;
            p2.tilt = Math.max(p2.tilt - 0.001 * dt, -0.1);
        } else {
            p2.targetVelocity = TANK_MAX_SPEED * P2_AI_SPEED_MULT * 0.3;
            p2.tilt *= 0.95;
        }
        
        // Shoot at enemy if facing them and in range
        if (Math.abs(angleDiff) < 0.3 && distToEnemy < 60 && now - p2.lastAIShoot > P2_AI_SHOOT_INTERVAL) {
            if (!game.player2Shot) {
                game.player2Shot = { 
                    x: p2.x, y: p2.y, 
                    vx: Math.sin(p2.angle) * SHOT_SPEED, 
                    vy: Math.cos(p2.angle) * SHOT_SPEED,
                    height: 1,
                    vHeight: 0.002,
                    owner: 2
                };
                p2.lastAIShoot = now;
                playShootSound();
                p2.recoil += RECOIL_FORCE;
            }
        }
    } else {
        // Wander randomly if no enemies
        if (Math.random() < P2_AI_TURN_CHANCE) {
            p2.aiTargetAngle = Math.random() * Math.PI * 2;
        }
        
        let angleDiff = p2.aiTargetAngle - p2.angle;
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
        
        if (Math.abs(angleDiff) > 0.1) {
            p2.angle += Math.sign(angleDiff) * ENEMY_TURN_SPEED * dt;
        }
        
        p2.targetVelocity = TANK_MAX_SPEED * P2_AI_SPEED_MULT * 0.5;
        p2.tilt *= 0.95;
    }
    
    // Apply velocity
    if (p2.velocity < p2.targetVelocity) {
        p2.velocity = Math.min(p2.velocity + TANK_ACCELERATION * dt, p2.targetVelocity);
    } else if (p2.velocity > p2.targetVelocity) {
        p2.velocity = Math.max(p2.velocity - TANK_DECELERATION * dt, p2.targetVelocity);
    }
}

function handlePlayer2Death() {
    game.player2.lives = Math.max(0, game.player2.lives - 1);
    game.player2.health = 100;
    
    if (game.player2.lives <= 0) {
        // Don't show message here - updatePlayer2 will handle the respawn logic
        return;
    }
    
    // Respawn player 2 near player 1
    game.player2.x = game.player.x + 10;
    game.player2.y = game.player.y + 10;
    game.player2.angle = game.player.angle;
    game.player2.velocity = 0;
    game.player2.lateralVelocity = 0;
    game.player2.tilt = 0;
    game.player2.recoil = 0;
    
    // Give invulnerability
    game.player2.invulnerable = true;
    game.player2.invulnerableUntil = Date.now() + SPAWN_INVULNERABILITY;
    
    if (game.enhancedMode) {
        showCenterMessage(`ALLY HIT! (${game.player2.lives} lives left)`, 1500);
    }
}

function updateEnemies(dt) {
    if (game.gameFrozen || game.bonusRoundActive) return;
    
    const now = Date.now();
    let hasCloseEnemies = false;
    const followChance = getEnemyFollowChance();
    
    for (let i = game.enemies.length-1; i >= 0; i--) {
        const e = game.enemies[i];
        
        // Find nearest player (target closest one)
        const dist1 = Math.sqrt((game.player.x - e.x)**2 + (game.player.y - e.y)**2);
        const dist2 = game.player2.lives > 0 ? Math.sqrt((game.player2.x - e.x)**2 + (game.player2.y - e.y)**2) : Infinity;
        
        let targetX, targetY, distToTarget;
        if (dist1 <= dist2) {
            targetX = game.player.x;
            targetY = game.player.y;
            distToTarget = dist1;
        } else {
            targetX = game.player2.x;
            targetY = game.player2.y;
            distToTarget = dist2;
        }
        
        const dx = targetX - e.x;
        const dy = targetY - e.y;
        const ta = Math.atan2(dx, dy);
        
        if (distToTarget < 30) hasCloseEnemies = true;
        
        const nearbyCount = countEnemiesNearPosition(e.x, e.y, i);
        
        if (nearbyCount >= MAX_ENEMIES_IN_AREA) {
            let avgX = 0, avgY = 0, count = 0;
            for (let j = 0; j < game.enemies.length; j++) {
                if (i !== j) {
                    const other = game.enemies[j];
                    const dist = Math.sqrt((e.x - other.x)**2 + (e.y - other.y)**2);
                    if (dist < ENEMY_CLUSTER_DISTANCE) {
                        avgX += other.x;
                        avgY += other.y;
                        count++;
                    }
                }
            }
            if (count > 0) {
                avgX /= count;
                avgY /= count;
                const awayAngle = Math.atan2(e.x - avgX, e.y - avgY);
                let ad = awayAngle - e.angle;
                while (ad > Math.PI) ad -= Math.PI*2;
                while (ad < -Math.PI) ad += Math.PI*2;
                if (Math.abs(ad) > 0.1) e.angle += Math.sign(ad)*ENEMY_TURN_SPEED*dt*2;
            }
        } else if (distToTarget <= ENEMY_MIN_DISTANCE) {
            let ad = ta - e.angle + Math.PI;
            while (ad > Math.PI) ad -= Math.PI*2;
            while (ad < -Math.PI) ad += Math.PI*2;
            if (Math.abs(ad) > 0.1) e.angle += Math.sign(ad)*ENEMY_TURN_SPEED*dt;
        } else {
            if (e.isSmart) {
                if (distToTarget > 15) {
                    const obstacle = findNearestObstacle(e.x, e.y);
                    if (obstacle && Math.random() < 0.7) {
                        const obstAngle = Math.atan2(obstacle.x - e.x, obstacle.y - e.y);
                        let ad = obstAngle - e.angle;
                        while (ad > Math.PI) ad -= Math.PI*2;
                        while (ad < -Math.PI) ad += Math.PI*2;
                        if (Math.abs(ad) > 0.1) e.angle += Math.sign(ad)*ENEMY_TURN_SPEED*dt;
                    } else {
                        let ad = ta - e.angle;
                        while (ad > Math.PI) ad -= Math.PI*2;
                        while (ad < -Math.PI) ad += Math.PI*2;
                        if (Math.abs(ad) > 0.1) e.angle += Math.sign(ad)*ENEMY_TURN_SPEED*dt;
                    }
                }
            } else {
                if (Math.random() < followChance) {
                    let ad = ta - e.angle;
                    while (ad > Math.PI) ad -= Math.PI*2;
                    while (ad < -Math.PI) ad += Math.PI*2;
                    if (Math.abs(ad) > 0.1) e.angle += Math.sign(ad)*ENEMY_TURN_SPEED*dt;
                } else if (Math.random() < 0.05) {
                    e.angle += (Math.random()-0.5)*ENEMY_TURN_SPEED*dt*2;
                }
            }
        }
        
        const levelSpeedMult = 1 + (game.currentLevel - 1) * 0.1;
        const nx = e.x + Math.sin(e.angle)*ENEMY_SPEED*levelSpeedMult*dt;
        const ny = e.y + Math.cos(e.angle)*ENEMY_SPEED*levelSpeedMult*dt;
        let ok = !checkCollision(nx, ny, 1.5);
        
        if (ok) {
            for (let j = 0; j < game.enemies.length; j++) {
                if (i !== j && Math.sqrt((nx-game.enemies[j].x)**2 + (ny-game.enemies[j].y)**2) < 4) {
                    ok = false; break;
                }
            }
            const newDistToTarget = Math.sqrt((nx-targetX)**2 + (ny-targetY)**2);
            if (newDistToTarget < ENEMY_MIN_DISTANCE) ok = false;
        }
        
        if (ok) { e.x = nx; e.y = ny; }
        
        const levelShootMult = Math.max(0.5, 1 - (game.currentLevel - 1) * 0.1);
        const shootInterval = (e.isSmart ? ENEMY_SHOOT_INTERVAL * 0.7 : ENEMY_SHOOT_INTERVAL) * levelShootMult;
        if (!game.lastEnemyShootTime[i]) game.lastEnemyShootTime[i] = now;
        
        const inRange = !e.isSmart || distToTarget < 40;
        if (inRange && now - game.lastEnemyShootTime[i] > shootInterval) {
            const sa = Math.atan2(dx, dy);
            game.enemyShots.push({ 
                x: e.x, y: e.y, 
                vx: Math.sin(sa)*SHOT_SPEED, 
                vy: Math.cos(sa)*SHOT_SPEED,
                height: 1,
                vHeight: 0.001,
                fromEnemy: e
            });
            game.lastEnemyShootTime[i] = now;
            playShootSound();
        }
    }
    
    if (hasCloseEnemies && game.enhancedMode && Math.random() < 0.05) {
        playRadarBeep();
    }
}

function getDestructionMessage() {
    if (!game.enhancedMode) return null;
    const msgs = ["NUKED!", "DESTROYED!", "SUPERB!", "BOOM!", "WRECKED!"];
    return msgs[Math.floor(Math.random() * msgs.length)];
}

function handlePlayerDeath() {
    game.player.lives = Math.max(0, game.player.lives - 1);
    game.player.health = 100;
    updateLivesDisplay();
    updateHealthDisplay();
    
    if (game.player.lives <= 0) {
        showCenterMessage("GAME OVER", 5000);
        setTimeout(() => {
            resetGameState();
        }, 5000);
        return;
    }
    
    game.player.x = 0;
    game.player.y = 0;
    game.player.angle = 0;
    game.player.velocity = 0;
    game.player.lateralVelocity = 0;
    game.player.tilt = 0;
    game.player.recoil = 0;
    
    game.player.invulnerable = true;
    game.player.invulnerableUntil = Date.now() + SPAWN_INVULNERABILITY;
    
    if (game.enhancedMode) {
        showDeathEffect();
        game.gameFrozen = true;
        playExplosionSound();
        triggerScreenShake(1.0);
        
        setTimeout(() => {
            showCenterMessage("GO!", 2000);
            setTimeout(() => {
                game.gameFrozen = false;
            }, 2000);
        }, 2000);
    }
}

function nextLevel() {
    game.currentLevel++;
    game.enemiesKilledThisLevel = 0;
    document.getElementById('level').textContent = game.currentLevel;
    
    if (shouldStartBonusRound()) {
        game.gameFrozen = true;
        setTimeout(() => {
            game.gameFrozen = false;
            startBonusRound();
        }, 1000);
        return;
    }
    
    if (game.enhancedMode) {
        showCenterMessage(`LEVEL ${game.currentLevel}`, 2000);
        game.gameFrozen = true;
        setTimeout(() => {
            game.gameFrozen = false;
            spawnLevelEnemies();
        }, 2000);
    } else {
        spawnLevelEnemies();
    }
}

function updateShots(dt) {
    if (game.gameFrozen) return;
    
    // Player 1 normal shot
    if (game.playerShot) {
        game.playerShot.x += game.playerShot.vx * dt;
        game.playerShot.y += game.playerShot.vy * dt;
        game.playerShot.vHeight -= SHOT_GRAVITY * dt;
        game.playerShot.height += game.playerShot.vHeight * dt;
        
        if (game.playerShot.height <= 0) {
            game.playerShot = null;
        } else if (Math.abs(game.playerShot.x) > FIELD_SIZE || Math.abs(game.playerShot.y) > FIELD_SIZE) {
            game.playerShot = null;
        } else if (checkCollision(game.playerShot.x, game.playerShot.y, 0.3)) {
            game.playerShot = null;
        } else {
            if (checkShotEnemyCollision(game.playerShot, 1)) {
                game.playerShot = null;
            }
        }
    }
    
    // Player 1 rapid fire shots
    for (let i = game.playerShots.length-1; i >= 0; i--) {
        const shot = game.playerShots[i];
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.vHeight -= SHOT_GRAVITY * dt;
        shot.height += shot.vHeight * dt;
        
        if (shot.height <= 0) {
            game.playerShots.splice(i, 1);
        } else if (Math.abs(shot.x) > FIELD_SIZE || Math.abs(shot.y) > FIELD_SIZE) {
            game.playerShots.splice(i, 1);
        } else if (checkCollision(shot.x, shot.y, 0.3)) {
            game.playerShots.splice(i, 1);
        } else {
            if (checkShotEnemyCollision(shot, 1)) {
                game.playerShots.splice(i, 1);
            }
        }
    }
    
    // Player 2 normal shot
    if (game.player2Shot) {
        game.player2Shot.x += game.player2Shot.vx * dt;
        game.player2Shot.y += game.player2Shot.vy * dt;
        game.player2Shot.vHeight -= SHOT_GRAVITY * dt;
        game.player2Shot.height += game.player2Shot.vHeight * dt;
        
        if (game.player2Shot.height <= 0) {
            game.player2Shot = null;
        } else if (Math.abs(game.player2Shot.x) > FIELD_SIZE || Math.abs(game.player2Shot.y) > FIELD_SIZE) {
            game.player2Shot = null;
        } else if (checkCollision(game.player2Shot.x, game.player2Shot.y, 0.3)) {
            game.player2Shot = null;
        } else {
            if (checkShotEnemyCollision(game.player2Shot, 2)) {
                game.player2Shot = null;
            }
        }
    }
    
    // Player 2 rapid fire shots
    for (let i = game.player2Shots.length-1; i >= 0; i--) {
        const shot = game.player2Shots[i];
        shot.x += shot.vx * dt;
        shot.y += shot.vy * dt;
        shot.vHeight -= SHOT_GRAVITY * dt;
        shot.height += shot.vHeight * dt;
        
        if (shot.height <= 0) {
            game.player2Shots.splice(i, 1);
        } else if (Math.abs(shot.x) > FIELD_SIZE || Math.abs(shot.y) > FIELD_SIZE) {
            game.player2Shots.splice(i, 1);
        } else if (checkCollision(shot.x, shot.y, 0.3)) {
            game.player2Shots.splice(i, 1);
        } else {
            if (checkShotEnemyCollision(shot, 2)) {
                game.player2Shots.splice(i, 1);
            }
        }
    }
    
    // Enemy shots - can hit both players
    if (!game.bonusRoundActive) {
        for (let i = game.enemyShots.length-1; i >= 0; i--) {
            const s = game.enemyShots[i];
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vHeight -= SHOT_GRAVITY * dt;
            s.height += s.vHeight * dt;
            
            if (s.height <= 0) {
                game.enemyShots.splice(i, 1);
            } else if (Math.abs(s.x) > FIELD_SIZE || Math.abs(s.y) > FIELD_SIZE) {
                game.enemyShots.splice(i, 1);
            } else if (checkCollision(s.x, s.y, 0.3)) {
                game.enemyShots.splice(i, 1);
            } else {
                // Check hit on Player 1
                if (!game.player.invulnerable) {
                    if (Math.sqrt((s.x-game.player.x)**2 + (s.y-game.player.y)**2) < 2) {
                        game.enemyShots.splice(i, 1);
                        
                        let damage = RED_TANK_BASE_DAMAGE;
                        if (s.fromEnemy) {
                            damage = calculateDamage(s.fromEnemy);
                        }
                        
                        game.player.health = Math.max(0, game.player.health - damage);
                        updateHealthDisplay();
                        triggerScreenShake(0.3);
                        
                        if (game.player.health <= 0) {
                            handlePlayerDeath();
                        }
                        continue;
                    }
                }
                
                // Check hit on Player 2
                if (game.player2.lives > 0 && !game.player2.invulnerable) {
                    if (Math.sqrt((s.x-game.player2.x)**2 + (s.y-game.player2.y)**2) < 2) {
                        game.enemyShots.splice(i, 1);
                        
                        let damage = RED_TANK_BASE_DAMAGE;
                        if (s.fromEnemy) {
                            damage = calculateDamage(s.fromEnemy);
                        }
                        
                        game.player2.health = Math.max(0, game.player2.health - damage);
                        
                        if (game.player2.health <= 0) {
                            handlePlayer2Death();
                        }
                        continue;
                    }
                }
            }
        }
    }
}

function checkShotEnemyCollision(shot, ownerPlayer) {
    if (!game.bonusRoundActive) {
        for (let i = game.enemies.length-1; i >= 0; i--) {
            const e = game.enemies[i];
            if (Math.sqrt((shot.x-e.x)**2 + (shot.y-e.y)**2) < 2) {
                if (game.enhancedMode) {
                    createExplosion(e.x, e.y);
                    playExplosionSound();
                    playVictorySound();
                    const msg = getDestructionMessage();
                    if (msg) showCenterMessage(msg, 1000);
                }
                
                game.enemies.splice(i, 1);
                delete game.lastEnemyShootTime[i];
                
                // Update scores
                game.score++;
                game.teamScore++;
                game.enemiesKilledThisLevel++;
                document.getElementById('score').textContent = game.score;
                
                // Add team score
                addTeamScore(1);
                
                const targetKills = getEnemiesForLevel();
                if (game.enemiesKilledThisLevel >= targetKills) {
                    nextLevel();
                } else {
                    setTimeout(() => {
                        if (!game.bonusRoundActive && !game.gameFrozen) {
                            spawnReplacementEnemy();
                        }
                    }, 1000);
                }
                return true;
            }
        }
    }
    
    if (game.enhancedMode) {
        for (let i = game.ufos.length-1; i >= 0; i--) {
            const ufo = game.ufos[i];
            if (Math.sqrt((shot.x-ufo.x)**2 + (shot.y-ufo.y)**2) < 3) {
                game.ufos.splice(i, 1);
                game.ufoKills++;
                playExplosionSound();
                addTeamScore(2);
                
                if (game.ufoKills >= 3) {
                    game.player.lives++;
                    game.ufoKills = 0;
                    updateLivesDisplay();
                    showCenterMessage("+1 LIFE!", 2000);
                }
                return true;
            }
        }
    }
    
    for (let i = game.bonusUfos.length-1; i >= 0; i--) {
        const ufo = game.bonusUfos[i];
        const dist2D = Math.sqrt((shot.x-ufo.x)**2 + (shot.y-ufo.y)**2);
        if (dist2D < 3) {
            game.bonusUfos.splice(i, 1);
            game.bonusUfoKills++;
            createExplosion(ufo.x, ufo.y);
            playExplosionSound();
            addTeamScore(1);
            
            if (game.bonusUfoKills % UFO_FOR_LIFE === 0) {
                showCenterMessage(`${game.bonusUfoKills} UFOs! +1 LIFE!`, 1500);
            }
            return true;
        }
    }
    
    return false;
}

function updateUFOs(dt) {
    if (!game.enhancedMode || game.currentLevel < 2) return;
    
    const now = Date.now();
    
    if (!game.bonusRoundActive) {
        if (now - game.lastUFOSpawn > UFO_SPAWN_INTERVAL) {
            spawnUFO();
            game.lastUFOSpawn = now;
        }
        
        for (let i = game.ufos.length-1; i >= 0; i--) {
            if (now - game.ufos[i].spawnTime > UFO_DURATION) {
                game.ufos.splice(i, 1);
            }
        }
    }
}

function updateBonusRound(dt) {
    if (!game.bonusRoundActive) return;
    
    const now = Date.now();
    const elapsed = now - game.bonusRoundStartTime;
    
    if (elapsed >= BONUS_ROUND_DURATION) {
        endBonusRound();
        return;
    }
    
    if (now - game.lastBonusUfoSpawn > 500 && game.bonusUfos.length < 30) {
        spawnBonusUFO();
        game.lastBonusUfoSpawn = now;
    }
    
    for (const ufo of game.bonusUfos) {
        ufo.bouncePhase += ufo.bounceSpeed * dt;
    }
}

function updatePowerUps(dt) {
    const now = Date.now();
    
    if (!game.bonusRoundActive) {
        const maxPowerUps = getMaxPowerUps();
        if (now - game.lastPowerUpSpawn > 15000 && game.powerUps.length < maxPowerUps) {
            spawnPowerUp();
            game.lastPowerUpSpawn = now;
        }
    }
    
    for (const pu of game.powerUps) {
        pu.rotation += 0.02 * dt;
    }
    
    // Player 2 can also pick up power-ups
    for (let i = game.powerUps.length-1; i >= 0; i--) {
        const pu = game.powerUps[i];
        if (game.player2.lives > 0 && Math.sqrt((game.player2.x-pu.x)**2 + (game.player2.y-pu.y)**2) < 3) {
            activatePowerUp(pu.type);
            game.powerUps.splice(i, 1);
        }
    }
}

// ============================================================================
// RENDERING
// ============================================================================

function render() {
    const gl = game.gl;
    const p = game.shaderProgram;
    
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p.program);
    
    gl.viewport(0, 0, game.canvas.width, game.canvas.height);
    
    const proj = mat4.create();
    mat4.perspective(proj, Math.PI/4, game.canvas.width/game.canvas.height, 0.1, 1000);
    gl.uniformMatrix4fv(p.uniformLocations.projectionMatrix, false, proj);
    
    const view = mat4.create();
    let eye, ctr;
    
    const shakeX = game.screenShakeX;
    const shakeY = game.screenShakeY;
    
    if (game.enhancedMode && game.thirdPersonView) {
        const camDistance = 15;
        const camHeight = 10;
        eye = vec3.fromValues(
            game.player.x - Math.sin(game.player.angle) * camDistance + shakeX,
            camHeight + shakeY,
            game.player.y - Math.cos(game.player.angle) * camDistance
        );
        ctr = vec3.fromValues(
            game.player.x + Math.sin(game.player.angle) * 10,
            2,
            game.player.y + Math.cos(game.player.angle) * 10
        );
    } else {
        eye = vec3.fromValues(
            game.player.x - Math.sin(game.player.angle) * 0.5 + shakeX,
            2.5 + shakeY,
            game.player.y - Math.cos(game.player.angle) * 0.5
        );
        ctr = vec3.fromValues(
            game.player.x + Math.sin(game.player.angle) * 10,
            2,
            game.player.y + Math.cos(game.player.angle) * 10
        );
    }
    
    const up = vec3.fromValues(0, 1, 0);
    mat4.lookAt(view, eye, ctr, up);
    
    // Draw ground
    const gMV = mat4.create();
    mat4.multiply(gMV, view, gMV);
    const groundColor = game.bonusRoundActive ? [0.3, 0.2, 0.3] : [0.2, 0.3, 0.2];
    drawObject(game.groundBuffer, gMV, groundColor);
    
    // Draw obstacles
    for (const o of game.obstacles) {
        const mv = mat4.create();
        mat4.translate(mv, view, [o.x, o.height/2, o.y]);
        mat4.scale(mv, mv, [o.width, o.height, o.depth]);
        drawObject(game.cubeBuffer, mv, [0.5, 0.5, 0.5]);
    }
    
    // Draw mountains
    for (const m of game.mountains) {
        const mv = mat4.create();
        mat4.translate(mv, view, [m.x, m.height/2, m.y]);
        mat4.scale(mv, mv, [m.width, m.height, m.depth]);
        drawObject(game.cubeBuffer, mv, [0.3, 0.3, 0.4]);
    }
    
    // Player 1 Shield dome
    if (game.player.invulnerable) {
        const mv = mat4.create();
        mat4.translate(mv, view, [game.player.x, 2, game.player.y]);
        mat4.scale(mv, mv, [6, 4, 6]);
        const shieldColor = game.activePowerUp === 'shield' ? [0.3, 0.3, 0.8] : [0.3, 0.8, 0.3];
        drawObject(game.circleBuffer, mv, shieldColor, true);
    }
    
    // Player 2 Shield dome
    if (game.player2.lives > 0 && !game.player2.dead && game.player2.invulnerable) {
        const mv = mat4.create();
        mat4.translate(mv, view, [game.player2.x, 2, game.player2.y]);
        mat4.scale(mv, mv, [6, 4, 6]);
        drawObject(game.circleBuffer, mv, [0.3, 0.6, 0.8], true);
    }
    
    // Draw player 1 tank in third person view
    if (game.enhancedMode && game.thirdPersonView) {
        const mv = mat4.create();
        mat4.translate(mv, view, [game.player.x, 1, game.player.y]);
        mat4.rotateY(mv, mv, -game.player.angle);
        mat4.rotateX(mv, mv, game.player.tilt);
        mat4.scale(mv, mv, [2, 2, 3]);
        drawObject(game.cubeBuffer, mv, [0.0, 1.0, 0.0]);
        
        const turretMV = mat4.create();
        mat4.translate(turretMV, view, [game.player.x, 2.5, game.player.y]);
        mat4.rotateY(turretMV, turretMV, -game.player.angle);
        mat4.rotateX(turretMV, turretMV, game.player.tilt);
        mat4.scale(turretMV, turretMV, [1, 0.8, 2]);
        drawObject(game.cubeBuffer, turretMV, [0.0, 0.8, 0.0]);
    }
    
    // Draw Player 2 (Blue ally tank) - always visible when alive
    if (game.player2.lives > 0 && !game.player2.dead) {
        const mv = mat4.create();
        mat4.translate(mv, view, [game.player2.x, 1, game.player2.y]);
        mat4.rotateY(mv, mv, -game.player2.angle);
        mat4.rotateX(mv, mv, game.player2.tilt);
        mat4.scale(mv, mv, [2, 2, 3]);
        drawObject(game.cubeBuffer, mv, [0.2, 0.4, 1.0]); // Blue body
        
        const turretMV = mat4.create();
        mat4.translate(turretMV, view, [game.player2.x, 2.5, game.player2.y]);
        mat4.rotateY(turretMV, turretMV, -game.player2.angle);
        mat4.rotateX(turretMV, turretMV, game.player2.tilt);
        mat4.scale(turretMV, turretMV, [1, 0.8, 2]);
        drawObject(game.cubeBuffer, turretMV, [0.1, 0.3, 0.8]); // Darker blue turret
        
        // Draw P2 indicator above tank
        const indicatorMV = mat4.create();
        mat4.translate(indicatorMV, view, [game.player2.x, 5, game.player2.y]);
        mat4.scale(indicatorMV, indicatorMV, [0.5, 0.5, 0.5]);
        const indicatorColor = game.player2ControlMode === "AI" ? [0.0, 1.0, 1.0] : [1.0, 1.0, 0.0];
        drawObject(game.cubeBuffer, indicatorMV, indicatorColor);
    }
    
    // Draw enemies with antennas
    for (const e of game.enemies) {
        const mv = mat4.create();
        mat4.translate(mv, view, [e.x, 1, e.y]);
        mat4.rotateY(mv, mv, -e.angle);
        mat4.scale(mv, mv, [2, 2, 3]);
        const color = e.isSmart ? [1.0, 0.5, 0.0] : [1.0, 0.0, 0.0];
        drawObject(game.cubeBuffer, mv, color);
        
        if (game.enhancedMode && e.antennaCount > 0) {
            for (let a = 0; a < e.antennaCount; a++) {
                const antennaMV = mat4.create();
                const offsetX = (a - (e.antennaCount - 1) / 2) * 0.8;
                mat4.translate(antennaMV, view, [e.x, 3.5, e.y]);
                mat4.rotateY(antennaMV, antennaMV, -e.angle);
                mat4.translate(antennaMV, antennaMV, [offsetX, 0, 0]);
                mat4.scale(antennaMV, antennaMV, [0.15, 1.5, 0.15]);
                drawObject(game.cubeBuffer, antennaMV, [0.8, 0.8, 0.0]);
                
                const tipMV = mat4.create();
                mat4.translate(tipMV, view, [e.x, 4.5, e.y]);
                mat4.rotateY(tipMV, tipMV, -e.angle);
                mat4.translate(tipMV, tipMV, [offsetX, 0, 0]);
                mat4.scale(tipMV, tipMV, [0.3, 0.3, 0.3]);
                drawObject(game.cubeBuffer, tipMV, [1.0, 0.0, 0.0]);
            }
        }
    }
    
    // Draw player 1 shot
    if (game.playerShot) {
        const mv = mat4.create();
        mat4.translate(mv, view, [game.playerShot.x, game.playerShot.height, game.playerShot.y]);
        mat4.scale(mv, mv, [0.3, 0.3, 0.3]);
        drawObject(game.cubeBuffer, mv, [0.0, 1.0, 1.0]);
    }
    
    // Draw player 1 rapid fire shots
    for (const shot of game.playerShots) {
        const mv = mat4.create();
        mat4.translate(mv, view, [shot.x, shot.height, shot.y]);
        mat4.scale(mv, mv, [0.3, 0.3, 0.3]);
        const shotColor = game.bonusRoundActive ? [1.0, 0.4, 0.7] : [0.0, 1.0, 1.0];
        drawObject(game.cubeBuffer, mv, shotColor);
    }
    
    // Draw player 2 shot (cyan-blue color)
    if (game.player2Shot) {
        const mv = mat4.create();
        mat4.translate(mv, view, [game.player2Shot.x, game.player2Shot.height, game.player2Shot.y]);
        mat4.scale(mv, mv, [0.3, 0.3, 0.3]);
        drawObject(game.cubeBuffer, mv, [0.3, 0.5, 1.0]);
    }
    
    // Draw player 2 rapid fire shots
    for (const shot of game.player2Shots) {
        const mv = mat4.create();
        mat4.translate(mv, view, [shot.x, shot.height, shot.y]);
        mat4.scale(mv, mv, [0.3, 0.3, 0.3]);
        drawObject(game.cubeBuffer, mv, [0.3, 0.5, 1.0]);
    }
    
    // Draw enemy shots
    for (const s of game.enemyShots) {
        const mv = mat4.create();
        mat4.translate(mv, view, [s.x, s.height, s.y]);
        mat4.scale(mv, mv, [0.3, 0.3, 0.3]);
        drawObject(game.cubeBuffer, mv, [1.0, 1.0, 0.0]);
    }
    
    // Draw explosions
    for (const exp of game.explosions) {
        const mv = mat4.create();
        mat4.translate(mv, view, [exp.x, exp.z, exp.y]);
        mat4.scale(mv, mv, [exp.size, exp.size, exp.size]);
        const intensity = exp.life;
        const expColor = game.bonusRoundActive ? [1.0, intensity * 0.4, intensity * 0.7] : [1.0, intensity * 0.5, 0.0];
        drawObject(game.cubeBuffer, mv, expColor);
    }
    
    // Draw regular UFOs
    if (game.enhancedMode) {
        for (const ufo of game.ufos) {
            const mv = mat4.create();
            mat4.translate(mv, view, [ufo.x, 5, ufo.y]);
            mat4.scale(mv, mv, [3, 1, 3]);
            drawObject(game.circleBuffer, mv, [0.8, 0.8, 0.8]);
        }
    }
    
    // Draw bonus round UFOs
    for (const ufo of game.bonusUfos) {
        const bounceHeight = ufo.baseHeight + Math.sin(ufo.bouncePhase) * 2;
        const mv = mat4.create();
        mat4.translate(mv, view, [ufo.x, bounceHeight, ufo.y]);
        mat4.scale(mv, mv, [2.5, 2.5, 2.5]);
        drawObject(game.sphereBuffer, mv, [1.0, 0.41, 0.71]);
    }
    
    // Draw power-ups
    for (const pu of game.powerUps) {
        const mv = mat4.create();
        mat4.translate(mv, view, [pu.x, 2, pu.y]);
        mat4.rotateY(mv, mv, pu.rotation);
        mat4.scale(mv, mv, [1.5, 1.5, 1.5]);
        const color = pu.type === 'shield' ? [0.3, 0.3, 0.8] : [1.0, 0.8, 0.0];
        drawObject(game.cubeBuffer, mv, color, true);
    }
    
    // Draw crosshair
    if (!game.thirdPersonView || !game.enhancedMode) {
        const chX = game.player.x + Math.sin(game.player.angle)*20;
        const chY = game.player.y + Math.cos(game.player.angle)*20;
        const chMV = mat4.create();
        mat4.translate(chMV, view, [chX, 2, chY]);
        mat4.scale(chMV, chMV, [0.5, 0.5, 0.5]);
        drawObject(game.cubeBuffer, chMV, [0.0, 1.0, 0.0]);
    }
    
    // RADAR
    const rs = Math.min(game.canvas.width, game.canvas.height)*RADAR_SIZE;
    gl.viewport(game.canvas.width-rs-10, game.canvas.height-rs-10, rs, rs);
    
    const rp = mat4.create();
    const sc = FIELD_SIZE*0.3;
    mat4.ortho(rp, -sc, sc, -sc, sc, -100, 100);
    gl.uniformMatrix4fv(p.uniformLocations.projectionMatrix, false, rp);
    
    const rv = mat4.create();
    mat4.lookAt(rv, vec3.fromValues(0,50,0), vec3.fromValues(0,0,0), vec3.fromValues(0,0,-1));
    
    const rgMV = mat4.create();
    mat4.multiply(rgMV, rv, rgMV);
    const radarGroundColor = game.bonusRoundActive ? [0.2, 0.1, 0.2] : [0.1, 0.2, 0.1];
    drawObject(game.groundBuffer, rgMV, radarGroundColor);
    
    for (const o of game.obstacles) {
        const mv = mat4.create();
        mat4.translate(mv, rv, [o.x, 0, o.y]);
        mat4.scale(mv, mv, [o.width*0.5, 1, o.depth*0.5]);
        drawObject(game.cubeBuffer, mv, [0.3, 0.3, 0.3]);
    }
    
    // Player 1 on radar (green)
    const pMV = mat4.create();
    mat4.translate(pMV, rv, [game.player.x, 0, game.player.y]);
    mat4.scale(pMV, pMV, [1.5, 1, 1.5]);
    drawObject(game.cubeBuffer, pMV, [0.0, 1.0, 0.0]);
    
    // Player 2 on radar (blue)
    if (game.player2.lives > 0 && !game.player2.dead) {
        const p2MV = mat4.create();
        mat4.translate(p2MV, rv, [game.player2.x, 0, game.player2.y]);
        mat4.scale(p2MV, p2MV, [1.5, 1, 1.5]);
        drawObject(game.cubeBuffer, p2MV, [0.2, 0.4, 1.0]);
    }
    
    // Enemies on radar
    for (const e of game.enemies) {
        const mv = mat4.create();
        mat4.translate(mv, rv, [e.x, 0, e.y]);
        mat4.scale(mv, mv, [1.5, 1, 1.5]);
        const color = e.isSmart ? [1.0, 0.5, 0.0] : [1.0, 0.0, 0.0];
        drawObject(game.cubeBuffer, mv, color);
    }
    
    // Bonus UFOs on radar
    for (const ufo of game.bonusUfos) {
        const mv = mat4.create();
        mat4.translate(mv, rv, [ufo.x, 0, ufo.y]);
        mat4.scale(mv, mv, [1, 1, 1]);
        drawObject(game.cubeBuffer, mv, [1.0, 0.41, 0.71]);
    }
}

// ============================================================================
// GAME LOOP
// ============================================================================

function gameLoop(t) {
    const dt = t - game.lastTime;
    game.lastTime = t;
    
    if (dt > 0 && dt < 100) {
        updateScreenShake(dt);
        updatePlayer(dt);
        updatePlayer2(dt);
        updateEnemies(dt);
        updateShots(dt);
        updateExplosions(dt);
        updateUFOs(dt);
        updateBonusRound(dt);
        updatePowerUps(dt);
        updatePowerUpTimer();
        updateTeamScoreDisplay();
    }
    
    render();
    requestAnimationFrame(gameLoop);
}

// ============================================================================
// INPUT HANDLING
// ============================================================================

function initInput() {
    window.addEventListener('keydown', e => {
        game.keys[e.key] = true;
        
        // Check for Player 2 keys to switch to human mode
        if (['w', 'W', 'a', 'A', 's', 'S', 'd', 'D', 'f', 'F'].includes(e.key)) {
            if (game.player2ControlMode === "AI") {
                game.player2ControlMode = "human";
                showCenterMessage("ALLY: PLAYER 2 CONTROL!", 2000);
            }
            game.player2LastInputTime = Date.now();
        }
        
        if (e.key === '!') {
            game.enhancedMode = !game.enhancedMode;
            resetGameState();
            updateLivesDisplay();
            
            if (game.enhancedMode) {
                showCenterMessage("ENHANCED MODE!", 2000);
                document.getElementById('camera').textContent = 'First Person';
            } else {
                game.thirdPersonView = false;
                document.getElementById('camera').textContent = 'First Person';
                showCenterMessage("NORMAL MODE", 2000);
            }
        }
        
        if (e.key === 'c' || e.key === 'C') {
            if (game.enhancedMode) {
                game.thirdPersonView = !game.thirdPersonView;
                document.getElementById('camera').textContent = game.thirdPersonView ? 'Third Person' : 'First Person';
            }
        }
        
        if (e.key === ' ' || e.key.startsWith('Arrow')) e.preventDefault();
    });
    
    window.addEventListener('keyup', e => { game.keys[e.key] = false; });
    
    window.addEventListener('resize', () => {
        game.canvas.width = window.innerWidth;
        game.canvas.height = window.innerHeight;
        if (game.gl) game.gl.viewport(0, 0, game.canvas.width, game.canvas.height);
    });
}

// ============================================================================
// INITIALIZATION
// ============================================================================

function init() {
    if (!initGL() || !initShaders()) return;
    
    game.cubeBuffer = createCubeBuffers(game.gl);
    game.groundBuffer = createGroundBuffers(game.gl);
    game.circleBuffer = createCircleBuffers(game.gl);
    game.sphereBuffer = createSphereBuffers(game.gl);
    
    initAudio();
    initInput();
    initGameObjects();
    updateLivesDisplay();
    updateHealthDisplay();
    updateTeamScoreDisplay();
    
    game.lastTime = performance.now();
    game.lastUFOSpawn = performance.now();
    game.lastPowerUpSpawn = performance.now();
    game.lastBonusUfoSpawn = performance.now();
    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', () => {
    if (typeof mat4 === 'undefined' || typeof vec3 === 'undefined') {
        console.error('gl-matrix library failed to load. Please ensure it is available.');
        return;
    }
    init();
});
