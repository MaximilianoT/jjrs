# Implementation Plan: AnarchyHaxball Features

## Overview
This document outlines the implementation plan for transforming the server into a 6vs6 Real Soccer experience with VIP system, rank system, and duo functionality.

---

## 1. Remove Draft System & Implement ELO-Based Auto-Balancing

### Current State
- Draft system in `src/draft/` and `src/chooser.ts`
- Teams manually selected via draft process

### Changes Required

#### 1.1 Remove Draft System
- **Files to modify:**
  - `src/chooser.ts` - Remove draft logic, `duringDraft` checks
  - `src/command.ts` - Remove `!draft` command
  - `index.ts` - Remove draft-related imports and logic
- **Files to delete (optional):**
  - `src/draft/draft.ts`
  - `src/draft/draft.hbs`

#### 1.2 Implement ELO-Based Team Balancing
- **Algorithm:**
  - Sort players by ELO (descending)
  - Use greedy algorithm: assign highest ELO player to team with lower total ELO
  - Continue until all players assigned
  - Target: Keep team ELO totals within 20-50 points difference (CONFIRMED)
- **Location:** `src/chooser.ts`
- **Function:** `balanceTeamsByElo(players: PlayerAugmented[])`
- **Trigger:** 
  - On game start (when enough players: 12 for 6v6)
  - On player join/leave (rebalance if needed)
  - After game ends (before next game)

#### 1.3 Database Changes
- No changes needed (ELO already stored in `players` table)

---

## 2. Remove Offside System

### Current State
- Offside checking in `src/offside.ts`
- Offside discs in `src/settings.ts`

### Changes Required

#### 2.1 Remove Offside Logic
- **Files to modify:**
  - `src/offside.ts` - Comment out or remove offside checks
  - `index.ts` - Remove `handleLastTouch` calls related to offside
  - `src/settings.ts` - Remove `offsideDiscs` (optional, keep for map compatibility)
- **Function to disable:**
  - `handleLastTouch()` in `index.ts` - Remove offside checking logic
  - Keep ball touch tracking for other features (goals, assists)

#### 2.2 Map Considerations
- Offside discs in map may still exist but won't be functional
- No map changes required if keeping discs for visual purposes

---

## 3. VIP & Coins System

### 3.1 Database Schema Changes

#### New Tables:

**`codes` table:**
```sql
CREATE TABLE "codes" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL UNIQUE,
    "coins" INTEGER NOT NULL,
    "used" INTEGER DEFAULT 0,  -- 0 = unused, 1 = used
    "used_by_auth" TEXT,       -- auth of user who redeemed
    "used_at" INTEGER,          -- timestamp
    "created_at" INTEGER        -- timestamp
);
```

**`users` table (extend existing `players` table or create new):**
```sql
-- Add to existing players table:
ALTER TABLE "players" ADD COLUMN "coins" INTEGER DEFAULT 0;
ALTER TABLE "players" ADD COLUMN "vip_until" INTEGER;  -- timestamp, NULL if not VIP
ALTER TABLE "rank" TEXT;  -- Bronce, Plata, Oro, Diamante, Maestro, Leyenda
ALTER TABLE "in_promotion" INTEGER DEFAULT 0;  -- 0/1 boolean
ALTER TABLE "in_demotion" INTEGER DEFAULT 0;   -- 0/1 boolean
ALTER TABLE "promotion_wins" INTEGER DEFAULT 0;
ALTER TABLE "promotion_matches" INTEGER DEFAULT 0;
ALTER TABLE "demotion_wins" INTEGER DEFAULT 0;
ALTER TABLE "demotion_matches" INTEGER DEFAULT 0;
```

**`vip_purchases` table (optional, for tracking):**
```sql
CREATE TABLE "vip_purchases" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "auth" TEXT NOT NULL,
    "purchased_at" INTEGER,
    "expires_at" INTEGER,
    "coins_spent" INTEGER
);
```

### 3.2 Code Implementation

#### 3.2.1 Code Redemption System
- **File:** `src/vip.ts` (new file)
- **Functions:**
  - `redeemCode(auth: string, code: string): Promise<{success: boolean, coins: number, message: string}>`
  - `validateCode(code: string): Promise<boolean>`
  - `markCodeAsUsed(code: string, auth: string): Promise<void>`

#### 3.2.2 Coins Management
- **File:** `src/vip.ts`
- **Functions:**
  - `getCoins(auth: string): Promise<number>`
  - `addCoins(auth: string, amount: number): Promise<void>`
  - `spendCoins(auth: string, amount: number): Promise<boolean>`

#### 3.2.3 VIP Status Management
- **File:** `src/vip.ts`
- **Functions:**
  - `isVIP(auth: string): Promise<boolean>`
  - `grantVIP(auth: string, days: number): Promise<void>`
  - `checkAndExpireVIP(): Promise<void>` (run periodically)
  - `hasVIPImmunity(auth: string): Promise<boolean>`

#### 3.2.4 Purchase System
- **File:** `src/vip.ts`
- **Functions:**
  - `purchaseKick(auth: string, targetAuth: string): Promise<boolean>`
  - `purchaseMute(auth: string, targetAuth: string): Promise<boolean>`
  - `purchaseKickSilver(auth: string, targetAuth: string): Promise<boolean>`
  - `purchaseMuteSilver(auth: string, targetAuth: string): Promise<boolean>`
  - `purchaseVIP(auth: string): Promise<{success: boolean, message: string}>`
- **VIP Purchase Restrictions:**
  - **Cannot buy VIP if already VIP:** Check if `vip_until > currentTimestamp`
  - **Must wait until VIP expires:** Player must wait until `vip_until` timestamp passes
  - **Error message:** "You already have VIP status. Wait until it expires to purchase again."
  - **Implementation:** 
    ```typescript
    if (await isVIP(auth)) {
      const vipUntil = await getVIPExpiry(auth);
      return {
        success: false,
        message: `You already have VIP status until ${formatDate(vipUntil)}. Wait until it expires to purchase again.`
      };
    }
    ```

#### 3.2.5 Command Handlers
- **File:** `src/command.ts`
- **New commands:**
  - `!code <code>` - Redeem code
  - `!buy kick <player_id>` - Kick Bronce non-VIP (ELO <1130)
  - `!buy mute <player_id>` - Mute Bronce non-VIP (ELO <1130)
  - `!buy kicksilver <player_id>` - Kick Plata non-VIP (ELO 1130-1310)
  - `!buy mutesilver <player_id>` - Mute Plata non-VIP (ELO 1130-1310)
  - `!buy vip` - Purchase 7-day VIP status
    - **Restriction:** Cannot purchase if already VIP
    - **Error:** "You already have VIP status. Wait until it expires to purchase again."
    - **Shows expiry date:** If VIP active, shows when it expires

#### 3.2.6 VIP Priority System
- **File:** `src/chooser.ts`
- **Modify:** `addToGame()` function
- **Logic:** VIP players get priority when teams are being filled
- **Implementation:** Sort players by VIP status first, then ELO

#### 3.2.7 VIP Immunity
- **File:** `src/command.ts`
- **Check:** Before executing kick/mute commands, verify target is not VIP

### 3.3 Coin Costs (PROPOSED - TO BE CONFIRMED)

**Purchase Costs:**
- `vip`: **500 coins** (7 days VIP status)
- `kick`: **100 coins** (kick bronze non-VIP)
- `mute`: **50 coins** (mute bronze non-VIP)
- `kicksilver`: **200 coins** (kick silver non-VIP)
- `mutesilver`: **100 coins** (mute silver non-VIP)

**Code Tiers:**

**$2 USD Tier: 750 coins**
- Value breakdown:
  - VIP (7 days): 500 coins
  - Remaining: 250 coins
  - Can buy: 2-3 kicks OR 5 mutes OR 1 kicksilver + 1 mute
  - Total: VIP + 2-3 kicks/mutes (as requested)

**$5 USD Tier: 2000 coins** (2.67x value of $2 tier)
- Value breakdown:
  - 4x VIP (28 days total): 2000 coins
  - OR VIP + 15 kicks: 2000 coins
  - OR VIP + 30 mutes: 2000 coins
  - OR VIP + 7 kicksilver: 2000 coins
  - OR Mix: VIP + various combinations
  - **Very attractive value** - nearly 3x the $2 tier

**Alternative $5 Tier (Even More Attractive): 2500 coins** (3.33x value)
- Even better value proposition
- 5x VIP (35 days total): 2500 coins
- OR VIP + 20 kicks: 2500 coins
- OR VIP + 40 mutes: 2500 coins

### 3.4 Web-Based Code Generation System

**Architecture:** External web application (similar to ar.jakjus.com)

#### 3.4.1 Web Application Components

**Frontend (Web Interface):**
- Payment integration (Stripe, PayPal, or similar)
- Code generation interface
- Admin dashboard for code management
- User purchase flow ($2 USD or $5 USD tiers)

**Backend (API/Server):**
- Payment processing
- Code generation service
- Database for codes and purchases
- API endpoints for code validation

**Database Schema (Web App):**
```sql
CREATE TABLE "purchases" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "user_email" TEXT,
    "amount_usd" REAL NOT NULL,
    "coins" INTEGER NOT NULL,
    "payment_id" TEXT UNIQUE,  -- Payment processor transaction ID
    "status" TEXT NOT NULL,     -- 'pending', 'completed', 'failed'
    "created_at" INTEGER,
    "completed_at" INTEGER
);

CREATE TABLE "codes" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "code" TEXT NOT NULL UNIQUE,
    "coins" INTEGER NOT NULL,
    "purchase_id" INTEGER,      -- Link to purchase
    "used" INTEGER DEFAULT 0,   -- 0 = unused, 1 = used
    "used_by_auth" TEXT,        -- Haxball auth of user who redeemed
    "used_at" INTEGER,          -- Timestamp
    "created_at" INTEGER,
    "expires_at" INTEGER,        -- Optional expiration
    FOREIGN KEY("purchase_id") REFERENCES "purchases"("id")
);
```

#### 3.4.2 Code Generation Process

**Step 1: User Purchase**
1. User visits web interface
2. Selects tier ($2 USD = 750 coins or $5 USD = 2000 coins)
3. Enters payment information
4. Payment processed via payment gateway

**Step 2: Code Generation**
```typescript
// Code generation function
function generateCode(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const length = 16;
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// After successful payment
async function createCodeAfterPurchase(purchaseId: number, coins: number) {
  const code = generateCode();
  // Ensure uniqueness
  while (await codeExists(code)) {
    code = generateCode();
  }
  
  await db.run(`
    INSERT INTO codes (code, coins, purchase_id, created_at)
    VALUES (?, ?, ?, ?)
  `, [code, coins, purchaseId, Date.now()]);
  
  return code;
}
```

**Step 3: Code Delivery**
- Email code to user
- Display code on confirmation page
- Optional: Send code via SMS or other method

#### 3.4.3 Integration with Haxball Server

**Option A: Shared Database (Recommended)**
- Web app and Haxball server share the same database
- Haxball server directly queries `codes` table
- Simple and secure

**Option B: API Integration**
- Web app exposes API endpoint
- Haxball server calls API to validate codes
- More complex but allows separation

**Option C: Database Sync**
- Web app writes to its own database
- Periodic sync to Haxball server database
- Good for high availability

#### 3.4.4 Code Validation in Haxball Server

**File:** `src/vip.ts`

```typescript
export const redeemCode = async (auth: string, code: string) => {
  // Check if code exists and is unused
  const codeData = await db.get(
    "SELECT * FROM codes WHERE code = ? AND used = 0",
    [code.toUpperCase()]
  );
  
  if (!codeData) {
    return {
      success: false,
      message: "Invalid or already used code."
    };
  }
  
  // Check expiration (if applicable)
  if (codeData.expires_at && codeData.expires_at < Date.now()) {
    return {
      success: false,
      message: "Code has expired."
    };
  }
  
  // Grant coins
  await addCoins(auth, codeData.coins);
  
  // Mark code as used
  await db.run(
    "UPDATE codes SET used = 1, used_by_auth = ?, used_at = ? WHERE code = ?",
    [auth, Date.now(), code]
  );
  
  return {
    success: true,
    message: `Code redeemed! You received ${codeData.coins} coins.`,
    coins: codeData.coins
  };
};
```

#### 3.4.5 Web Application Features

**User Features:**
- Purchase codes ($2 or $5 tiers)
- View purchase history
- Resend code email
- Support/contact form

**Admin Features:**
- View all purchases
- Generate codes manually (if needed)
- View code usage statistics
- Refund/void codes
- Export codes for manual distribution

**Security Features:**
- Rate limiting on code redemption
- Code uniqueness validation
- Payment fraud detection
- HTTPS/SSL encryption
- Input validation and sanitization

#### 3.4.6 Technology Stack Recommendations

**Frontend:**
- React/Next.js or Vue.js
- Payment: Stripe, PayPal, or MercadoPago (for Latin America)

**Backend:**
- Node.js/Express or Python/Flask
- Same database as Haxball server (SQLite or PostgreSQL)

**Hosting:**
- VPS (same as Haxball server) or
- Cloud platform (Heroku, Vercel, Railway)

#### 3.4.7 Implementation Steps

1. **Set up web application**
   - Create frontend for purchases
   - Integrate payment gateway
   - Set up backend API

2. **Database setup**
   - Create `purchases` and `codes` tables
   - Link to existing Haxball database

3. **Code generation**
   - Implement secure code generation
   - Ensure uniqueness
   - Store in database

4. **Payment processing**
   - Integrate payment gateway
   - Handle webhooks for payment confirmation
   - Generate codes after successful payment

5. **Code delivery**
   - Email system for code delivery
   - Confirmation page display

6. **Haxball server integration**
   - Implement `redeemCode()` function
   - Add `!code` command handler
   - Test code redemption

#### 3.4.8 Example Flow

```
User Flow:
1. User visits ar.jakjus.com (or your domain)
2. Selects $5 USD tier (2000 coins)
3. Enters payment info → Payment processed
4. Code generated: "A7B9C2D4E5F6G7H8"
5. Code emailed to user + displayed on page
6. User joins Haxball server
7. Types: "!code A7B9C2D4E5F6G7H8"
8. Server validates code → Grants 2000 coins
9. Code marked as used
```

#### 3.4.9 Security Considerations

- **Code Format:** 16-character alphanumeric (sufficient entropy)
- **Uniqueness:** Check database before generating
- **Rate Limiting:** Limit redemption attempts per user
- **Expiration:** Optional expiration dates for codes
- **Logging:** Log all redemption attempts
- **Validation:** Server-side validation only (never trust client)

---

## 4. Rank System

### 4.1 Database Schema

#### Rank Configuration Table:
```sql
CREATE TABLE "rank_config" (
    "rank" TEXT PRIMARY KEY,
    "min_elo" INTEGER NOT NULL,
    "max_elo" INTEGER,  -- NULL for highest rank (Leyenda)
    "promotion_matches" INTEGER DEFAULT 6,
    "promotion_wins_required" INTEGER DEFAULT 3,
    "demotion_matches" INTEGER DEFAULT 6,
    "demotion_wins_required" INTEGER DEFAULT 3
);
```

**Initial Data:**
```sql
INSERT INTO rank_config VALUES ('Bronce', 0, 1129, 6, 2, 6, 3);        -- <1130 (no promotion from Bronce)
INSERT INTO rank_config VALUES ('Plata', 1130, 1309, 6, 2, 6, 3);     -- 1130-1310 (promote: 2/6 wins)
INSERT INTO rank_config VALUES ('Oro', 1310, 1439, 6, 3, 6, 3);       -- 1310-1440 (promote: 3/6 wins)
INSERT INTO rank_config VALUES ('Diamante', 1440, 1549, 6, 4, 6, 3); -- 1440-1550 (promote: 4/6 wins)
INSERT INTO rank_config VALUES ('Maestro', 1550, 1659, 6, 5, 6, 3);   -- 1550-1660 (promote: 5/6 wins)
INSERT INTO rank_config VALUES ('Leyenda', 1660, NULL, 6, 6, 6, 3);   -- >=1660 (promote: 6/6 wins)
```

**Promotion Requirements (CONFIRMED):**
- **Plata:** 2/6 wins (33% win rate) - Easy entry, allows progression from Bronce
- **Oro:** 3/6 wins (50% win rate) - Moderate, balanced requirement
- **Diamante:** 4/6 wins (67% win rate) - Challenging, filters inconsistent players
- **Maestro:** 5/6 wins (83% win rate) - Very challenging, elite tier requirement
- **Leyenda:** 6/6 wins (100% win rate) - Extremely difficult, ensures maximum prestige

**Demotion Requirements:**
- All ranks: 3/6 wins to avoid demotion (50% win rate to stay)

**Difficulty Analysis:**
- ✅ **Well-balanced progressive difficulty curve**
- ✅ **Leyenda (6/6) creates true prestige** - appropriate for highest rank
- ✅ **Prevents boredom** - long-term goals for top players
- ✅ **Entry accessible** - Plata (2/6) allows new players to progress

**Rank ELO Ranges:**
- **Bronce:** <1130 ELO
- **Plata:** 1130-1310 ELO
- **Oro:** 1310-1440 ELO
- **Diamante:** 1440-1550 ELO
- **Maestro:** 1550-1660 ELO
- **Leyenda:** >=1660 ELO

#### Players Table Extensions (already mentioned in 3.1):
- `rank` TEXT
- `in_promotion` INTEGER
- `in_demotion` INTEGER
- `promotion_wins` INTEGER
- `promotion_matches` INTEGER
- `demotion_wins` INTEGER
- `demotion_matches` INTEGER

### 4.2 Rank Calculation Logic

#### 4.2.1 Rank Assignment
- **File:** `src/rank.ts` (new file)
- **Functions:**
  - `calculateRank(elo: number): Promise<string>` - Get rank based on ELO
  - `updatePlayerRank(auth: string): Promise<void>` - Update player's rank
  - `checkPromotionEligibility(auth: string): Promise<boolean>` - Check if player can enter promotion
  - `checkDemotionEligibility(auth: string): Promise<boolean>` - Check if player can enter demotion

#### 4.2.2 Promotion System
- **File:** `src/rank.ts`
- **Logic:**
  - When player reaches min ELO for next rank → enter promotion
  - Track wins/matches in promotion
  - On game end: if in promotion, check if won 3/6 → promote
  - If lost promotion (didn't win 3/6) → stay in current rank, reduce ELO
- **Functions:**
  - `enterPromotion(auth: string): Promise<void>`
  - `handlePromotionResult(auth: string, won: boolean): Promise<void>`
  - `exitPromotion(auth: string, promoted: boolean): Promise<void>`

#### 4.2.3 Demotion System
- **File:** `src/rank.ts`
- **Logic:**
  - When player drops below min ELO for current rank → enter demotion
  - Track wins/matches in demotion
  - On game end: if in demotion, check if won 3/6 → stay in rank
  - If lost demotion (didn't win 3/6) → demote to previous rank
- **Functions:**
  - `enterDemotion(auth: string): Promise<void>`
  - `handleDemotionResult(auth: string, won: boolean): Promise<void>`
  - `exitDemotion(auth: string, demoted: boolean): Promise<void>`

#### 4.2.4 Integration with Game End
- **File:** `src/chooser.ts` or `src/elo.ts`
- **Modify:** `handleWin()` function
- **After ELO update:**
  1. Check if player should enter promotion/demotion
  2. If already in promotion/demotion, update counters
  3. Check if promotion/demotion completed
  4. Update rank accordingly

### 4.3 Commands

#### 4.3.1 !rank
- **File:** `src/command.ts`
- **Function:** `handleRankCommand(player: PlayerAugmented)`
- **Output:** Private message showing:
  - Current rank
  - Current ELO
  - ELO needed for next rank
  - Promotion/Demotion status (if applicable)
  - Progress (e.g., "2/6 wins in promotion")

#### 4.3.2 !showrank
- **File:** `src/command.ts`
- **Function:** `handleShowRankCommand(player: PlayerAugmented)`
- **Output:** Public message showing player's rank
- **Cooldown:** Implement cooldown system (e.g., 30 seconds per player)
- **Storage:** Track last use in memory or database

#### 4.3.3 !rankinfo
- **File:** `src/command.ts`
- **Function:** `handleRankInfoCommand()`
- **Output:** Public message showing:
  - All ranks
  - ELO requirements for each rank
  - Promotion/Demotion match requirements

### 4.4 Rank Display
- **Consideration:** Add rank prefix/suffix to player names or avatars
- **File:** `src/welcome.ts` or `index.ts`
- **Function:** Update player display when rank changes

---

## 5. Duo System

### 5.1 Database Schema

#### `duos` table:
```sql
CREATE TABLE "duos" (
    "id" INTEGER PRIMARY KEY AUTOINCREMENT,
    "player1_auth" TEXT NOT NULL,
    "player2_auth" TEXT,
    "status" TEXT NOT NULL,  -- 'pending', 'active', 'cancelled'
    "inviter_auth" TEXT NOT NULL,
    "invitee_auth" TEXT NOT NULL,
    "created_at" INTEGER,
    "accepted_at" INTEGER
);
```

#### Players Table Extension:
```sql
ALTER TABLE "players" ADD COLUMN "duo_partner_auth" TEXT;  -- NULL if no duo
```

### 5.2 Duo Logic

#### 5.2.1 Duo State Management
- **File:** `src/duo.ts` (new file)
- **Functions:**
  - `sendDuoInvite(inviterAuth: string, inviteeAuth: string): Promise<{success: boolean, message: string}>`
  - `acceptDuoInvite(playerAuth: string): Promise<{success: boolean, message: string}>`
  - `denyDuoInvite(playerAuth: string): Promise<{success: boolean, message: string}>`
  - `cancelDuoInvite(inviterAuth: string): Promise<{success: boolean, message: string}>`
  - `quitDuo(playerAuth: string): Promise<{success: boolean, message: string}>`
  - `getDuoList(): Promise<Array<{player1: string, player2: string}>>`
  - `getActiveDuo(auth: string): Promise<string | null>` - Get partner auth
  - `hasPendingInvite(auth: string): Promise<boolean>`
  - `hasActiveDuo(auth: string): Promise<boolean>`

#### 5.2.2 Validation Rules (CONFIRMED)
- **Only one duo at a time per player** ✅
- Player can only have one pending invite (as inviter or invitee)
- Player cannot send invite if they have pending invite
- Player cannot send invite if target has pending invite
- Player cannot send invite if they have active duo
- Player cannot send invite if target has active duo

#### 5.2.3 Team Balancing Integration
- **File:** `src/chooser.ts`
- **Modify:** ELO balancing algorithm
- **Logic:** 
  - If two players are in a duo, they must be on the same team
  - When balancing teams, treat duo as a single unit with combined ELO
  - Ensure duo partners are always on same team

### 5.3 Commands

#### 5.3.1 !duo <player_id>
- **File:** `src/command.ts`
- **Function:** `handleDuoInviteCommand(player: PlayerAugmented, targetId: number)`
- **Validation:**
  - Check if player has pending invite
  - Check if target exists and is online
  - Check if target has pending invite
  - Check if either player has active duo
- **Action:** Create pending duo invite

#### 5.3.2 !duo accept
- **File:** `src/command.ts`
- **Function:** `handleDuoAcceptCommand(player: PlayerAugmented)`
- **Action:** Accept pending invite, create active duo

#### 5.3.3 !duo deny
- **File:** `src/command.ts`
- **Function:** `handleDuoDenyCommand(player: PlayerAugmented)`
- **Action:** Reject pending invite, mark as cancelled

#### 5.3.4 !duo cancel
- **File:** `src/command.ts`
- **Function:** `handleDuoCancelCommand(player: PlayerAugmented)`
- **Action:** Cancel invite sent by player

#### 5.3.5 !duo quit
- **File:** `src/command.ts`
- **Function:** `handleDuoQuitCommand(player: PlayerAugmented)`
- **Action:** End active duo for both players

#### 5.3.6 !duo list
- **File:** `src/command.ts`
- **Function:** `handleDuoListCommand()`
- **Output:** Show all active duos (player names)

### 5.4 Duo Cleanup
- **File:** `src/duo.ts`
- **Function:** `cleanupDuosOnPlayerLeave(auth: string)`
- **Trigger:** `onPlayerLeave` event
- **Action:** 
  - If player had pending invite → cancel it
  - If player had active duo → end it, notify partner

---

## 6. Implementation Order & Dependencies

### Phase 1: Foundation (Remove/Disable Features)
1. ✅ Remove draft system
2. ✅ Remove offside system
3. ✅ Implement ELO-based team balancing

### Phase 2: Database Setup
1. ✅ Create database migration script
2. ✅ Add new tables (codes, rank_config, duos)
3. ✅ Extend players table (coins, vip, rank fields)

### Phase 3: Rank System
1. ✅ Implement rank calculation
2. ✅ Implement promotion/demotion logic
3. ✅ Add rank commands (!rank, !showrank, !rankinfo)
4. ✅ Integrate with game end/ELO system

### Phase 4: VIP & Coins System
1. ✅ Implement code redemption
2. ✅ Implement coins management
3. ✅ Implement VIP status system
4. ✅ Implement purchase system
5. ✅ Add VIP commands (!code, !buy)
6. ✅ Integrate VIP priority in team selection

### Phase 5: Duo System
1. ✅ Implement duo state management
2. ✅ Add duo commands
3. ✅ Integrate duo with team balancing
4. ✅ Add cleanup on player leave

### Phase 6: Testing & Polish
1. ✅ Test all systems individually
2. ✅ Test integration between systems
3. ✅ Add error handling and edge cases
4. ✅ Performance optimization

---

## 7. Files to Create/Modify

### New Files:
- `src/vip.ts` - VIP and coins system
- `src/rank.ts` - Rank system logic
- `src/duo.ts` - Duo system logic
- `src/db-migrations.ts` - Database migration script
- `IMPLEMENTATION_PLAN.md` - This file

### Files to Modify:
- `src/db.ts` - Add new tables and migrations
- `src/chooser.ts` - Remove draft, add ELO balancing, VIP priority, duo support
- `src/command.ts` - Add all new commands
- `src/elo.ts` - Integrate rank system
- `src/offside.ts` - Disable offside checks
- `index.ts` - Remove draft imports, add new system initializations
- `config.ts` - No changes needed

### Files to Delete (Optional):
- `src/draft/draft.ts`
- `src/draft/draft.hbs`

---

## 8. Configuration & Constants

### Coin Costs (PROPOSED - TO BE CONFIRMED):
```typescript
export const coinCosts = {
  kick: 100,        // Kick Bronce non-VIP player (ELO <1130)
  mute: 50,         // Mute Bronce non-VIP player (ELO <1130)
  kicksilver: 200,  // Kick Plata non-VIP player (ELO 1130-1310)
  mutesilver: 100,  // Mute Plata non-VIP player (ELO 1130-1310)
  vip: 500,         // 7 days VIP status
};

export const codeTiers = {
  tier2usd: 750,    // $2 USD = 750 coins
  tier5usd: 2000,   // $5 USD = 2000 coins (2.67x value)
  // Alternative: tier5usd: 2500,  // Even more attractive (3.33x value)
};
```

**Value Analysis:**

**$2 USD Tier (750 coins):**
- VIP (7 days): 500 coins
- Remaining: 250 coins
- Can buy: 2-3 kicks (200-300) OR 5 mutes (250) OR 1 kicksilver (200) + 1 mute (50)
- **Perfect for:** VIP + a few kicks/mutes ✅

**$5 USD Tier (2000 coins):**
- **2.67x value** compared to $2 tier
- Options:
  - 4x VIP (28 days total): 2000 coins
  - VIP + 15 kicks: 2000 coins
  - VIP + 30 mutes: 2000 coins
  - VIP + 7 kicksilver: 2000 coins
  - Mix: VIP + various combinations
- **Very attractive value** ✅

**Alternative $5 Tier (2500 coins - Even More Attractive):**
- **3.33x value** compared to $2 tier
- Options:
  - 5x VIP (35 days total): 2500 coins
  - VIP + 20 kicks: 2500 coins
  - VIP + 40 mutes: 2500 coins
- **Extremely attractive value** ✅

### Rank ELO Thresholds (CONFIRMED):
```typescript
export const rankThresholds = {
  Bronce: { min: 0, max: 1129 },        // <1130
  Plata: { min: 1130, max: 1309 },      // 1130-1310
  Oro: { min: 1310, max: 1439 },        // 1310-1440
  Diamante: { min: 1440, max: 1549 },   // 1440-1550
  Maestro: { min: 1550, max: 1659 },    // 1550-1660
  Leyenda: { min: 1660, max: null },    // >=1660
};

// Helper function to get rank from ELO
export const getRankFromElo = (elo: number): string => {
  if (elo < 1130) return 'Bronce';
  if (elo < 1310) return 'Plata';
  if (elo < 1440) return 'Oro';
  if (elo < 1550) return 'Diamante';
  if (elo < 1660) return 'Maestro';
  return 'Leyenda';
};
```

### Promotion/Demotion Settings (CONFIRMED):
```typescript
export const promotionSettings = {
  matches: 6,
  // Promotion wins required varies by rank:
  promotionWins: {
    Bronce: 0,      // No promotion from Bronce (entry rank)
    Plata: 2,       // 2/6 wins (33%)
    Oro: 3,         // 3/6 wins (50%)
    Diamante: 4,    // 4/6 wins (67%)
    Maestro: 5,     // 5/6 wins (83%)
    Leyenda: 6,     // 6/6 wins (100%)
  },
  // Demotion: same for all ranks
  demotionWins: 3,  // 3/6 wins to avoid demotion (50%)
};
```

### Cooldowns:
```typescript
export const cooldowns = {
  showrank: 30000,  // 30 seconds
};
```

---

## 9. Testing Checklist

### ELO Balancing:
- [ ] Teams balanced correctly with similar total ELO
- [ ] Works with odd number of players
- [ ] Works when players join mid-game
- [ ] Works when players leave mid-game

### Rank System:
- [ ] Rank calculated correctly from ELO
- [ ] Promotion entered at correct ELO
- [ ] Promotion completed correctly (3/6 wins)
- [ ] Promotion failed correctly (ELO reduced, rank stays)
- [ ] Demotion entered at correct ELO
- [ ] Demotion completed correctly (stay in rank)
- [ ] Demotion failed correctly (demote to lower rank)

### VIP System:
- [ ] Code redemption works
- [ ] Codes can't be used twice
- [ ] Coins added correctly
- [ ] VIP status granted for 7 days
- [ ] VIP expires after 7 days
- [ ] VIP immunity works (can't be kicked/muted)
- [ ] VIP priority in team selection works
- [ ] Purchase commands work and deduct coins
- [ ] Cannot buy VIP if already VIP (must wait until expiry)
- [ ] Error message shows VIP expiry date when trying to buy while VIP

### Duo System:
- [ ] Invite sent correctly
- [ ] Can't send multiple invites
- [ ] Can't invite if target has pending invite
- [ ] Accept/deny works
- [ ] Cancel works
- [ ] Quit works
- [ ] Duo partners always on same team
- [ ] Cleanup on player leave works

---

## 10. Notes & Considerations

### Security:
- Validate all user inputs
- Sanitize code strings
- Prevent SQL injection
- Rate limit commands if needed

### Performance:
- Cache rank calculations
- Batch database queries where possible
- Index database columns used in queries

### Edge Cases:
- What happens if player leaves during promotion/demotion?
- What happens if duo partner leaves?
- What happens if VIP expires mid-game?
- What if code generation system needs to be implemented?

### Future Enhancements:
- Admin panel for code generation
- Statistics tracking
- Leaderboards
- Rank history
- Duo statistics

---

## 12. Player Quit Penalty System

### Current State
- **❌ NOT IMPLEMENTED:** No ELO penalty for players quitting mid-game
- `handlePlayerLeaveOrAFK()` in `src/chooser.ts` only handles team balancing and game cancellation
- No ELO reduction logic for quitters

### Changes Required

#### 12.1 Track Players in Active Game
- **File:** `src/chooser.ts` or `src/elo.ts`
- **Logic:** 
  - When game starts (ranked match), store all players in `game.holdPlayers` (already exists)
  - Track which players left during the game
  - On game end, check if any players from `holdPlayers` are missing

#### 12.2 Implement Quit Penalty
- **File:** `src/elo.ts` (new function)
- **Function:** `penalizeQuitters(game: Game, playersAtGameEnd: PlayerAugmented[])`
- **Logic:**
  - Compare `game.holdPlayers` with current players
  - For each player who left:
    - Calculate ELO penalty (e.g., -20 to -50 ELO, or based on current ELO)
    - Apply penalty to database
    - Send message to remaining players (optional)
- **Trigger:** 
  - In `handleWin()` function, before calculating normal ELO changes
  - Or in `onTeamVictory` handler

#### 12.3 Penalty Calculation
- **Type:** Hybrid (Time-based + Team Impact-based)
- **Formula:** 
  ```
  basePenalty = 20
  timeMultiplier = (gameTimeElapsed / totalGameTime) * 0.5  // 0 to 0.5
  impactMultiplier = teamWasWinning ? 1.5 : 1.0
  
  totalPenalty = basePenalty * (1 + timeMultiplier) * impactMultiplier
  ```
- **Example Calculations:**
  - Quit early (10% of game), team losing: ~22 ELO
  - Quit mid-game (50% of game), team losing: ~30 ELO
  - Quit late (90% of game), team losing: ~38 ELO
  - Quit early (10% of game), team winning: ~33 ELO
  - Quit mid-game (50% of game), team winning: ~45 ELO
  - Quit late (90% of game), team winning: ~57 ELO
- **Implementation:**
  - Track game start time
  - Calculate elapsed time when player quits
  - Check team score at time of quit
  - Apply penalty formula

#### 12.4 Edge Cases
- What if player disconnects (network issue) vs intentional quit?
  - **Solution:** Treat all disconnects as quits (server can't distinguish)
- What if player is kicked by admin?
  - **Solution:** Don't penalize if kicked by admin (check kick reason)
- What if player leaves during draft/warm-up?
  - **Solution:** Only penalize quitters in ranked matches, not unranked/warm-up
- What if game ends before player reconnects?
  - **Solution:** Penalty still applies if they were in `holdPlayers` at game start

---

## 13. Warm-Up Match System

### Current State
- **❌ NOT IMPLEMENTED:** No specific warm-up match logic
- Current logic:
  - If `ready().length >= 12` → Ranked game with draft
  - If `ready().length < 12` → Unranked game with simple team assignment
- **Problem:** Unranked games use same settings as ranked (3 goals, 5 min)

### Changes Required

#### 13.1 Warm-Up Match Detection
- **File:** `src/chooser.ts`
- **Function:** `isWarmUpMatch(): boolean`
- **Logic:** Return `true` if `ready().length < maxTeamSize * 2` (less than 12 players)

#### 13.2 Warm-Up Match Settings
- **File:** `index.ts` or `src/chooser.ts`
- **Settings:**
  - Score limit: **3 goals** (same as ranked)
  - Time limit: **5 minutes** (same as ranked)
  - Unranked: No ELO changes
  - No draft system
  - Auto-balance teams by ELO

#### 13.3 Dynamic Game Settings
- **File:** `index.ts` or `src/chooser.ts`
- **Modify:** `onTeamVictory` or game start logic
- **Function:** `setGameSettings(isWarmUp: boolean)`
- **Logic:**
  ```typescript
  if (isWarmUp) {
    room.setScoreLimit(4);
    room.setTimeLimit(5);
    isRanked = false;
  } else {
    room.setScoreLimit(3);
    room.setTimeLimit(5);
    // normal ranked logic
  }
  ```

#### 13.4 Warm-Up Match Flow
1. **Game Start:**
   - Check player count
   - If < 12 players → Set warm-up settings (4 goals, 5 min)
   - Balance teams by ELO (no draft)
   - Start unranked match
   
2. **During Game:**
   - If players join and reach 12 → Next game will be ranked
   - If players leave → Continue as warm-up
   
3. **Game End:**
   - No ELO changes (already unranked)
   - Check player count again
   - If still < 12 → Start another warm-up match
   - If >= 12 → Start ranked match

#### 13.5 Integration Points
- **File:** `src/chooser.ts` - `onTeamVictory` handler
- **Modify:** Check player count before setting game type
- **Message:** Send "Warm-up match" message when starting warm-up

---

## 14. Classification System (Unranked → Ranked)

### Current State
- **❌ NOT IMPLEMENTED:** All players immediately have a rank based on ELO
- New players start with 1200 ELO (from `src/db.ts`)
- No placement matches or classification period

### Changes Required

#### 14.1 Database Schema Changes

**Players Table Extension:**
```sql
ALTER TABLE "players" ADD COLUMN "ranked_matches_played" INTEGER DEFAULT 0;
ALTER TABLE "players" ADD COLUMN "is_classified" INTEGER DEFAULT 0;  -- 0 = unranked, 1 = ranked
ALTER TABLE "players" ADD COLUMN "classification_start_elo" INTEGER;  -- ELO when classification started
```

#### 14.2 Database Initialization Update

**File:** `src/db.ts`
- **Current:** New players start with 1200 ELO (line 51)
- **Change:** Update to 1000 ELO for new players
- **Code change:**
  ```typescript
  // Change from:
  await db.run("INSERT INTO players(auth, name, elo) VALUES (?, ?, ?)", [
    p.auth,
    p.name,
    1200,  // OLD
  ]);
  
  // To:
  await db.run("INSERT INTO players(auth, name, elo, is_classified, ranked_matches_played) VALUES (?, ?, ?, ?, ?)", [
    p.auth,
    p.name,
    1000,  // NEW: 1000 ELO
    0,     // is_classified = 0 (unranked)
    0,     // ranked_matches_played = 0
  ]);
  ```

#### 14.3 Classification Logic

**File:** `src/rank.ts` (new file or extend existing)

**Functions:**
- `isClassified(auth: string): Promise<boolean>` - Check if player has completed 20 matches
- `getRankedMatchesPlayed(auth: string): Promise<number>` - Get count of ranked matches
- `incrementRankedMatches(auth: string): Promise<void>` - Increment counter after ranked match
- `completeClassification(auth: string): Promise<void>` - Set player as classified, assign initial rank

**Starting ELO:**
- **Confirmed:** Start at **1000 ELO** for new players
- Players are "Unranked" until they complete 20 ranked matches
- ELO changes normally during classification period
- After 20 matches, rank is assigned based on final ELO

#### 14.4 Classification Flow

1. **New Player Joins:**
   - Create player with `ranked_matches_played = 0`
   - Set `is_classified = 0` (unranked)
   - Set starting ELO to **1000**
   - Display rank as "Unranked" in all rank commands

2. **During Classification (0-19 matches):**
   - Player can play ranked matches
   - ELO changes normally (gains/loses ELO)
   - `ranked_matches_played` increments after each **ranked** match only (warm-up/unranked matches do NOT count)
   - Rank display: "Unranked (X/20 matches)"
   - No promotion/demotion system active
   - Can't enter promotion/demotion matches

3. **After 20th Match:**
   - `is_classified = 1` (ranked)
   - Calculate rank based on current ELO
   - Assign initial rank (Bronce, Plata, Oro, etc. based on ELO)
   - Enable promotion/demotion system
   - Display rank normally

#### 14.5 Rank Display During Classification

**File:** `src/command.ts`

**Modify:** `!rank`, `!showrank` commands

**Display Format:**
- Unranked: "Unranked (15/20 matches) - ELO: 1250"
- Classified: "Oro - ELO: 1450" (or appropriate rank based on ELO)

#### 14.6 Integration Points

**File:** `src/chooser.ts` - `onTeamVictory` handler
- After ELO changes in ranked match only (NOT warm-up/unranked):
  - Increment `ranked_matches_played` for all players
  - Check if any player reached 20 matches → call `completeClassification()`
- **Important:** Only increment counter if `isRanked === true` (warm-up matches don't count)

**File:** `src/rank.ts`
- `calculateRank()` function:
  - If `is_classified = 0` → return "Unranked"
  - If `is_classified = 1` → calculate rank from ELO

**File:** `src/elo.ts`
- Track matches for classification
- Ensure ELO still changes during classification (for final rank calculation)

#### 14.7 Starting ELO Confirmed

**Confirmed:** New players start at **1000 ELO**
- Below Bronce threshold (1130), so new players start in Bronce rank
- Provides meaningful progression during classification period
- ELO changes normally during 20-match classification period
- After 20 matches, rank assigned based on ELO (likely Bronce or Plata)

---

## 15. Questions to Clarify

1. **Coin Costs:** ✅ **PROPOSED** (see Section 3.3):
   - VIP: 500 coins
   - kick: 100 coins
   - mute: 50 coins
   - kicksilver: 200 coins
   - mutesilver: 100 coins
   - **$2 tier:** 750 coins
   - **$5 tier:** 2000 coins (or 2500 for even better value)
   - **TO BE CONFIRMED**
2. **Rank ELO Thresholds:** Are the proposed thresholds correct?
3. **Promotion/Demotion:** ✅ **CONFIRMED:**
   - **Plata:** 2/6 wins (33% win rate)
   - **Oro:** 3/6 wins (50% win rate)
   - **Diamante:** 4/6 wins (67% win rate)
   - **Maestro:** 5/6 wins (83% win rate)
   - **Leyenda:** 6/6 wins (100% win rate)
   - **Demotion:** 3/6 wins to avoid demotion (all ranks)
4. **Code Generation:** ✅ **CONFIRMED:** Web-based system (similar to ar.jakjus.com)
   - External web application for purchases
   - Payment integration (Stripe/PayPal/MercadoPago)
   - Automatic code generation after payment
   - Code delivery via email + confirmation page
   - Shared database with Haxball server
   - See Section 3.4 for full implementation details
5. **VIP Duration:** ✅ **CONFIRMED:** 7 days
6. **Bronce/Plata Definitions:** ✅ **CONFIRMED:**
   - **Bronce:** <1130 ELO (for kick/mute commands)
   - **Plata:** 1130-1310 ELO (for kicksilver/mutesilver commands)
7. **Team Balancing Tolerance:** ✅ **CONFIRMED:** 20-50 points ELO difference is acceptable
8. **Duo Limit:** ✅ **CONFIRMED:** Only one duo at a time (per player)
9. **Classification Starting ELO:** ✅ **CONFIRMED:** 1000 ELO for new players
10. **Classification Match Counting:** ✅ **CONFIRMED:** Only ranked matches count toward the 20 matches. Warm-up/unranked matches do NOT count.

---

## End of Implementation Plan

This document should be updated as implementation progresses and questions are answered.

