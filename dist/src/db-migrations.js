"use strict";
/**
 * Database Migration System
 * Safely adds new tables and columns to existing database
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
exports.runMigrations = void 0;
const runMigrations = (db) => __awaiter(void 0, void 0, void 0, function* () {
    console.log("Running database migrations...");
    // Check if a column exists in a table
    const columnExists = (table, column) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const tableInfo = yield db.all(`PRAGMA table_info(${table})`);
            return tableInfo.some((col) => col.name === column);
        }
        catch (e) {
            return false;
        }
    });
    // Check if a table exists
    const tableExists = (table) => __awaiter(void 0, void 0, void 0, function* () {
        try {
            const result = yield db.get("SELECT name FROM sqlite_master WHERE type='table' AND name=?", [table]);
            return !!result;
        }
        catch (e) {
            return false;
        }
    });
    // ============================================
    // Extend players table with new columns
    // ============================================
    const playersColumns = [
        { name: "coins", type: "INTEGER DEFAULT 0" },
        { name: "vip_until", type: "INTEGER" },
        { name: "rank", type: "TEXT" },
        { name: "is_classified", type: "INTEGER DEFAULT 0" },
        { name: "ranked_matches_played", type: "INTEGER DEFAULT 0" },
        { name: "in_promotion", type: "INTEGER DEFAULT 0" },
        { name: "in_demotion", type: "INTEGER DEFAULT 0" },
        { name: "promotion_wins", type: "INTEGER DEFAULT 0" },
        { name: "promotion_matches", type: "INTEGER DEFAULT 0" },
        { name: "demotion_wins", type: "INTEGER DEFAULT 0" },
        { name: "demotion_matches", type: "INTEGER DEFAULT 0" },
        { name: "duo_partner_auth", type: "TEXT" },
        { name: "goals", type: "INTEGER DEFAULT 0" },
        { name: "own_goals", type: "INTEGER DEFAULT 0" },
        { name: "assists", type: "INTEGER DEFAULT 0" },
        { name: "last_ip", type: "TEXT" },
    ];
    for (const col of playersColumns) {
        const exists = yield columnExists("players", col.name);
        if (!exists) {
            try {
                yield db.run(`ALTER TABLE players ADD COLUMN ${col.name} ${col.type}`);
                console.log(`  ✓ Added column: players.${col.name}`);
            }
            catch (e) {
                console.log(`  ✗ Failed to add column players.${col.name}:`, e);
            }
        }
    }
    // ============================================
    // Create codes table
    // ============================================
    if (!(yield tableExists("codes"))) {
        try {
            yield db.run(`
        CREATE TABLE "codes" (
          "id" INTEGER PRIMARY KEY AUTOINCREMENT,
          "code" TEXT NOT NULL UNIQUE,
          "coins" INTEGER NOT NULL,
          "used" INTEGER DEFAULT 0,
          "used_by_auth" TEXT,
          "used_at" INTEGER,
          "created_at" INTEGER,
          "expires_at" INTEGER
        )
      `);
            yield db.run(`CREATE INDEX idx_codes_code ON codes(code)`);
            yield db.run(`CREATE INDEX idx_codes_used ON codes(used)`);
            console.log("  ✓ Created table: codes");
        }
        catch (e) {
            console.log("  ✗ Failed to create codes table:", e);
        }
    }
    // ============================================
    // Create rank_config table
    // ============================================
    if (!(yield tableExists("rank_config"))) {
        try {
            yield db.run(`
        CREATE TABLE "rank_config" (
          "rank" TEXT PRIMARY KEY,
          "min_elo" INTEGER NOT NULL,
          "max_elo" INTEGER,
          "promotion_matches" INTEGER DEFAULT 6,
          "promotion_wins_required" INTEGER DEFAULT 3,
          "demotion_matches" INTEGER DEFAULT 6,
          "demotion_wins_required" INTEGER DEFAULT 3
        )
      `);
            console.log("  ✓ Created table: rank_config");
            // Populate with Spanish ranks
            const ranks = [
                ["Bronce", 0, 1129, 6, 0, 6, 3], // <1130, no promotion (entry rank)
                ["Plata", 1130, 1309, 6, 2, 6, 3], // 1130-1310, promote: 2/6
                ["Oro", 1310, 1439, 6, 3, 6, 3], // 1310-1440, promote: 3/6
                ["Diamante", 1440, 1549, 6, 4, 6, 3], // 1440-1550, promote: 4/6
                ["Maestro", 1550, 1659, 6, 5, 6, 3], // 1550-1660, promote: 5/6
                ["Leyenda", 1660, null, 6, 6, 6, 3], // >=1660, promote: 6/6
            ];
            for (const rank of ranks) {
                yield db.run(`INSERT INTO rank_config (rank, min_elo, max_elo, promotion_matches, promotion_wins_required, demotion_matches, demotion_wins_required) VALUES (?, ?, ?, ?, ?, ?, ?)`, rank);
            }
            console.log("  ✓ Populated rank_config with Spanish ranks");
        }
        catch (e) {
            console.log("  ✗ Failed to create/populate rank_config table:", e);
        }
    }
    // ============================================
    // Create duos table
    // ============================================
    if (!(yield tableExists("duos"))) {
        try {
            yield db.run(`
        CREATE TABLE "duos" (
          "id" INTEGER PRIMARY KEY AUTOINCREMENT,
          "player1_auth" TEXT NOT NULL,
          "player2_auth" TEXT,
          "status" TEXT NOT NULL,
          "inviter_auth" TEXT NOT NULL,
          "invitee_auth" TEXT NOT NULL,
          "created_at" INTEGER,
          "accepted_at" INTEGER
        )
      `);
            yield db.run(`CREATE INDEX idx_duos_player1 ON duos(player1_auth)`);
            yield db.run(`CREATE INDEX idx_duos_player2 ON duos(player2_auth)`);
            yield db.run(`CREATE INDEX idx_duos_status ON duos(status)`);
            console.log("  ✓ Created table: duos");
        }
        catch (e) {
            console.log("  ✗ Failed to create duos table:", e);
        }
    }
    // ============================================
    // Create purchases table (for web app)
    // ============================================
    if (!(yield tableExists("purchases"))) {
        try {
            yield db.run(`
        CREATE TABLE "purchases" (
          "id" INTEGER PRIMARY KEY AUTOINCREMENT,
          "user_email" TEXT,
          "amount_usd" REAL NOT NULL,
          "coins" INTEGER NOT NULL,
          "payment_id" TEXT UNIQUE,
          "status" TEXT NOT NULL,
          "created_at" INTEGER,
          "completed_at" INTEGER
        )
      `);
            yield db.run(`CREATE INDEX idx_purchases_payment_id ON purchases(payment_id)`);
            yield db.run(`CREATE INDEX idx_purchases_status ON purchases(status)`);
            console.log("  ✓ Created table: purchases");
        }
        catch (e) {
            console.log("  ✗ Failed to create purchases table:", e);
        }
    }
    // ============================================
    // Create matches table (match history)
    // ============================================
    if (!(yield tableExists("matches"))) {
        try {
            yield db.run(`
        CREATE TABLE "matches" (
          "id" INTEGER PRIMARY KEY AUTOINCREMENT,
          "timestamp" INTEGER NOT NULL,
          "is_ranked" INTEGER DEFAULT 0,
          "red_score" INTEGER DEFAULT 0,
          "blue_score" INTEGER DEFAULT 0,
          "winner_team" INTEGER,
          "duration_seconds" INTEGER
        )
      `);
            yield db.run(`CREATE INDEX idx_matches_timestamp ON matches(timestamp DESC)`);
            yield db.run(`CREATE INDEX idx_matches_is_ranked ON matches(is_ranked)`);
            console.log("  ✓ Created table: matches");
        }
        catch (e) {
            console.log("  ✗ Failed to create matches table:", e);
        }
    }
    // ============================================
    // Create match_players table (player match history)
    // ============================================
    if (!(yield tableExists("match_players"))) {
        try {
            yield db.run(`
        CREATE TABLE "match_players" (
          "id" INTEGER PRIMARY KEY AUTOINCREMENT,
          "match_id" INTEGER NOT NULL,
          "player_auth" TEXT NOT NULL,
          "team" INTEGER NOT NULL,
          "elo_before" INTEGER,
          "elo_after" INTEGER,
          "elo_change" INTEGER,
          "goals" INTEGER DEFAULT 0,
          "assists" INTEGER DEFAULT 0,
          "own_goals" INTEGER DEFAULT 0,
          "won" INTEGER DEFAULT 0,
          FOREIGN KEY (match_id) REFERENCES matches(id) ON DELETE CASCADE
        )
      `);
            yield db.run(`CREATE INDEX idx_match_players_match_id ON match_players(match_id)`);
            yield db.run(`CREATE INDEX idx_match_players_player_auth ON match_players(player_auth)`);
            yield db.run(`CREATE INDEX idx_match_players_timestamp ON match_players(match_id, player_auth)`);
            console.log("  ✓ Created table: match_players");
        }
        catch (e) {
            console.log("  ✗ Failed to create match_players table:", e);
        }
    }
    console.log("Database migrations completed.");
});
exports.runMigrations = runMigrations;
