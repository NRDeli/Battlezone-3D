# Battlezone Game - Update Notes

## Bug Fixes

### Fixed: Ally Disappearing Permanently
**Problem**: Player 2 would disappear after losing all lives and never come back.

**Root causes identified:**
1. P2 only had 5 lives (vs P1's 10)
2. No auto-respawn mechanism when all lives lost
3. AI had no shot evasion - kept getting hit

**Fixes applied:**
1. **Increased P2 lives to 10** (same as P1)
2. **Added auto-respawn system**: When P2 loses all lives, they respawn after 10 seconds with 5 fresh lives
3. **Added shot evasion AI**: P2 now detects incoming enemy shots and dodges them
4. **Shows respawn countdown** in the team score display

### New P2 AI Behaviors
- **Evasion Priority**: AI now prioritizes dodging incoming shots over attacking
- When enemy shot is within 15 units and heading towards P2, AI:
  - Turns perpendicular to shot direction
  - Moves at full speed to evade
- After evading, returns to normal chase/attack behavior

### Updated Team Display
- Now shows: `TEAM: X | Next Lvl: Y | Ally: 🤖 AI (❤️10)`
- When P2 is dead: `Ally: 💀 Reviving: 8s`
- Shows P2's remaining lives count

### Death Messages
- `ALLY HIT! (X lives left)` - when P2 takes fatal damage but has lives remaining
- `ALLY DOWN! Reviving in 10s...` - when P2 loses last life
- `ALLY REVIVED!` - when P2 auto-respawns

---

## Previous Changes (v4) - 2-Player Co-op Mode

### 1. Blue Ally Tank (Player 2)
- **Blue tank** joins you on the battlefield
- Same physics and characteristics as your tank (drift, tilt, recoil, bounce)
- Has its own lives (5) and health (100)
- Visible in both first-person and third-person views
- Shows a floating indicator above it:
  - **Cyan cube** = AI controlled
  - **Yellow cube** = Human controlled

### 2. AI Mode (Default)
- Player 2 starts as an **AI companion** that helps you fight enemies
- Behaves like a red enemy tank but fights FOR your team
- AI behaviors:
  - Chases nearest enemy tank
  - Maintains safe distance (backs up if too close)
  - Shoots at enemies when facing them
  - Wanders when no enemies present

### 3. Human Control (WASD + F)
| Key | Action |
|-----|--------|
| W | Move forward |
| S | Move backward |
| A | Turn left |
| D | Turn right |
| F | Shoot |

- **Press any WASD/F key** to take control from AI
- Shows "ALLY: PLAYER 2 CONTROL!" message

### 4. Auto-Return to AI (15 seconds)
- If Player 2 keys are **idle for 15 seconds**, control returns to AI
- Shows "ALLY: AI MODE" message
- Perfect for single-player who wants occasional help

### 5. Team Score System
- New **TEAM score** displayed at top-center of screen
- Both players contribute to team score
- **Team Level Up** when reaching score thresholds:
  - First: 15 points
  - Then: 15 + (level × 5) more points each time
- **Bonus for Team Level Up**: Both players get +1 life!

### 6. Shared Combat
- Player 2's shots can destroy enemies and UFOs
- Enemies target **whichever player is closest**
- Enemy shots can damage **both** players
- Player 2 can pick up power-ups too
- Beast mode rapid fire works for both players

### 7. Player 2 Respawn
- When Player 2 dies, respawns near Player 1
- Gets 5 seconds of invulnerability (blue-green shield)
- "ALLY RESPAWNED!" message shown
- If all P2 lives lost: "ALLY DOWN!" (no more respawns)

### 8. Display Info
- Top center: `TEAM: X | Next Lvl: Y | Ally: 🤖 AI` or `🎮 P2`
- Radar shows:
  - **Green dot** = Player 1
  - **Blue dot** = Player 2 (ally)
  - **Red/Orange dots** = Enemies

---

## Previous Changes (v3)

### 1. Fixed `!` Toggle Bug
- **Pressing `!` now ALWAYS resets the game to Level 1**
- Prevents skipping bonus rounds when switching modes mid-game
- Pressing `!` during a bonus round properly resets everything
- Shows "ENHANCED MODE!" or "NORMAL MODE" message when toggling

### 2. Physics Improvements

**Tank Physics:**
- **Sliding/Drift**: When turning at speed, the tank now slides slightly (drift physics)
- **Tilt**: Tank visually tilts forward when accelerating, backward when braking
- **Recoil**: Shooting pushes the tank back slightly (bigger recoil for single shots)
- **Collision Bounce**: Hitting obstacles/walls now bounces the tank back instead of just stopping

**Shot Physics:**
- **Ballistic Arc**: All shots now have slight gravity, creating a ballistic trajectory
- **Shots can hit the ground**: If a shot arcs down too far, it hits the ground and disappears

**Screen Effects:**
- **Screen Shake**: Explosions, collisions, and getting hit cause screen shake
- **Intensity varies**: Big explosions = big shake, small hits = small shake

**Particle Physics:**
- **Gravity on explosion particles**: Particles now fall with gravity
- **Better explosion spread**: More dynamic particle velocities

---

## Previous Changes (v2)

### 1. Power-Up Stacking
- If you pick up the **same type** of power-up while one is active, the time is **added** (top-up)
- Example: If you have 10 seconds of shield left and pick up another shield, you now have 30 seconds
- Shows message like "SHIELD +20s!" when stacking

### 2. Enhanced Mode Only Features
- **UFO Bonus Mode**: Only appears after pressing `!` to enable Enhanced Mode
- **Antenna Tanks**: Only appear in Enhanced Mode
- When you turn off Enhanced Mode (`!` again), all bonus features are disabled

### 3. Tank Clustering Prevention
- Maximum 2 tanks can be close together in one area
- Tanks actively spread out when too many are clustered
- New spawn positions are calculated to avoid clusters
- Min distance between enemies: 25 units

### 4. Continuous Tank Spawning
- Removed "LAST ONE!" message
- Tanks keep spawning continuously as you kill them
- You still need to kill a certain number to advance to next level
- But there's always action - new tanks spawn 1 second after kills

### 5. Improved Respawn System
- **Always respawn at starting position (0, 0)**
- **5 seconds of automatic shield** when respawning (green shield bubble)
- Shield protects you from all damage during respawn
- Shield expires after 5 seconds (unless you have shield power-up)

### 6. More Power-Ups at Higher Levels
- Level 1-2: Max 2 power-ups on field
- Level 3-4: Max 3 power-ups on field
- Level 5-6: Max 4 power-ups on field
- And so on (+1 max every 2 levels)

---

## Previous Changes (v1)

### Health Decrement Logic
- **Red tanks (normal)**: 20 damage per hit
- **Orange tanks (smart)**: 40 damage per hit
- Health clamps at 0 (never negative)

### Third Person View
- Camera: 15 units behind, 10 units above
- Player tank and turret visible
- Shooting works normally

### UFO Bonus Mode (Enhanced Mode Only)
- Triggers after levels 2, 4, 6, etc.
- Duration: 60 seconds
- Pink spherical UFOs that hop
- 1 extra life per 10 UFOs shot

### Difficulty Scaling
- More tanks per level: `4 + floor((level-1) * 1.5)`
- 20% more aggressive per level (capped at 90%)
- 10% faster per level
- Shoot 10% more often per level

### Physics
- Gradual deceleration when releasing keys
- Tank coasts to a stop naturally
- Friction applied for smooth slowdown

### Antenna Tanks (Enhanced Mode Only)
- Appear after first bonus round
- +1 antenna per bonus round completed
- +20 damage per antenna

---

## Controls

### Player 1
| Key | Action |
|-----|--------|
| Arrow Keys | Move/Turn |
| Space | Shoot |
| ! | Toggle Enhanced Mode |
| C | Toggle Third Person (Enhanced Mode) |

### Player 2 (Blue Ally)
| Key | Action |
|-----|--------|
| W/S | Move Forward/Back |
| A/D | Turn Left/Right |
| F | Shoot |
| (idle 15s) | Returns to AI mode |

## Visual Indicators
- **Green tank**: Player 1
- **Blue tank**: Player 2 (ally)
- **Green shield bubble**: Spawn protection (5 sec)
- **Blue shield bubble**: Shield power-up active
- **Blue-green shield bubble**: Player 2 spawn protection
- **Cyan cube above P2**: AI controlled
- **Yellow cube above P2**: Human controlled
- **Yellow poles on tanks**: Antennas (more damage)
- **Pink spheres**: Bonus round UFOs

## How to Run
1. Download all files
2. Open `index.html` in a browser
3. Press `!` for Enhanced Mode
4. Player 1: Arrow keys to move, Space to shoot
5. Player 2: WASD to move, F to shoot (or let AI help)
6. Press `C` for third person view
