"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminPass = exports.db = exports.game = exports.room = exports.toAug = exports.players = exports.Game = exports.PlayerAugmented = exports.version = void 0;
const chooser_1 = require("./src/chooser");
const command_1 = require("./src/command");
const message_1 = require("./src/message");
const out_1 = require("./src/out");
const superpower_1 = require("./src/superpower");
const offside_1 = require("./src/offside");
const foul_1 = require("./src/foul");
const fs = __importStar(require("fs"));
const slowdown_1 = require("./src/slowdown");
const chooser_2 = __importDefault(require("./src/chooser"));
const welcome_1 = require("./src/welcome");
const db_1 = require("./src/db");
const settings_1 = require("./src/settings");
const teamplayBoost_1 = require("./src/teamplayBoost");
const rotateBall_1 = require("./src/rotateBall");
const afk_1 = require("./src/afk");
const welcome_2 = require("./src/welcome");
const crypto = __importStar(require("node:crypto"));
exports.version = '1.3.6 (16/09/2025)';
class PlayerAugmented {
    constructor(p) {
        this.id = p.id;
        this.name = p.name;
        this.auth = p.auth;
        this.conn = p.conn;
        this.team = p.team;
        this.foulsMeter = p.foulsMeter || 0;
        this.cardsAnnounced = p.cardsAnnounced || 0;
        this.activation = 0;
        this.sliding = false;
        this.slowdown = p.slowdown || 0;
        this.slowdownUntil = p.slowdownUntil || 0;
        this.cooldownUntil = p.cooldownUntil || 0;
        this.canCallFoulUntil = 0;
        this.fouledAt = { x: 0, y: 0 };
        this.afk = false;
        this.afkCounter = 0;
        this.elo = 1200;
        this.isClassified = p.isClassified || false;
        this.chatCooldownUntil = p.chatCooldownUntil || 0;
    }
    get position() {
        return exports.room.getPlayer(this.id).position;
    }
}
exports.PlayerAugmented = PlayerAugmented;
let gameId = 0;
class Game {
    constructor() {
        gameId += 1;
        this.id = gameId;
        this.eventCounter = 0; // to debounce some events
        this.inPlay = true;
        this.lastTouch = null;
        this.previousTouch = null;
        this.lastKick = null;
        this.animation = false;
        this.ballRotation = { x: 0, y: 0, power: 0 };
        this.positionsDuringPass = [];
        this.skipOffsideCheck = false;
        this.holdPlayers = JSON.parse(JSON.stringify(exports.players.map(p => { return { id: p.id, auth: p.auth, team: p.team }; })));
        this.rotateNextKick = false;
        this.boostCount = 0;
        this.startTime = new Date().getTime();
        this.timeLimit = 5; // Default 5 minutes, will be updated from room settings
        this.playerStats = new Map(); // Initialize per-match stats tracking
    }
    rotateBall() {
        (0, superpower_1.rotateBall)(this);
    }
    handleBallTouch() {
        var _a;
        const ball = exports.room.getDiscProperties(0);
        if (!ball) {
            return;
        }
        for (const p of exports.room.getPlayerList()) {
            const prop = exports.room.getPlayerDiscProperties(p.id);
            if (!prop) {
                continue;
            }
            const dist = Math.sqrt((prop.x - ball.x) ** 2 + (prop.y - ball.y) ** 2);
            const isTouching = dist < prop.radius + ball.radius + 0.1;
            if (isTouching) {
                const pAug = (0, exports.toAug)(p);
                pAug.sliding = false;
                (0, offside_1.handleLastTouch)(this, pAug);
            }
            // Used for cancelling teamplay. I dont want to enemy
            // team to be able to hit boosted ball when intercepting
            // strength
            if ((((_a = this.lastKick) === null || _a === void 0 ? void 0 : _a.team) == p.team) || !this.inPlay) {
                continue;
            }
            const distPredicted = Math.sqrt(((prop.x + prop.xspeed * 2) - (ball.x + ball.xspeed * 2)) ** 2 + ((prop.y + prop.yspeed * 2) - (ball.y + ball.yspeed * 2)) ** 2);
            const isAlmostTouching = distPredicted < prop.radius + ball.radius + 5;
            if (isAlmostTouching) {
                this.boostCount = 0;
                this.lastKick = null;
                (0, teamplayBoost_1.setBallInvMassAndColor)(this);
            }
        }
    }
    handleBallOutOfBounds() {
        (0, out_1.handleBallOutOfBounds)(this);
    }
    handleBallInPlay() {
        (0, out_1.handleBallInPlay)(this);
    }
    checkAllX() {
        (0, superpower_1.checkAllX)(this);
    }
    checkFoul() {
        (0, foul_1.checkFoul)(this);
    }
    applySlowdown() {
        (0, slowdown_1.applySlowdown)();
    }
}
exports.Game = Game;
exports.players = [];
let toAug = (p) => {
    const found = exports.players.find((pp) => pp.id == p.id);
    if (!found) {
        throw (`Lookup for player with id ${p.id} failed. Player is not in the players array: ${JSON.stringify(exports.players)}`);
    }
    return found;
};
exports.toAug = toAug;
exports.adminPass = crypto.randomBytes(6).toString("hex");
const roomBuilder = (HBInit, args) => __awaiter(void 0, void 0, void 0, function* () {
    exports.room = HBInit(args);
    exports.db = yield (0, db_1.initDb)();
    const rsStadium = fs.readFileSync("./maps/rs5.hbs", {
        encoding: "utf8",
        flag: "r",
    });
    exports.room.setCustomStadium(rsStadium);
    exports.room.setTimeLimit(5);
    exports.room.setScoreLimit(3);
    exports.room.setTeamsLock(true);
    if (process.env.DEBUG) {
        exports.room.setScoreLimit(1);
        exports.room.setTimeLimit(1);
    }
    exports.room.startGame();
    let i = 0;
    exports.room.onTeamGoal = (team) => __awaiter(void 0, void 0, void 0, function* () {
        var _a, _b, _c, _d;
        // Get current scores (after goal is scored)
        const scores = exports.room.getScores();
        const redScore = (scores === null || scores === void 0 ? void 0 : scores.red) || 0;
        const blueScore = (scores === null || scores === void 0 ? void 0 : scores.blue) || 0;
        // Calculate time remaining (in seconds)
        let timeRemaining = 0;
        if (exports.game) {
            const elapsed = Math.floor((new Date().getTime() - exports.game.startTime) / 1000);
            const totalSeconds = exports.game.timeLimit * 60;
            timeRemaining = Math.max(0, totalSeconds - elapsed);
        }
        const minutes = Math.floor(timeRemaining / 60);
        const seconds = Math.floor(timeRemaining % 60);
        const timeStr = `${minutes}:${seconds.toString().padStart(2, '0')}`;
        if (((_a = exports.game === null || exports.game === void 0 ? void 0 : exports.game.lastTouch) === null || _a === void 0 ? void 0 : _a.byPlayer.team) === team) {
            // Regular goal
            const scorer = exports.game.lastTouch.byPlayer;
            // Record goal in database (lifetime stats)
            yield (0, db_1.recordGoal)(scorer.auth);
            // Track goal in match stats
            if (!exports.game.playerStats.has(scorer.auth)) {
                exports.game.playerStats.set(scorer.auth, { goals: 0, assists: 0, ownGoals: 0 });
            }
            const scorerStats = exports.game.playerStats.get(scorer.auth);
            scorerStats.goals += 1;
            // Check for assist
            let assistText = "";
            if (((_b = exports.game === null || exports.game === void 0 ? void 0 : exports.game.previousTouch) === null || _b === void 0 ? void 0 : _b.byPlayer.id) !== scorer.id && ((_c = exports.game === null || exports.game === void 0 ? void 0 : exports.game.previousTouch) === null || _c === void 0 ? void 0 : _c.byPlayer.team) === scorer.team) {
                const assister = exports.game.previousTouch.byPlayer;
                assistText = ` (Assist: ${assister.name})`;
                // Record assist in database (lifetime stats)
                yield (0, db_1.recordAssist)(assister.auth);
                // Track assist in match stats
                if (!exports.game.playerStats.has(assister.auth)) {
                    exports.game.playerStats.set(assister.auth, { goals: 0, assists: 0, ownGoals: 0 });
                }
                const assisterStats = exports.game.playerStats.get(assister.auth);
                assisterStats.assists += 1;
            }
            // Format: [Server] GOAL! 🟥 0 - 2 🟦 🕒1:25 ⚽ Monkey (Assist: Sr.Choripan)
            (0, message_1.sendMessage)(`⚽ GOL DE ${scorer.name}!!! 🟥 ${redScore} - ${blueScore} 🟦 🕒${timeStr} Asistencia: ${assistText}`);
        }
        else {
            // Own goal
            const ownGoaler = (_d = exports.game === null || exports.game === void 0 ? void 0 : exports.game.lastTouch) === null || _d === void 0 ? void 0 : _d.byPlayer;
            if (ownGoaler && exports.game) {
                // Format: [Server] OWN GOAL! 🟥 0 - 2 🟦 🕒1:25 ⚽ Monkey
                (0, message_1.sendMessage)(`⚽ GOL EN CONTRA DE ${ownGoaler.name}!!! 🟥 ${redScore} - ${blueScore} 🟦 🕒${timeStr} `);
                // Record own goal in database (lifetime stats)
                yield (0, db_1.recordOwnGoal)(ownGoaler.auth);
                // Track own goal in match stats
                if (!exports.game.playerStats.has(ownGoaler.auth)) {
                    exports.game.playerStats.set(ownGoaler.auth, { goals: 0, assists: 0, ownGoals: 0 });
                }
                const ownGoalerStats = exports.game.playerStats.get(ownGoaler.auth);
                ownGoalerStats.ownGoals += 1;
            }
        }
    });
    exports.room.onGameTick = () => {
        if (!exports.game) {
            return;
        }
        try {
            i++;
            exports.game.handleBallTouch();
            if (i > 6) {
                if (exports.game.inPlay) {
                    exports.game.handleBallOutOfBounds();
                    exports.game.rotateBall();
                }
                else {
                    exports.game.handleBallInPlay();
                }
                exports.game.applySlowdown();
                afk_1.afk.onTick();
                exports.game.checkAllX();
                exports.game.checkFoul();
                i = 0;
            }
        }
        catch (e) {
            console.log("Error:", e);
        }
    };
    exports.room.onPlayerActivity = (p) => {
        afk_1.afk.onActivity(p);
    };
    exports.room.onPlayerJoin = (p) => __awaiter(void 0, void 0, void 0, function* () {
        if (!p.auth) {
            exports.room.kickPlayer(p.id, "Your auth key is invalid. Change at haxball.com/playerauth", false);
            return;
        }
        if (process.env.DEBUG) {
            exports.room.setPlayerAdmin(p.id, true);
        }
        else {
            if (exports.players.map((p) => p.auth).includes(p.auth)) {
                exports.room.kickPlayer(p.id, "You are already on the server.", false);
                return;
            }
        }
        (0, welcome_1.welcomePlayer)(exports.room, p);
        exports.room.setPlayerAvatar(p.id, "");
        yield (0, welcome_2.initPlayer)(p);
        (0, chooser_1.addToGame)(exports.room, p);
    });
    exports.room.onPlayerLeave = (p) => __awaiter(void 0, void 0, void 0, function* () {
        exports.players = exports.players.filter((pp) => p.id != pp.id);
        yield (0, chooser_1.handlePlayerLeaveOrAFK)();
    });
    exports.room.onPlayerChat = (p, msg) => {
        var _a;
        const pp = (0, exports.toAug)(p);
        const isAdmin = ((_a = exports.room.getPlayer(p.id)) === null || _a === void 0 ? void 0 : _a.admin) || false;
        if (process.env.DEBUG) {
            if (msg == "a") {
                exports.room.setPlayerDiscProperties(p.id, { x: -10 });
            }
        }
        if (msg == "!debug") {
            console.log(exports.game);
            return false;
        }
        if ((0, command_1.isCommand)(msg)) {
            (0, command_1.handleCommand)(pp, msg);
            return false;
        }
        // Check if player is classified (allow admins to chat regardless)
        if (!isAdmin && !pp.isClassified) {
            (0, message_1.sendMessage)("❌ Debes completar los 20 partidos clasificatorios para chatear.", pp);
            return false;
        }
        // Check chat cooldown (admins bypass cooldown)
        if (!isAdmin) {
            const now = new Date().getTime();
            if (pp.chatCooldownUntil > now) {
                const remainingSeconds = Math.ceil((pp.chatCooldownUntil - now) / 1000);
                (0, message_1.sendMessage)(`⏱️ Chat cooldown: ${remainingSeconds} segundo${remainingSeconds !== 1 ? 's' : ''}`, pp);
                return false;
            }
            // Set cooldown after message (5 seconds)
            pp.chatCooldownUntil = now + (settings_1.chatCooldownSeconds * 1000);
        }
        (0, message_1.playerMessage)(pp, msg);
        return false;
    };
    exports.room.onGameStart = (_) => {
        exports.players.forEach((p) => {
            p.slowdownUntil = 0;
            p.foulsMeter = 0;
            p.cardsAnnounced = 0;
            p.activation = 0;
            p.sliding = false;
            p.slowdown = 0;
            p.slowdownUntil = 0;
            p.cooldownUntil = 0;
            p.canCallFoulUntil = 0;
        });
        exports.game = new Game();
        // Set time limit (5 minutes normally, 1 minute in DEBUG)
        if (exports.game) {
            exports.game.timeLimit = process.env.DEBUG ? 1 : 5;
            exports.game.startTime = new Date().getTime();
        }
        (0, out_1.clearThrowInBlocks)();
        exports.room.getPlayerList().forEach((p) => exports.room.setPlayerAvatar(p.id, ""));
    };
    exports.room.onPositionsReset = () => {
        (0, out_1.clearThrowInBlocks)();
        if (exports.game) {
            exports.game.animation = false;
            exports.room.setDiscProperties(0, {
                xspeed: 0,
                yspeed: 0,
                xgravity: 0,
                ygravity: 0,
            }); // without this, there was one tick where the ball's gravity was applied, and the ball has moved after positions reset.
            exports.game.ballRotation = { x: 0, y: 0, power: 0 };
        }
    };
    exports.room.onGameStop = (_) => {
        if (exports.game) {
            exports.game = null;
        }
    };
    exports.room.onPlayerTeamChange = (p) => {
        if (process.env.DEBUG) {
            //room.setPlayerDiscProperties(p.id, {x: -10, y: 0})
        }
        (0, exports.toAug)(p).team = p.team;
    };
    exports.room.onPlayerBallKick = (p) => {
        if (exports.game) {
            const pp = (0, exports.toAug)(p);
            (0, teamplayBoost_1.teamplayBoost)(exports.game, p);
            (0, rotateBall_1.applyRotation)(exports.game, p);
            (0, offside_1.handleLastTouch)(exports.game, pp);
            if (pp.activation > 20) {
                pp.activation = 0;
                exports.room.setPlayerAvatar(p.id, "");
            }
        }
    };
    exports.room.onRoomLink = (url) => {
        console.log(`Room link: ${url}`);
        console.log(`Admin Password: ${exports.adminPass}`);
    };
    (0, chooser_2.default)(exports.room); // must be called at the end
});
exports.default = roomBuilder;
