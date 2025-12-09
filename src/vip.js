"use strict";
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatVIPExpiry = exports.hasVIPImmunity = exports.checkAndExpireVIP = exports.grantVIP = exports.getVIPExpiry = exports.isVIP = exports.spendCoins = exports.addCoins = exports.getCoins = exports.codeTiers = exports.coinCosts = void 0;
const db_1 = require("./db");
// Coin costs for purchases
exports.coinCosts = {
    kick: 100, // Kick Bronce non-VIP player (ELO <1130)
    mute: 50, // Mute Bronce non-VIP player (ELO <1130)
    kicksilver: 200, // Kick Plata non-VIP player (ELO 1130-1310)
    mutesilver: 100, // Mute Plata non-VIP player (ELO 1130-1310)
    vip: 500, // 7 days VIP status
};
// Code tiers
exports.codeTiers = {
    tier2usd: 750, // $2 USD = 750 coins
    tier5usd: 2000, // $5 USD = 2000 coins
};
/**
 * Get the current coin balance for a player
 */
const getCoins = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const player = yield db_1.db.get("SELECT coins FROM players WHERE auth = ?", [auth]);
        return (player === null || player === void 0 ? void 0 : player.coins) || 0;
    }
    catch (e) {
        console.log("Error getting coins:", e);
        return 0;
    }
});
exports.getCoins = getCoins;
/**
 * Add coins to a player's account
 */
const addCoins = (auth, amount) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield db_1.db.run("UPDATE players SET coins = coins + ? WHERE auth = ?", [amount, auth]);
    }
    catch (e) {
        console.log("Error adding coins:", e);
        throw e;
    }
});
exports.addCoins = addCoins;
/**
 * Spend coins from a player's account
 * Returns true if successful, false if insufficient coins
 */
const spendCoins = (auth, amount) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const currentCoins = yield (0, exports.getCoins)(auth);
        if (currentCoins < amount) {
            return false;
        }
        yield db_1.db.run("UPDATE players SET coins = coins - ? WHERE auth = ?", [amount, auth]);
        return true;
    }
    catch (e) {
        console.log("Error spending coins:", e);
        return false;
    }
});
exports.spendCoins = spendCoins;
/**
 * Check if a player currently has VIP status
 */
const isVIP = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const player = yield db_1.db.get("SELECT vip_until FROM players WHERE auth = ?", [auth]);
        if (!player || !player.vip_until) {
            return false;
        }
        const now = new Date().getTime();
        return player.vip_until > now;
    }
    catch (e) {
        console.log("Error checking VIP status:", e);
        return false;
    }
});
exports.isVIP = isVIP;
/**
 * Get VIP expiry timestamp for a player
 * Returns null if not VIP
 */
const getVIPExpiry = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const player = yield db_1.db.get("SELECT vip_until FROM players WHERE auth = ?", [auth]);
        if (!player || !player.vip_until) {
            return null;
        }
        const now = new Date().getTime();
        if (player.vip_until <= now) {
            return null; // Expired
        }
        return player.vip_until;
    }
    catch (e) {
        console.log("Error getting VIP expiry:", e);
        return null;
    }
});
exports.getVIPExpiry = getVIPExpiry;
/**
 * Grant VIP status to a player for a specified number of days
 * If player already has VIP, extends from current expiry date
 */
const grantVIP = (auth, days) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const now = new Date().getTime();
        const daysInMs = days * 24 * 60 * 60 * 1000;
        // Check if player already has active VIP
        const currentExpiry = yield (0, exports.getVIPExpiry)(auth);
        let newExpiry;
        if (currentExpiry && currentExpiry > now) {
            // Extend from current expiry
            newExpiry = currentExpiry + daysInMs;
        }
        else {
            // Start from now
            newExpiry = now + daysInMs;
        }
        yield db_1.db.run("UPDATE players SET vip_until = ? WHERE auth = ?", [newExpiry, auth]);
    }
    catch (e) {
        console.log("Error granting VIP:", e);
        throw e;
    }
});
exports.grantVIP = grantVIP;
/**
 * Check and expire VIP status for all players
 * Should be run periodically (e.g., every minute or on game tick)
 */
const checkAndExpireVIP = () => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const now = new Date().getTime();
        // VIP status is checked dynamically in isVIP(), but we can clean up expired entries
        // For now, we'll just leave expired timestamps (they're checked dynamically)
        // This function can be used for logging or notifications if needed
    }
    catch (e) {
        console.log("Error checking VIP expiry:", e);
    }
});
exports.checkAndExpireVIP = checkAndExpireVIP;
/**
 * Check if a player has VIP immunity (can't be kicked/muted)
 */
const hasVIPImmunity = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    return yield (0, exports.isVIP)(auth);
});
exports.hasVIPImmunity = hasVIPImmunity;
/**
 * Format VIP expiry date for display
 */
const formatVIPExpiry = (timestamp) => {
    const date = new Date(timestamp);
    return date.toLocaleString();
};
exports.formatVIPExpiry = formatVIPExpiry;
