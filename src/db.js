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
exports.getPlayerMatchHistory = exports.recordMatch = exports.recordAssist = exports.recordOwnGoal = exports.recordGoal = exports.getOrCreatePlayer = exports.initDb = exports.createTables = exports.db = void 0;
const promised_sqlite3_1 = require("promised-sqlite3");
const db_migrations_1 = require("./db-migrations");
const utils_1 = require("./utils");
(() => __awaiter(void 0, void 0, void 0, function* () {
    exports.db = promised_sqlite3_1.AsyncDatabase.open('db.sqlite');
    // Uncomment for DB SQL Debug:
    // db.inner.on("trace", (sql: any) => console.log("[TRACE]", sql));
    try {
        console.log('Creating DB...');
        yield (0, exports.createTables)(exports.db);
    }
    catch (e) {
        console.log('\nDB tables already created.');
    }
}))();
const createTables = (db) => __awaiter(void 0, void 0, void 0, function* () {
    const createStatements = [`CREATE TABLE "players" (
            "id"	INTEGER,
            "auth"	TEXT NOT NULL,
            "name"	TEXT,
            "points"	INTEGER,
            PRIMARY KEY("id" AUTOINCREMENT)
    );`,
        `CREATE TABLE "stats" (
            "id"	INTEGER,
            "playerId"	INTEGER,
            "mapSlug"	TEXT,
            "started"	INTEGER,
            "stopped"	INTEGER,
            "bestTime"	INTEGER,
            "cpX"	REAL,
            "cpY"	REAL,
            FOREIGN KEY("playerId") REFERENCES "players"("id"),
            PRIMARY KEY("id" AUTOINCREMENT)
    );
    `,
        `CREATE UNIQUE INDEX auth ON players(auth)`,
        `CREATE INDEX points ON stats(points DESC)`,
        `CREATE INDEX bestTime ON stats(bestTime DESC)`,
        `CREATE INDEX mapSlug ON stats(mapSlug)`
    ];
    for (const t of createStatements) {
        yield db.run(t);
    }
});
exports.createTables = createTables;
const initDb = () => __awaiter(void 0, void 0, void 0, function* () {
    exports.db = yield promised_sqlite3_1.AsyncDatabase.open("db.sqlite");
    // Uncomment for DB SQL Debug:
    //db.inner.on("trace", (sql: any) => console.log("[TRACE]", sql));
    try {
        console.log("Creating DB...");
        yield (0, exports.createTables)(exports.db);
    }
    catch (e) {
        console.log("\nDB tables already created.");
    }
    // Run migrations to add new tables and columns
    yield (0, db_migrations_1.runMigrations)(exports.db);
    return exports.db;
});
exports.initDb = initDb;
const getOrCreatePlayer = (p) => __awaiter(void 0, void 0, void 0, function* () {
    const auth = p.auth;
    const playerInDb = yield exports.db.get("SELECT elo FROM players WHERE auth=?", [
        auth,
    ]);
    if (!playerInDb) {
        // New players start at 1000 ELO, unranked (is_classified = 0)
        // Decode hex-encoded IP address from p.conn
        const decodedIP = p.conn ? (0, utils_1.decodeHexIP)(p.conn) : null;
        yield exports.db.run("INSERT INTO players(auth, name, elo, is_classified, ranked_matches_played, coins, goals, own_goals, assists, last_ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", [p.auth, p.name, 1000, 0, 0, 0, 0, 0, 0, decodedIP]);
        const newPlayer = { elo: 1000 };
        return newPlayer;
    }
    return playerInDb;
});
exports.getOrCreatePlayer = getOrCreatePlayer;
// Record goal statistics
const recordGoal = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield exports.db.run("UPDATE players SET goals = goals + 1 WHERE auth = ?", [auth]);
    }
    catch (e) {
        console.log("Error recording goal:", e);
    }
});
exports.recordGoal = recordGoal;
// Record own goal statistics
const recordOwnGoal = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield exports.db.run("UPDATE players SET own_goals = own_goals + 1 WHERE auth = ?", [auth]);
    }
    catch (e) {
        console.log("Error recording own goal:", e);
    }
});
exports.recordOwnGoal = recordOwnGoal;
// Record assist statistics
const recordAssist = (auth) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield exports.db.run("UPDATE players SET assists = assists + 1 WHERE auth = ?", [auth]);
    }
    catch (e) {
        console.log("Error recording assist:", e);
    }
});
exports.recordAssist = recordAssist;
const recordMatch = (matchData) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const timestamp = new Date().getTime();
        // Insert match record
        const result = yield exports.db.run(`INSERT INTO matches (timestamp, is_ranked, red_score, blue_score, winner_team, duration_seconds) 
       VALUES (?, ?, ?, ?, ?, ?)`, [
            timestamp,
            matchData.isRanked ? 1 : 0,
            matchData.redScore,
            matchData.blueScore,
            matchData.winnerTeam,
            matchData.durationSeconds
        ]);
        const matchId = result.lastID;
        // Insert player match records
        for (const player of matchData.players) {
            yield exports.db.run(`INSERT INTO match_players 
         (match_id, player_auth, team, elo_before, elo_after, elo_change, goals, assists, own_goals, won) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
                matchId,
                player.auth,
                player.team,
                player.eloBefore,
                player.eloAfter,
                player.eloChange,
                player.goals,
                player.assists,
                player.ownGoals,
                player.won ? 1 : 0
            ]);
        }
        return matchId;
    }
    catch (e) {
        console.log("Error recording match:", e);
        return null;
    }
});
exports.recordMatch = recordMatch;
// Get last N matches for a player
const getPlayerMatchHistory = (auth_1, ...args_1) => __awaiter(void 0, [auth_1, ...args_1], void 0, function* (auth, limit = 5) {
    try {
        const matches = yield exports.db.all(`SELECT 
        m.id,
        m.timestamp,
        m.is_ranked,
        m.red_score,
        m.blue_score,
        m.winner_team,
        m.duration_seconds,
        mp.team,
        mp.elo_before,
        mp.elo_after,
        mp.elo_change,
        mp.goals,
        mp.assists,
        mp.own_goals,
        mp.won
      FROM match_players mp
      INNER JOIN matches m ON mp.match_id = m.id
      WHERE mp.player_auth = ?
      ORDER BY m.timestamp DESC
      LIMIT ?`, [auth, limit]);
        return matches;
    }
    catch (e) {
        console.log("Error getting player match history:", e);
        return [];
    }
});
exports.getPlayerMatchHistory = getPlayerMatchHistory;
