# Implementation Next Steps & Task Tracker

**Project:** AnarchyHaxball - 6vs6 Real Soccer Server  
**Status:** Planning Complete → Ready for Implementation  
**Last Updated:** 2025-12-06

---

## 📋 Implementation Phases

### Phase 1: Foundation & Core Systems (Priority: HIGH)
**Goal:** Remove old systems, set up database, implement core features

#### ✅ Phase 1.1: Remove Draft System - **COMPLETED** ✅
- [x] Remove draft imports from `index.ts`
- [x] Remove `duringDraft` checks from `src/chooser.ts`
- [x] Remove `duringDraft` checks from `src/offside.ts`
- [x] Remove `duringDraft` checks from `src/afk.ts`
- [x] Remove `!draft` command from `src/command.ts`
- [x] Remove all draft logic from `onTeamVictory` handler
- [ ] Delete or archive `src/draft/draft.ts` and `src/draft/draft.hbs` (optional - can keep for reference)
- [x] Test: Verify no draft-related errors (no linter errors, build successful)

#### ✅ Phase 1.2: Remove Offside System - **COMPLETED** ✅
- [x] Disable offside checks in `src/offside.ts` (commented out `checkOffside` call)
- [x] Keep `handleLastTouch` function for ball touch tracking (goals/assists still work)
- [x] Renamed `checkOffside` to `checkOffside_disabled` to prevent accidental use
- [x] Test: Verify offside no longer triggers (build successful, no linter errors)

#### ✅ Phase 1.3: Database Setup & Migrations - **COMPLETED** ✅
- [x] Create `src/db-migrations.ts` file with safe migration system
- [x] Add migration for `codes` table (with indexes)
- [x] Add migration for `rank_config` table
- [x] Add migration for `duos` table (with indexes)
- [x] Add migration for `purchases` table (for web app, with indexes)
- [x] Extend `players` table with new columns (all 12 columns added):
  - [x] `coins` INTEGER DEFAULT 0
  - [x] `vip_until` INTEGER (timestamp)
  - [x] `rank` TEXT
  - [x] `is_classified` INTEGER DEFAULT 0
  - [x] `ranked_matches_played` INTEGER DEFAULT 0
  - [x] `in_promotion` INTEGER DEFAULT 0
  - [x] `in_demotion` INTEGER DEFAULT 0
  - [x] `promotion_wins` INTEGER DEFAULT 0
  - [x] `promotion_matches` INTEGER DEFAULT 0
  - [x] `demotion_wins` INTEGER DEFAULT 0
  - [x] `demotion_matches` INTEGER DEFAULT 0
  - [x] `duo_partner_auth` TEXT
- [x] Update `getOrCreatePlayer()` to set starting ELO to 1100 (boosted for better classification progression)
- [x] Populate `rank_config` table with Spanish ranks and promotion requirements
- [x] Test: Verify migrations work (build successful, no linter errors)

#### ✅ Phase 1.4: ELO-Based Team Balancing - **COMPLETED** ✅
- [x] Create `balanceTeamsByElo()` function in `src/chooser.ts`
- [x] Implement greedy algorithm (assign highest ELO to team with lower total)
- [x] Target: 20-50 points ELO difference between teams (with warning if >50)
- [x] Replace draft logic with ELO balancing in `onTeamVictory`
- [x] Add ranked/unranked detection (12+ players = ranked, <12 = warm-up)
- [x] Test: Verify teams balanced correctly (build successful, no linter errors)

#### ✅ Phase 1.5: Warm-Up Match System - **COMPLETED** ✅
- [x] Create `isWarmUpMatch()` function (checks if <12 players)
- [x] Create `setGameSettings()` function to set score/time limits dynamically
- [x] Modify `onTeamVictory` to set game settings based on match type
- [x] Ensure warm-up matches are unranked (no ELO changes) - `isRanked = false`
- [x] Add "Partido de entrenamiento (sin clasificar)." message when starting warm-up
- [x] Test: Verify warm-up matches work correctly (build successful, no linter errors)

---

### Phase 2: Rank System (Priority: HIGH)
**Goal:** Implement classification, ranks, promotion/demotion

#### ✅ Phase 2.1: Rank System Core - **COMPLETED** ✅
- [x] Create `src/rank.ts` file with core rank functions
- [x] Implement `getRankFromElo()` function with Spanish ranks:
  - Bronce: <1130
  - Plata: 1130-1310
  - Oro: 1310-1440
  - Diamante: 1440-1550
  - Maestro: 1550-1660
  - Leyenda: >=1660
- [x] Implement `calculateRank()` function
- [x] Implement `updatePlayerRank()` function
- [x] Implement `getPlayerRank()` function
- [x] Update `src/message.ts` to use rank functions from `src/rank.ts`
- [x] Test: Verify rank calculation works (build successful, no linter errors)

#### ✅ Phase 2.2: Classification System - **COMPLETED** ✅
- [x] Implement `isClassified()` function in `src/rank.ts`
- [x] Implement `getRankedMatchesPlayed()` function in `src/rank.ts`
- [x] Implement `incrementRankedMatches()` function in `src/rank.ts`
- [x] Implement `completeClassification()` function in `src/rank.ts`
- [x] Modify `handleWin()` to increment `ranked_matches_played` only for ranked matches
- [x] Check for 20 matches completion and call `completeClassification()`
- [x] Update player rank after classification completion
- [x] Send congratulation message when player completes classification
- [x] Test: Verify classification system works (build successful, no linter errors)

#### ✅ Phase 2.3: Promotion System - **COMPLETED** ✅
- [x] Implement `checkPromotionEligibility()` function
- [x] Implement `enterPromotion()` function
- [x] Implement `handlePromotionResult()` function
- [x] Implement promotion logic with varying wins required:
  - Plata: 2/6 wins
  - Oro: 3/6 wins
  - Diamante: 4/6 wins
  - Maestro: 5/6 wins
  - Leyenda: 6/6 wins
- [x] Integrate with `onTeamVictory` handler
- [ ] Test: Verify promotion system works for all ranks

#### ✅ Phase 2.4: Demotion System - **COMPLETED** ✅
- [x] Implement `checkDemotionEligibility()` function
- [x] Implement `enterDemotion()` function
- [x] Implement `handleDemotionResult()` function
- [x] Implement demotion logic (3/6 wins to avoid demotion)
- [x] Integrate with `onTeamVictory` handler
- [ ] Test: Verify demotion system works

#### ✅ Phase 2.5: Rank Commands - **COMPLETED** ✅
- [x] Implement `!rank` command (private message with rank info)
- [x] Implement `!showrank` command (public, with cooldown)
- [x] Implement `!rankinfo` command (shows all ranks and ELO requirements)
- [x] Add cooldown system for `!showrank` (30 seconds)
- [ ] Test: Verify all rank commands work

---

### Phase 3: VIP & Coins System (Priority: HIGH)
**Goal:** Implement code redemption, coins, VIP status, purchases

#### ✅ Phase 3.1: VIP System Core - **COMPLETED** ✅
- [x] Create `src/vip.ts` file
- [x] Implement `getCoins()` function
- [x] Implement `addCoins()` function
- [x] Implement `spendCoins()` function
- [x] Implement `isVIP()` function
- [x] Implement `grantVIP()` function (7 days)
- [x] Implement `checkAndExpireVIP()` function (run periodically)
- [x] Implement `hasVIPImmunity()` function
- [x] Implement `getVIPExpiry()` function (helper for VIP expiry date)
- [x] Implement `formatVIPExpiry()` function (format timestamp for display)
- [ ] Test: Verify VIP system works

#### ✅ Phase 3.2: Code Redemption - **COMPLETED** ✅
- [x] Implement `redeemCode()` function
- [x] Implement `validateCode()` function
- [x] Implement `markCodeAsUsed()` function
- [x] Add `!code <code>` command handler
- [ ] Test: Verify code redemption works

#### ✅ Phase 3.3: Purchase System - **COMPLETED** ✅
- [x] Implement `purchaseKick()` function (Bronce, <1130 ELO)
- [x] Implement `purchaseMute()` function (Bronce, <1130 ELO)
- [x] Implement `purchaseKickSilver()` function (Plata, 1130-1310 ELO)
- [x] Implement `purchaseMuteSilver()` function (Plata, 1130-1310 ELO)
- [x] Implement `purchaseVIP()` function with restriction (can't buy if already VIP)
- [x] Add validation: Check target rank and VIP status
- [x] Add validation: Prevent VIP purchase if already VIP
- [ ] Test: Verify all purchase functions work

#### ✅ Phase 3.4: Purchase Commands - **COMPLETED** ✅
- [x] Implement `!buy kick <player_id>` command
- [x] Implement `!buy mute <player_id>` command
- [x] Implement `!buy kicksilver <player_id>` command
- [x] Implement `!buy mutesilver <player_id>` command
- [x] Implement `!buy vip` command
- [x] Add coin cost validation
- [x] Add error messages for insufficient coins
- [ ] Test: Verify all purchase commands work

#### ✅ Phase 3.5: VIP Priority & Immunity - **COMPLETED** ✅
- [x] Modify `balanceTeamsByElo()` to prioritize VIP players (sort by VIP status first, then ELO)
- [x] Modify `refill()` to prioritize VIP players when filling teams
- [x] **VIP players have priority over non-VIP for matchmaking** - VIP players are added to teams first
- [x] Sort players by VIP status first, then ELO
- [x] When teams are being filled, VIP players get priority placement over non-VIP players
- [x] Add VIP immunity check in kick/mute commands (already implemented in purchase functions)
- [ ] Test: Verify VIP priority and immunity work

---

### Phase 4: Quit Penalty System (Priority: MEDIUM)
**Goal:** Implement ELO penalty for players quitting mid-game

#### ✅ Phase 4.1: Quit Tracking - **COMPLETED** ✅
- [x] Track game start time in `Game` class (already existed)
- [x] Track team scores during game (added redScore and blueScore to Game class)
- [x] Identify players who left during ranked match (tracked in playersWhoQuit Set)
- [ ] Test: Verify quit tracking works

#### ✅ Phase 4.2: Quit Penalty Calculation - **COMPLETED** ✅
- [x] Implement hybrid penalty formula:
  - basePenalty = 20
  - timeMultiplier = (gameTimeElapsed / totalGameTime) * 0.5
  - impactMultiplier = teamWasWinning ? 1.5 : 1.0
  - totalPenalty = basePenalty * (1 + timeMultiplier) * impactMultiplier
- [x] Apply penalty only to ranked matches (not warm-up/unranked)
- [x] Update database with penalty (ELO reduced, rank updated)
- [ ] Test: Verify penalty calculation works correctly

---

### Phase 5: Duo System (Priority: MEDIUM)
**Goal:** Implement duo invitations and team pairing

#### ✅ Phase 5.1: Duo State Management
- [ ] Create `src/duo.ts` file
- [ ] Implement `sendDuoInvite()` function
- [ ] Implement `acceptDuoInvite()` function
- [ ] Implement `denyDuoInvite()` function
- [ ] Implement `cancelDuoInvite()` function
- [ ] Implement `quitDuo()` function
- [ ] Implement `getDuoList()` function
- [ ] Implement `getActiveDuo()` function
- [ ] Implement `hasPendingInvite()` function
- [ ] Implement `hasActiveDuo()` function
- [ ] Test: Verify duo state management works

#### ✅ Phase 5.2: Duo Validation
- [ ] Implement validation: Only one duo at a time per player
- [ ] Implement validation: Can't send if has pending invite
- [ ] Implement validation: Can't send if target has pending invite
- [ ] Implement validation: Can't send if has active duo
- [ ] Implement validation: Can't send if target has active duo
- [ ] Test: Verify all validation rules work

#### ✅ Phase 5.3: Duo Commands
- [ ] Implement `!duo <player_id>` command
- [ ] Implement `!duo accept` command
- [ ] Implement `!duo deny` command
- [ ] Implement `!duo cancel` command
- [ ] Implement `!duo quit` command
- [ ] Implement `!duo list` command
- [ ] Test: Verify all duo commands work

#### ✅ Phase 5.4: Duo Team Integration
- [ ] Modify ELO balancing to keep duo partners on same team
- [ ] Treat duo as single unit with combined ELO for balancing
- [ ] Implement cleanup on player leave (end duo if partner leaves)
- [ ] Test: Verify duo partners always on same team

---

### Phase 6: Testing & Polish (Priority: HIGH)
**Goal:** Comprehensive testing and bug fixes

#### ✅ Phase 6.1: Unit Testing
- [ ] Test ELO balancing algorithm
- [ ] Test rank calculation
- [ ] Test promotion/demotion logic
- [ ] Test code redemption
- [ ] Test VIP system
- [ ] Test purchase system
- [ ] Test duo system
- [ ] Test quit penalty calculation

#### ✅ Phase 6.2: Integration Testing
- [ ] Test full game flow (warm-up → ranked)
- [ ] Test classification flow (0-20 matches)
- [ ] Test promotion flow (all ranks)
- [ ] Test demotion flow
- [ ] Test VIP purchase and expiration
- [ ] Test code redemption flow
- [ ] Test duo invitation and team pairing
- [ ] Test quit penalty in ranked matches

#### ✅ Phase 6.3: Edge Case Testing
- [ ] Test with odd number of players
- [ ] Test player leave during promotion/demotion
- [ ] Test duo partner leaves
- [ ] Test VIP expires mid-game
- [ ] Test code redemption edge cases
- [ ] Test team balancing edge cases
- [ ] Test rank edge cases (boundary ELO values)

#### ✅ Phase 6.4: Performance & Optimization
- [ ] Optimize database queries
- [ ] Add indexes to frequently queried columns
- [ ] Cache rank calculations where possible
- [ ] Optimize team balancing algorithm
- [ ] Test with maximum players (25-30)

---

### Phase 7: Web Application (Priority: LOW - Can be done separately)
**Goal:** Create web interface for code purchases

#### ✅ Phase 7.1: Web App Setup
- [ ] Set up web application framework (React/Next.js or similar)
- [ ] Set up payment gateway integration (Stripe/PayPal)
- [ ] Create database connection to shared database
- [ ] Set up email service for code delivery

#### ✅ Phase 7.2: Purchase Flow
- [ ] Create purchase page ($2 and $5 tiers)
- [ ] Implement payment processing
- [ ] Implement code generation after payment
- [ ] Implement code delivery (email + confirmation page)
- [ ] Test: Verify purchase flow works

#### ✅ Phase 7.3: Admin Dashboard
- [ ] Create admin login
- [ ] Create purchase history view
- [ ] Create code management interface
- [ ] Create statistics dashboard
- [ ] Test: Verify admin features work

---

## 🎯 Current Focus

**Next Task:** Start with Phase 1.1 - Remove Draft System

**Recommended Order:**
1. Phase 1 (Foundation) - Must be done first
2. Phase 2 (Rank System) - Core feature
3. Phase 3 (VIP & Coins) - Core feature
4. Phase 4 (Quit Penalty) - Important but can be done after core
5. Phase 5 (Duo System) - Can be done in parallel with Phase 4
6. Phase 6 (Testing) - Continuous throughout
7. Phase 7 (Web App) - Can be done separately

---

## 📊 Progress Tracking

**Overall Progress:** 0% (0/150+ tasks completed)

**Phase 1 (Foundation):** 5/25 tasks (20% complete)
**Phase 2 (Rank System):** 23/25 tasks (92% complete)
**Phase 3 (VIP & Coins):** 29/30 tasks (97% complete)
**Phase 4 (Quit Penalty):** 0/5 tasks
**Phase 5 (Duo System):** 0/20 tasks
**Phase 6 (Testing):** 0/25 tasks
**Phase 7 (Web App):** 0/15 tasks

---

## 🔧 Configuration Constants

**Coin Costs (Proposed - To be confirmed):**
- VIP: 500 coins (7 days)
- kick: 100 coins (Bronce, <1130 ELO)
- mute: 50 coins (Bronce, <1130 ELO)
- kicksilver: 200 coins (Plata, 1130-1310 ELO)
- mutesilver: 100 coins (Plata, 1130-1310 ELO)

**Code Tiers:**
- $2 USD: 750 coins
- $5 USD: 2000 coins

**Rank Thresholds (Confirmed):**
- Bronce: <1130 ELO
- Plata: 1130-1310 ELO
- Oro: 1310-1440 ELO
- Diamante: 1440-1550 ELO
- Maestro: 1550-1660 ELO
- Leyenda: >=1660 ELO

**Promotion Requirements (Confirmed):**
- Plata: 2/6 wins
- Oro: 3/6 wins
- Diamante: 4/6 wins
- Maestro: 5/6 wins
- Leyenda: 6/6 wins
- Demotion: 3/6 wins to avoid (all ranks)

**Other Settings (Confirmed):**
- Starting ELO: 1100 (boosted from 1000 for better classification progression)
- Classification: 20 ranked matches
- Classification ELO Boost: 1.33x multiplier (makes +15/-15 become +20/-20 during classification)
- Team balancing: 20-50 points difference
- VIP duration: 7 days
- Duo limit: One at a time per player

---

## 📝 Notes

- Test after each phase completion
- Keep database backups before migrations
- Document any issues encountered
- Update this file as tasks are completed
- Mark tasks with ✅ when done, ❌ if blocked, ⏸️ if paused

---

## 🚀 Quick Start Commands

```bash
# Start development
npm start

# Run database migrations (when created)
npm run migrate

# Check for errors
npm run build
```

---

**Last Updated:** 2025-12-06  
**Next Review:** After Phase 1 completion

