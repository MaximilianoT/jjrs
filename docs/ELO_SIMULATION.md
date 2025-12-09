# ELO System Simulation Analysis

## System Parameters
- **Starting ELO:** 1000
- **K-factor:** 30 (maximum ELO change per match)
- **Quit Penalty:** -20 ELO
- **Classification Matches:** 20 matches required

## Rank Thresholds
- **Bronce:** <1130 ELO (starting rank)
- **Plata:** 1130-1310 ELO (need +130 from Bronce)
- **Oro:** 1310-1440 ELO (need +130 from Plata)
- **Diamante:** 1440-1550 ELO (need +110 from Oro)
- **Maestro:** 1550-1660 ELO (need +110 from Diamante)
- **Leyenda:** >=1660 ELO (need +110 from Maestro)

## ELO Change Formula
- **Winners:** `change = K * p1` where `p1 = 1 / (1 + 10^((my_elo - enemy_avg_elo) / 400))`
- **Losers:** `change = -K * (1 - p1)`

### Key Insight:
If teams are perfectly balanced (same average ELO):
- Winners: +15 ELO
- Losers: -15 ELO

If your team has higher ELO than opponents:
- You win: +10 to +14 ELO (less reward)
- You lose: -16 to -20 ELO (more penalty)

If your team has lower ELO than opponents:
- You win: +16 to +20 ELO (more reward)
- You lose: -10 to -14 ELO (less penalty)

---

## Scenario 1: Player Wins Most Matches (70% Win Rate)
**Record:** 14 wins, 6 losses

### Assumptions:
- Teams are relatively balanced (average ELO difference <50)
- Average ELO change per win: +15
- Average ELO change per loss: -15

### Calculation:
- Starting ELO: 1000
- After 14 wins: +210 ELO (14 × 15)
- After 6 losses: -90 ELO (6 × 15)
- **Final ELO: ~1120**

### Analysis:
- ✅ **Reaches Plata?** NO (need 1130, only reached 1120)
- **Gap to Plata:** 10 ELO (about 1 more win needed)
- **Quit Impact:** If player quits once (-20 ELO), drops to 1100, needs 30 ELO more (2 wins)

---

## Scenario 2: Player Loses Most Matches (30% Win Rate)
**Record:** 6 wins, 14 losses

### Calculation:
- Starting ELO: 1000
- After 6 wins: +90 ELO (6 × 15)
- After 14 losses: -210 ELO (14 × 15)
- **Final ELO: ~880**

### Analysis:
- ❌ **Still in Bronce** (well below 1130 threshold)
- **Gap to Plata:** 250 ELO (about 17 wins with no losses, or ~25-30 matches at 50% win rate)
- **Quit Impact:** If player quits once (-20 ELO), drops to 860, making progression even harder

---

## Scenario 3: Balanced Performance (50% Win Rate)
**Record:** 10 wins, 10 losses

### Calculation:
- Starting ELO: 1000
- After 10 wins: +150 ELO (10 × 15)
- After 10 losses: -150 ELO (10 × 15)
- **Final ELO: ~1000** (back to starting point)

### Analysis:
- ❌ **Still in Bronce** (no progress)
- **Gap to Plata:** 130 ELO (about 9 wins with no losses, or ~18 matches at 50% win rate)
- **Quit Impact:** If player quits once (-20 ELO), drops to 980, needs 150 ELO more

---

## Scenario 4: Excellent Performance (80% Win Rate)
**Record:** 16 wins, 4 losses

### Calculation:
- Starting ELO: 1000
- After 16 wins: +240 ELO (16 × 15)
- After 4 losses: -60 ELO (4 × 15)
- **Final ELO: ~1180**

### Analysis:
- ✅ **Reaches Plata!** (1180 > 1130)
- **Position in Plata:** 50 ELO above threshold (1180 - 1130)
- **Gap to Oro:** 130 ELO (1180 to 1310, about 9 wins at balanced teams)
- **Quit Impact:** If player quits once (-20 ELO), drops to 1160, still in Plata but closer to demotion risk

---

## Scenario 5: Very Poor Performance (20% Win Rate)
**Record:** 4 wins, 16 losses

### Calculation:
- Starting ELO: 1000
- After 4 wins: +60 ELO (4 × 15)
- After 16 losses: -240 ELO (16 × 15)
- **Final ELO: ~820**

### Analysis:
- ❌ **Deep in Bronce** (820, well below starting 1000)
- **Gap to Plata:** 310 ELO (about 21 wins with no losses, or ~40-50 matches at 50% win rate)
- **Quit Impact:** If player quits once (-20 ELO), drops to 800, making recovery very difficult

---

## Scenario 6: Player Quits Analysis

### Impact of -20 ELO Quit Penalty:

**For a player at 1000 ELO (Bronce):**
- Quit penalty = -20 ELO
- Equivalent to: **1.33 losses** (20/15 = 1.33)
- **Assessment:** Moderate penalty - not too harsh, but meaningful

**For a player at 1130 ELO (just reached Plata):**
- Quit penalty = -20 ELO
- Drops to 1110 ELO
- **Risk:** Falls back to Bronce (threshold is 1130)
- **Assessment:** Significant penalty - can cause rank demotion

**For a player at 1300 ELO (high Plata, near Oro):**
- Quit penalty = -20 ELO
- Drops to 1280 ELO
- **Impact:** Delays promotion to Oro by ~2 wins
- **Assessment:** Moderate penalty - delays progress but doesn't demote

**For a player at 1550 ELO (just reached Maestro):**
- Quit penalty = -20 ELO
- Drops to 1530 ELO
- **Risk:** Falls back to Diamante (threshold is 1550)
- **Assessment:** Significant penalty - can cause rank demotion

---

## Progression Time Estimates

### From Bronce to Plata (1000 → 1130, need +130 ELO):

**At 50% win rate:**
- Net per match: 0 ELO (balanced)
- **Time:** Infinite (never progresses without improving)

**At 60% win rate:**
- Net per match: +3 ELO (0.6 × 15 - 0.4 × 15 = 3)
- **Time:** ~43 matches (130/3)

**At 70% win rate:**
- Net per match: +6 ELO (0.7 × 15 - 0.3 × 15 = 6)
- **Time:** ~22 matches (130/6)

**At 80% win rate:**
- Net per match: +9 ELO (0.8 × 15 - 0.2 × 15 = 9)
- **Time:** ~15 matches (130/9)

### From Plata to Oro (1130 → 1310, need +180 ELO):

**At 60% win rate:**
- Net per match: +3 ELO
- **Time:** ~60 matches

**At 70% win rate:**
- Net per match: +6 ELO
- **Time:** ~30 matches

**At 80% win rate:**
- Net per match: +9 ELO
- **Time:** ~20 matches

---

## Quit Penalty Assessment

### Is -20 ELO Appropriate?

**Pros:**
- ✅ **Meaningful but not devastating:** Equivalent to ~1.3 losses
- ✅ **Prevents abuse:** Players can't quit without consequence
- ✅ **Fair for most ranks:** Won't cause demotion for players well above threshold
- ✅ **Simple to understand:** Fixed penalty, easy to communicate

**Cons:**
- ⚠️ **Can cause demotion:** Players at rank threshold (1130, 1310, etc.) can drop rank
- ⚠️ **May be harsh for new players:** Starting at 1000, -20 is 2% of starting ELO
- ⚠️ **No scaling:** Same penalty regardless of rank (Bronce vs Leyenda)

### Recommendations:

1. **Current -20 ELO is reasonable** for most cases
2. **Consider rank protection:** Players at exactly threshold (1130, 1310, etc.) might get -15 instead of -20
3. **Consider scaling:** Higher ranks could have slightly higher penalties (e.g., -20 Bronce, -25 Plata, -30 Oro+)
4. **Alternative:** Keep -20 but add "grace period" - first quit in 24 hours is -15, subsequent quits are -20

---

## Key Findings

1. **Classification is challenging:** At 50% win rate, players make no progress
2. **Win rate matters:** Need 60%+ win rate to progress consistently
3. **Quit penalty is significant:** -20 ELO can delay promotion by 1-2 matches
4. **Rank thresholds are reasonable:** 130 ELO gaps between ranks require ~9-15 wins at good win rates
5. **Quit penalty can cause demotion:** Players at rank thresholds are vulnerable

---

## Suggested Improvements (for future consideration)

1. **Graduated quit penalty:**
   - First quit in 24h: -15 ELO
   - Second quit in 24h: -20 ELO
   - Third+ quit in 24h: -25 ELO

2. **Rank protection buffer:**
   - Players within 10 ELO of rank threshold get -15 instead of -20
   - Prevents accidental demotion from single quit

3. **Quit cooldown:**
   - After quitting, player can't join ranked match for 5 minutes
   - Prevents immediate rejoin and potential abuse

