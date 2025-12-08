"use strict";
/**
 * Rank System
 * Handles rank calculation, promotion, demotion, and classification
 */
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
exports.handleDemotionResult = exports.enterDemotion = exports.checkDemotionEligibility = exports.handlePromotionResult = exports.enterPromotion = exports.checkPromotionEligibility = exports.getPreviousRank = exports.getNextRank = exports.completeClassification = exports.incrementRankedMatches = exports.getRankedMatchesPlayed = exports.isClassified = exports.getPlayerRank = exports.updatePlayerRank = exports.calculateRank = exports.getRankConfig = exports.getRankFromElo = void 0;
const __1 = require("..");
// Get rank from ELO (Spanish ranks)
const getRankFromElo = (elo) => {
    if (elo < 1130)
        return "Bronce";
    if (elo < 1310)
        return "Plata";
    if (elo < 1440)
        return "Oro";
    if (elo < 1550)
        return "Diamante";
    if (elo < 1660)
        return "Maestro";
    return "Leyenda";
};
exports.getRankFromElo = getRankFromElo;
// Get rank configuration from database
const getRankConfig = (rank) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const config = yield __1.db.get("SELECT * FROM rank_config WHERE rank = ?", [rank]);
        return config;
    }
    catch (e) {
        console.log("Error getting rank config:", e);
        return null;
    }
});
exports.getRankConfig = getRankConfig;
// Calculate and return rank based on ELO
const calculateRank = (elo) => __awaiter(void 0, void 0, void 0, function* () {
    return (0, exports.getRankFromElo)(elo);
});
exports.calculateRank = calculateRank;
// Update player's rank in database based on current ELO
const updatePlayerRank = (auth, elo) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const newRank = (0, exports.getRankFromElo)(elo);
        yield __1.db.run("UPDATE players SET rank = ? WHERE auth = ?", [newRank, auth]);
    }
    catch (e) {
        console.log("Error updating player rank:", e);
    }
});
exports.updatePlayerRank = updatePlayerRank;
// Get player's current rank from database
const getPlayerRank = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const playerData = yield __1.db.get("SELECT rank, is_classified, elo FROM players WHERE auth = ?", [auth]);
        if (!playerData) {
            return null;
        }
        // If not classified, return null (will show as "Unranked")
        if (playerData.is_classified === 0) {
            return null;
        }
        // If has rank in DB, return it
        if (playerData.rank) {
            return playerData.rank;
        }
        // Fallback: calculate from ELO
        return (0, exports.getRankFromElo)(playerData.elo || 1000);
    }
    catch (e) {
        console.log("Error getting player rank:", e);
        return null;
    }
});
exports.getPlayerRank = getPlayerRank;
// Check if player is classified (has completed 20 ranked matches)
const isClassified = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const playerData = yield __1.db.get("SELECT is_classified FROM players WHERE auth = ?", [auth]);
        return (playerData === null || playerData === void 0 ? void 0 : playerData.is_classified) === 1;
    }
    catch (e) {
        console.log("Error checking classification:", e);
        return false;
    }
});
exports.isClassified = isClassified;
// Get number of ranked matches played
const getRankedMatchesPlayed = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const playerData = yield __1.db.get("SELECT ranked_matches_played FROM players WHERE auth = ?", [auth]);
        return (playerData === null || playerData === void 0 ? void 0 : playerData.ranked_matches_played) || 0;
    }
    catch (e) {
        console.log("Error getting ranked matches played:", e);
        return 0;
    }
});
exports.getRankedMatchesPlayed = getRankedMatchesPlayed;
// Increment ranked matches counter
const incrementRankedMatches = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield __1.db.run("UPDATE players SET ranked_matches_played = ranked_matches_played + 1 WHERE auth = ?", [auth]);
    }
    catch (e) {
        console.log("Error incrementing ranked matches:", e);
    }
});
exports.incrementRankedMatches = incrementRankedMatches;
// Complete classification (after 20 matches)
const completeClassification = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get current ELO
        const playerData = yield __1.db.get("SELECT elo FROM players WHERE auth = ?", [auth]);
        if (!playerData) {
            return;
        }
        // Calculate rank from ELO
        const rank = (0, exports.getRankFromElo)(playerData.elo || 1000);
        // Mark as classified and assign rank
        yield __1.db.run("UPDATE players SET is_classified = 1, rank = ? WHERE auth = ?", [rank, auth]);
    }
    catch (e) {
        console.log("Error completing classification:", e);
    }
});
exports.completeClassification = completeClassification;
// Get next rank for a given rank
const getNextRank = (currentRank) => {
    const rankOrder = ["Bronce", "Plata", "Oro", "Diamante", "Maestro", "Leyenda"];
    const currentIndex = rankOrder.indexOf(currentRank);
    if (currentIndex === -1 || currentIndex === rankOrder.length - 1) {
        return null; // No next rank
    }
    return rankOrder[currentIndex + 1];
};
exports.getNextRank = getNextRank;
// Get previous rank for a given rank
const getPreviousRank = (currentRank) => {
    const rankOrder = ["Bronce", "Plata", "Oro", "Diamante", "Maestro", "Leyenda"];
    const currentIndex = rankOrder.indexOf(currentRank);
    if (currentIndex <= 0) {
        return null; // No previous rank
    }
    return rankOrder[currentIndex - 1];
};
exports.getPreviousRank = getPreviousRank;
// Check if player is eligible to enter promotion
const checkPromotionEligibility = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get player data
        const playerData = yield __1.db.get("SELECT elo, rank, is_classified, in_promotion, in_demotion FROM players WHERE auth = ?", [auth]);
        if (!playerData) {
            return false;
        }
        // Must be classified
        if (playerData.is_classified !== 1) {
            return false;
        }
        // Cannot be in promotion or demotion already
        if (playerData.in_promotion === 1 || playerData.in_demotion === 1) {
            return false;
        }
        // Get current rank
        const currentRank = playerData.rank || (0, exports.getRankFromElo)(playerData.elo || 1000);
        // Bronce has no promotion (entry rank)
        if (currentRank === "Bronce") {
            return false;
        }
        // Get next rank
        const nextRank = (0, exports.getNextRank)(currentRank);
        if (!nextRank) {
            return false; // Already at highest rank
        }
        // Get next rank config
        const nextRankConfig = yield (0, exports.getRankConfig)(nextRank);
        if (!nextRankConfig) {
            return false;
        }
        // Check if ELO reached minimum for next rank
        const minEloForNextRank = nextRankConfig.min_elo;
        return (playerData.elo || 1000) >= minEloForNextRank;
    }
    catch (e) {
        console.log("Error checking promotion eligibility:", e);
        return false;
    }
});
exports.checkPromotionEligibility = checkPromotionEligibility;
// Enter promotion state
const enterPromotion = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get player data
        const playerData = yield __1.db.get("SELECT elo, rank FROM players WHERE auth = ?", [auth]);
        if (!playerData) {
            return;
        }
        const currentRank = playerData.rank || (0, exports.getRankFromElo)(playerData.elo || 1000);
        const nextRank = (0, exports.getNextRank)(currentRank);
        if (!nextRank) {
            return;
        }
        // Get promotion requirements for next rank
        const nextRankConfig = yield (0, exports.getRankConfig)(nextRank);
        if (!nextRankConfig) {
            return;
        }
        // Reset promotion counters and enter promotion
        yield __1.db.run(`UPDATE players 
       SET in_promotion = 1, 
           in_demotion = 0,
           promotion_wins = 0, 
           promotion_matches = 0 
       WHERE auth = ?`, [auth]);
    }
    catch (e) {
        console.log("Error entering promotion:", e);
    }
});
exports.enterPromotion = enterPromotion;
// Handle promotion result (called after each match)
const handlePromotionResult = (auth, won) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get player data
        const playerData = yield __1.db.get("SELECT elo, rank, promotion_wins, promotion_matches, in_promotion FROM players WHERE auth = ?", [auth]);
        if (!playerData || playerData.in_promotion !== 1) {
            return { completed: false, promoted: false };
        }
        const currentRank = playerData.rank || (0, exports.getRankFromElo)(playerData.elo || 1000);
        const nextRank = (0, exports.getNextRank)(currentRank);
        if (!nextRank) {
            return { completed: false, promoted: false };
        }
        // Get promotion requirements
        const nextRankConfig = yield (0, exports.getRankConfig)(nextRank);
        if (!nextRankConfig) {
            return { completed: false, promoted: false };
        }
        const promotionMatches = (playerData.promotion_matches || 0) + 1;
        const promotionWins = (playerData.promotion_wins || 0) + (won ? 1 : 0);
        const winsRequired = nextRankConfig.promotion_wins_required || 3;
        const matchesRequired = nextRankConfig.promotion_matches || 6;
        // Update counters
        yield __1.db.run(`UPDATE players 
       SET promotion_wins = ?, 
           promotion_matches = ? 
       WHERE auth = ?`, [promotionWins, promotionMatches, auth]);
        // Check if promotion completed
        if (promotionMatches >= matchesRequired) {
            const promoted = promotionWins >= winsRequired;
            if (promoted) {
                // Promote to next rank
                yield __1.db.run(`UPDATE players 
           SET rank = ?, 
               in_promotion = 0,
               promotion_wins = 0,
               promotion_matches = 0 
           WHERE auth = ?`, [nextRank, auth]);
                return { completed: true, promoted: true };
            }
            else {
                // Failed promotion - reduce ELO and stay in current rank
                const eloReduction = 30; // Fixed reduction for failed promotion
                yield __1.db.run(`UPDATE players 
           SET elo = elo - ?, 
               in_promotion = 0,
               promotion_wins = 0,
               promotion_matches = 0 
           WHERE auth = ?`, [eloReduction, auth]);
                return { completed: true, promoted: false };
            }
        }
        return { completed: false, promoted: false };
    }
    catch (e) {
        console.log("Error handling promotion result:", e);
        return { completed: false, promoted: false };
    }
});
exports.handlePromotionResult = handlePromotionResult;
// Check if player is eligible to enter demotion
const checkDemotionEligibility = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get player data
        const playerData = yield __1.db.get("SELECT elo, rank, is_classified, in_promotion, in_demotion FROM players WHERE auth = ?", [auth]);
        if (!playerData) {
            return false;
        }
        // Must be classified
        if (playerData.is_classified !== 1) {
            return false;
        }
        // Cannot be in promotion or demotion already
        if (playerData.in_promotion === 1 || playerData.in_demotion === 1) {
            return false;
        }
        // Get current rank
        const currentRank = playerData.rank || (0, exports.getRankFromElo)(playerData.elo || 1000);
        // Bronce cannot be demoted (lowest rank)
        if (currentRank === "Bronce") {
            return false;
        }
        // Get current rank config
        const currentRankConfig = yield (0, exports.getRankConfig)(currentRank);
        if (!currentRankConfig) {
            return false;
        }
        // Check if ELO dropped below minimum for current rank
        const minEloForCurrentRank = currentRankConfig.min_elo;
        return (playerData.elo || 1000) < minEloForCurrentRank;
    }
    catch (e) {
        console.log("Error checking demotion eligibility:", e);
        return false;
    }
});
exports.checkDemotionEligibility = checkDemotionEligibility;
// Enter demotion state
const enterDemotion = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get player data
        const playerData = yield __1.db.get("SELECT elo, rank FROM players WHERE auth = ?", [auth]);
        if (!playerData) {
            return;
        }
        const currentRank = playerData.rank || (0, exports.getRankFromElo)(playerData.elo || 1000);
        // Get demotion requirements for current rank
        const currentRankConfig = yield (0, exports.getRankConfig)(currentRank);
        if (!currentRankConfig) {
            return;
        }
        // Reset demotion counters and enter demotion
        yield __1.db.run(`UPDATE players 
       SET in_demotion = 1, 
           in_promotion = 0,
           demotion_wins = 0, 
           demotion_matches = 0 
       WHERE auth = ?`, [auth]);
    }
    catch (e) {
        console.log("Error entering demotion:", e);
    }
});
exports.enterDemotion = enterDemotion;
// Handle demotion result (called after each match)
const handleDemotionResult = (auth, won) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        // Get player data
        const playerData = yield __1.db.get("SELECT elo, rank, demotion_wins, demotion_matches, in_demotion FROM players WHERE auth = ?", [auth]);
        if (!playerData || playerData.in_demotion !== 1) {
            return { completed: false, demoted: false };
        }
        const currentRank = playerData.rank || (0, exports.getRankFromElo)(playerData.elo || 1000);
        const previousRank = (0, exports.getPreviousRank)(currentRank);
        if (!previousRank) {
            return { completed: false, demoted: false };
        }
        // Get demotion requirements
        const currentRankConfig = yield (0, exports.getRankConfig)(currentRank);
        if (!currentRankConfig) {
            return { completed: false, demoted: false };
        }
        const demotionMatches = (playerData.demotion_matches || 0) + 1;
        const demotionWins = (playerData.demotion_wins || 0) + (won ? 1 : 0);
        const winsRequired = currentRankConfig.demotion_wins_required || 3;
        const matchesRequired = currentRankConfig.demotion_matches || 6;
        // Update counters
        yield __1.db.run(`UPDATE players 
       SET demotion_wins = ?, 
           demotion_matches = ? 
       WHERE auth = ?`, [demotionWins, demotionMatches, auth]);
        // Check if demotion completed
        if (demotionMatches >= matchesRequired) {
            const avoided = demotionWins >= winsRequired;
            if (avoided) {
                // Avoided demotion - stay in current rank
                yield __1.db.run(`UPDATE players 
           SET in_demotion = 0,
               demotion_wins = 0,
               demotion_matches = 0 
           WHERE auth = ?`, [auth]);
                return { completed: true, demoted: false };
            }
            else {
                // Demoted to previous rank
                yield __1.db.run(`UPDATE players 
           SET rank = ?, 
               in_demotion = 0,
               demotion_wins = 0,
               demotion_matches = 0 
           WHERE auth = ?`, [previousRank, auth]);
                return { completed: true, demoted: true };
            }
        }
        return { completed: false, demoted: false };
    }
    catch (e) {
        console.log("Error handling demotion result:", e);
        return { completed: false, demoted: false };
    }
});
exports.handleDemotionResult = handleDemotionResult;
