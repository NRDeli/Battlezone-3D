# Local Setup Guide - Battlezone Game

## 🚀 Quick Start

### Option 1: With Internet (Easiest)
1. Download all files to a folder:
   - `index.html`
   - `game.js`
   - `README.md`
2. Open `index.html` in Chrome
3. Game loads gl-matrix from CDN automatically
4. **Done!** Start playing immediately

### Option 2: Fully Offline (Recommended for Submission)
1. Download all files to a folder
2. Download gl-matrix library:
   - Go to: https://cdnjs.cloudflare.com/ajax/libs/gl-matrix/2.8.1/gl-matrix-min.js
   - Right-click → Save As → `gl-matrix-min.js`
   - Save in the same folder as index.html
3. **Optional**: Edit `index.html` line 85 to load local file:
   ```html
   <!-- Change from: -->
   <script src="https://cdnjs.cloudflare.com/ajax/libs/gl-matrix/2.8.1/gl-matrix-min.js"></script>
   
   <!-- To: -->
   <script src="gl-matrix-min.js"></script>
   ```
4. Open `index.html` in Chrome
5. **Done!**

---

## 📁 Final File Structure

```
battlezone-game/
├── index.html          (Main entry point)
├── game.js            (Game logic - 1000+ lines)
├── gl-matrix-min.js   (Math library - download separately)
└── README.md          (Documentation)
```

---

## 🎮 First Time Playing

### When You Open the Game:

1. **You'll see**:
   - Green ground
   - Gray obstacles and mountains
   - Red enemy tanks in the distance
   - HUD on top-left
   - Health bar at top-center
   - Radar on bottom-right

2. **Start playing**:
   - Use **Arrow Keys** to move
   - Press **SPACE** to shoot
   - Watch your health bar
   - Check radar for enemies

3. **Try Enhanced Mode** (Press **!**):
   - All extra features unlock
   - Press **C** for third-person view
   - Hear sound effects
   - See explosions
   - Get victory messages

---

## 🔧 Troubleshooting

### Black Screen?
1. Open browser console (F12)
2. Check for error: "gl-matrix failed to load"
3. **Solution**: Download gl-matrix-min.js locally (see Option 2 above)

### Console shows: "gl-matrix failed to load"
- The CDN link is blocked or slow
- **Solution**: Use Option 2 (offline setup)

### Game is too fast/slow?
- This shouldn't happen with latest version
- Check you're using the latest `game.js` file
- Speeds are: Tank 0.025, Enemy 0.018, Turn 0.01

### Can't see health bar on radar?
- Health bar has been moved to top-center
- Make sure you have latest `index.html` with updated CSS

---

## 🎯 Testing Checklist

Before submitting, verify:

### Normal Mode (Default)
- [ ] Game loads without errors
- [ ] Can move with arrow keys
- [ ] Can shoot with SPACE
- [ ] Health bar shows at top-center
- [ ] Radar shows in bottom-right
- [ ] Enemies visible and moving
- [ ] Collision detection works
- [ ] Levels progress after 4 kills
- [ ] Lives decrease when hit 10 times

### Enhanced Mode (Press !)
- [ ] HUD changes (lives show as icons)
- [ ] Can toggle camera with C
- [ ] Third-person view works
- [ ] Sounds play (shoot, explode, victory)
- [ ] Explosions show particles
- [ ] Messages appear on kills
- [ ] Power-ups spawn and work
- [ ] Shield shows blue dome
- [ ] Beast mode fires rapidly
- [ ] UFOs appear in Level 2

---

## 📤 Submission Checklist

### Files to Submit
1. ✅ `index.html` (main entry point)
2. ✅ `game.js` (game logic)
3. ✅ `gl-matrix-min.js` (download from CDN)
4. ✅ `README.md` (documentation)

### Google Form Submission
1. Upload all 4 files
2. Include README as Google Doc OR as .md file
3. Mention extra credit features in form:
   - Score tracking
   - Third-person view
   - Animated effects
   - Sound effects
   - Multiple levels
   - UFOs
   - Power-ups
   - Better physics
4. Note: "Enhanced mode toggled with ! key"

### Demo Preparation
1. Practice playing the game
2. Know how to toggle enhanced mode (!)
3. Know how to switch camera (C)
4. Be ready to show:
   - Normal gameplay
   - Enhanced features
   - Power-ups
   - Level progression
   - Third-person view

---

## 🎓 Feature Showcase Order (For Demo)

### 1. Basic Gameplay (30 seconds)
- Move around
- Show collision detection
- Shoot an enemy
- Show radar

### 2. Enhanced Mode (30 seconds)
- Press **!**
- Show victory message
- Show explosion effects
- Demonstrate sounds

### 3. Special Features (30 seconds)
- Toggle camera with **C**
- Collect a power-up
- Show power-up timer
- Demonstrate rapid fire

### 4. Advanced Features (30 seconds)
- Get to Level 2
- Show smart orange tanks
- Shoot a UFO
- Show health system

---

## 💻 Browser Compatibility

### Tested and Working
- ✅ Chrome (latest) - **RECOMMENDED**
- ✅ Edge (latest)
- ✅ Firefox (latest) - some audio differences
- ✅ Safari (latest) - may need user interaction for audio

### Known Issues
- Audio may not work on first load (security feature)
- Click anywhere to enable audio context
- gl-matrix must load before game starts

---

## 🐛 Common Issues & Solutions

### Issue: Controls not responding
- **Solution**: Click on the game canvas first
- Browser needs focus on canvas element

### Issue: Game runs but no objects visible
- **Solution**: Wait a few seconds for objects to spawn
- Check console for WebGL errors

### Issue: Enemy tanks in my face immediately
- **Solution**: Make sure you have latest `game.js`
- Enemies should spawn 50+ units away

### Issue: Can't shoot rapidly in Beast Mode
- **Solution**: Must be in Enhanced Mode (press !)
- Must have collected Beast Mode power-up (yellow cube)
- Hold SPACE continuously

### Issue: Third-person camera rotates with arrows
- **Solution**: Make sure you have latest `game.js`
- Camera should stay behind tank
- Only tank rotates, not camera

---

## 📊 Performance Tips

### If game lags:
1. Close other browser tabs
2. Close other applications
3. Check GPU usage (game is GPU-intensive)
4. Try reducing browser zoom to 100%

### Optimal Settings:
- Full screen (F11)
- Browser zoom: 100%
- No other 3D applications running
- Good GPU (integrated graphics okay)

---

## 🎉 You're Ready!

Your game includes:
- ✅ All base requirements (Parts 1-6)
- ✅ 8 extra credit features
- ✅ Professional polish
- ✅ Comprehensive documentation
- ✅ 114% potential grade (CSC 461)

**Good luck with your submission!** 🚀

---

## 📞 Quick Reference

### Key Controls
- **Arrows**: Move/Turn
- **SPACE**: Shoot
- **!**: Enhanced Mode
- **C**: Camera Toggle

### Important Locations
- **Top-Left**: HUD (lives, score, level)
- **Top-Center**: Health bar, power-up timer
- **Bottom-Right**: Radar (unobstructed)

### Color Code
- Green = Player
- Red = Normal Enemy
- Orange = Smart Enemy
- Blue = Shield
- Yellow = Beast Mode
- Gray = UFO

**Now go play and have fun!** 🎮