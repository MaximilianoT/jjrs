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
exports.game = exports.room = exports.db = exports.toAug = exports.players = exports.Game = exports.PlayerAugmented = exports.version = void 0;
const command_1 = require("./src/command");
const message_1 = require("./src/message");
const out_1 = require("./src/out");
const superpower_1 = require("./src/superpower");
const offside_1 = require("./src/offside");
const foul_1 = require("./src/foul");
const fs = __importStar(require("fs"));
const slowdown_1 = require("./src/slowdown");
const settings_1 = require("./src/settings");
const chooser_1 = __importDefault(require("./src/chooser"));
const welcome_1 = require("./src/welcome");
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
        this.slowdown = 0;
        this.slowdownUntil = 0;
        this.cooldownUntil = 0;
        this.canCallFoulUntil = 0;
        this.fouledAt = { x: 0, y: 0 };
        this.afk = false;
        this.afkCounter = 0;
        this.elo = 1200;
        this.isClassified = p.isClassified || false;
        this.chatCooldownUntil = p.chatCooldownUntil || 0;
    }
    get position() { return exports.room.getPlayer(this.id).position; }
}
exports.PlayerAugmented = PlayerAugmented;
class Game {
    constructor() {
        this.eventCounter = 0; // to debounce some events
        this.inPlay = true;
        this.lastTouch = null;
        this.animation = false;
        this.ballRotation = { x: 0, y: 0, power: 0 };
        this.positionsDuringPass = [];
        this.skipOffsideCheck = false;
        this.currentPlayers = [...exports.players];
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
            const isTouching = dist < (prop.radius + ball.radius + 0.1);
            if (isTouching) {
                const pAug = (0, exports.toAug)(p);
                pAug.sliding = false;
                (0, offside_1.handleLastTouch)(this, pAug);
                return;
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
    const found = exports.players.find(pp => pp.id == p.id);
    if (!found) {
        throw (`Lookup for player with id ${p.id} failed. Player is not in the players array: ${JSON.stringify(exports.players)}`);
    }
    return found;
};
exports.toAug = toAug;
//process.stdin.on("data", d => {
//  const r = room
//  const result = eval(d.toString())
//  console.log(result)
//})
const roomBuilder = (HBInit, args) => __awaiter(void 0, void 0, void 0, function* () {
    exports.room = HBInit(args);
    const rsStadium = fs.readFileSync('./rs5.hbs', { encoding: 'utf8', flag: 'r' });
    exports.room.setCustomStadium(rsStadium);
    exports.room.setTimeLimit(5);
    exports.room.setScoreLimit(0);
    exports.room.startGame();
    //room.startGame()
    //const loop = async () => {
    //  if (!game || !room.getScores()) {
    //    setTimeout(loop, 1000/60)
    //    return
    //  }
    //  if (game.inPlay) {
    //    game.handleBallOutOfBounds()
    //  } else {
    //    game.handleBallInPlay()
    //  }
    //  setTimeout(loop, 1000/60)
    //}
    //loop()  // there were issues during throwIn using onGameTick loop. should be changed to onGameTick when bug is solved
    let i = 0;
    exports.room.onGameTick = () => {
        if (!exports.game) {
            return;
        }
        if (exports.game.inPlay) {
            exports.game.handleBallOutOfBounds();
        }
        else {
            exports.game.handleBallInPlay();
        }
        exports.game.handleBallTouch();
        exports.game.checkAllX();
        exports.game.rotateBall();
        exports.game.checkFoul();
        i++;
        if (i > 6) {
            i = 0;
            exports.game.applySlowdown();
        }
    };
    exports.room.onPlayerJoin = (p) => __awaiter(void 0, void 0, void 0, function* () {
        if (process.env.DEBUG) {
            exports.room.setPlayerAdmin(p.id, true);
            //room.setPlayerTeam(p.id, 1)
        }
        if (!process.env.DEBUG) {
            if (exports.players.map(p => p.auth).includes(p.auth)) {
                exports.room.kickPlayer(p.id, "You are already on the server.", false);
            }
        }
        (0, welcome_1.welcomePlayer)(exports.room, p);
        exports.room.setPlayerAvatar(p.id, "");
        let newPlayer = new PlayerAugmented(p);
        if (exports.game) {
            const found = exports.game.currentPlayers.find(pp => pp.auth == p.auth);
            if (found) {
                newPlayer = new PlayerAugmented(Object.assign(Object.assign({}, p), { foulsMeter: found.foulsMeter, cardsAnnounced: found.foulsMeter, slowdown: found.slowdown, slowdownUntil: found.slowdownUntil }));
            }
        }
        exports.players.push(newPlayer);
    });
    exports.room.onPlayerLeave = (p) => __awaiter(void 0, void 0, void 0, function* () {
        exports.players = exports.players.filter(pp => p.id != pp.id);
    });
    exports.room.onPlayerChat = (p, msg) => {
        const pp = (0, exports.toAug)(p);
        if (process.env.DEBUG) {
            if (msg == 'a') {
                exports.room.setPlayerDiscProperties(p.id, { x: -10 });
            }
            console.log('paug', pp);
            console.log('props', exports.room.getPlayerDiscProperties(p.id));
            console.log('ball', exports.room.getDiscProperties(0));
            console.log('game', exports.game);
        }
        if ((0, command_1.isCommand)(msg)) {
            (0, command_1.handleCommand)(pp, msg);
            return false;
        }
        (0, message_1.playerMessage)(pp, msg);
        return false;
    };
    exports.room.onGameStart = _ => {
        exports.game = new Game();
        exports.players.forEach(p => {
            p.slowdownUntil = 0;
            p.foulsMeter = p.foulsMeter || 0;
            p.cardsAnnounced = p.cardsAnnounced || 0;
            p.activation = 0;
            p.sliding = false;
            p.slowdown = 0;
            p.slowdownUntil = 0;
            p.cooldownUntil = 0;
            p.canCallFoulUntil = 0;
        });
        (0, out_1.clearThrowInBlocks)();
        exports.room.getPlayerList().forEach(p => exports.room.setPlayerAvatar(p.id, ""));
    };
    exports.room.onPositionsReset = () => {
        (0, out_1.clearThrowInBlocks)();
        if (exports.game) {
            exports.game.ballRotation = { x: 0, y: 0, power: 0 };
        }
    };
    exports.room.onGameStop = _ => {
        if (exports.game) {
            exports.game = null;
        }
    };
    exports.room.onPlayerTeamChange = p => {
        if (process.env.DEBUG) {
            //room.setPlayerDiscProperties(p.id, {x: -10, y: 0})
        }
        (0, exports.toAug)(p).team = p.team;
    };
    exports.room.onPlayerBallKick = p => {
        if (exports.game) {
            const pp = (0, exports.toAug)(p);
            if (exports.game.rotateNextKick) {
                const props = exports.room.getPlayerDiscProperties(p.id);
                const spMagnitude = Math.sqrt(props.xspeed ** 2 + props.yspeed ** 2);
                const vecXsp = props.xspeed / spMagnitude;
                const vecYsp = props.yspeed / spMagnitude;
                exports.game.ballRotation = { x: -vecXsp, y: -vecYsp, power: spMagnitude ** 0.5 * 10 };
                exports.game.rotateNextKick = false;
                exports.room.setDiscProperties(0, { invMass: settings_1.defaults.ballInvMass });
            }
            (0, offside_1.handleLastTouch)(exports.game, pp);
            if (pp.activation > 20) {
                pp.activation = 0;
                exports.room.setPlayerAvatar(p.id, "");
            }
        }
    };
    exports.room.onRoomLink = url => {
        console.log(`Room link: ${url}`);
    };
    (0, chooser_1.default)(exports.room); // must be called at the end
});
exports.default = roomBuilder;
