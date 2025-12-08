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
exports.rotateBall = exports.sprint = exports.checkAllX = void 0;
const index_1 = require("../index");
const message_1 = require("./message");
const out_1 = require("./out");
const offside_1 = require("./offside");
const settings_1 = require("./settings");
const utils_1 = require("./utils");
const foul_1 = require("./foul");
const checkAllX = (game) => {
    index_1.players.filter(p => p.team != 0)
        .forEach(pp => {
        const props = index_1.room.getPlayerDiscProperties(pp.id);
        // When X is PRESSED
        if (props.damping == 0.959) {
            pp.activation++;
            if (new Date().getTime() < pp.canCallFoulUntil && pp.activation > 20) {
                (0, message_1.sendMessage)(`${pp.name} has called foul.`);
                if ((0, foul_1.isPenalty)(pp)) {
                    (0, out_1.penalty)(game, pp.team, pp.fouledAt);
                    pp.activation = 0;
                    pp.canCallFoulUntil = 0;
                    return;
                }
                (0, out_1.freeKick)(game, pp.team, pp.fouledAt);
                pp.activation = 0;
                pp.canCallFoulUntil = 0;
                return;
            }
            if (pp.slowdown && (new Date().getTime() > pp.canCallFoulUntil)) {
                pp.activation = 0;
                return;
            }
            if (pp.activation > 20 && pp.activation < 60) {
                index_1.room.setPlayerAvatar(pp.id, '👟');
            }
            else if (pp.activation >= 60 && pp.activation < 100) {
                index_1.room.setPlayerAvatar(pp.id, '💨');
            }
            else if (pp.activation >= 100) {
                index_1.room.setPlayerAvatar(pp.id, "");
            }
            // When X is RELEASED
        }
        else if (pp.activation > 20 && pp.activation < 60) {
            pp.activation = 0;
            finKickOrSlide(game, pp);
        }
        else if (pp.activation >= 60 && pp.activation < 100) {
            pp.activation = 0;
            if (pp.cooldownUntil > new Date().getTime()) {
                (0, message_1.sendMessage)(`Cooldown: ${Math.ceil((pp.cooldownUntil - new Date().getTime()) / 1000)}s.`, pp);
                pp.activation = 0;
                index_1.room.setPlayerAvatar(pp.id, "🚫");
                setTimeout(() => index_1.room.setPlayerAvatar(pp.id, ""), 200);
                return;
            }
            (0, exports.sprint)(game, pp);
            index_1.room.setPlayerAvatar(pp.id, '💨');
            setTimeout(() => index_1.room.setPlayerAvatar(pp.id, ""), 700);
            pp.cooldownUntil = new Date().getTime() + 18000;
        }
        else {
            pp.activation = 0;
        }
    });
};
exports.checkAllX = checkAllX;
const sprint = (game, p) => {
    if (p.slowdown) {
        return;
    }
    const props = index_1.room.getPlayerDiscProperties(p.id);
    const magnitude = Math.sqrt(props.xspeed ** 2 + props.yspeed ** 2);
    const vecX = props.xspeed / magnitude;
    const vecY = props.yspeed / magnitude;
    index_1.room.setPlayerDiscProperties(p.id, { xgravity: vecX * 0.08, ygravity: vecY * 0.08 });
    setTimeout(() => index_1.room.setPlayerDiscProperties(p.id, { xgravity: 0, ygravity: 0 }), 900);
};
exports.sprint = sprint;
const slide = (game, p, props) => __awaiter(void 0, void 0, void 0, function* () {
    index_1.room.setPlayerDiscProperties(p.id, {
        xspeed: props.xspeed * 3.2, yspeed: props.yspeed * 3.2, xgravity: -props.xspeed * 0.026, ygravity: -props.yspeed * 0.026,
    });
    index_1.room.setPlayerAvatar(p.id, '👟');
    p.sliding = true;
    yield (0, utils_1.sleep)(700);
    p.sliding = false;
    p.slowdown = 0.13;
    p.slowdownUntil = new Date().getTime() + 1000 * 3.2;
    index_1.room.setPlayerAvatar(p.id, "");
});
const finKickOrSlide = (game, p) => {
    if (game.animation) {
        return;
    }
    if (p.slowdown) {
        return;
    }
    const props = index_1.room.getPlayerDiscProperties(p.id);
    const ball = index_1.room.getDiscProperties(0);
    const dist = Math.sqrt((props.x - ball.x) ** 2 + (props.y - ball.y) ** 2);
    const activationRange = 42;
    const slideFromRange = 56;
    setTimeout(() => index_1.room.setPlayerAvatar(p.id, ""), 700);
    if (dist > activationRange && dist < slideFromRange) {
        (0, message_1.sendMessage)('Too close to the ball to slide, too far to finesse kick.', p);
        return;
    }
    else if (dist >= slideFromRange) {
        if (p.cooldownUntil > new Date().getTime()) {
            (0, message_1.sendMessage)(`Cooldown: ${Math.ceil((p.cooldownUntil - new Date().getTime()) / 1000)}s`, p);
            p.activation = 0;
            index_1.room.setPlayerAvatar(p.id, "🚫");
            setTimeout(() => index_1.room.setPlayerAvatar(p.id, ""), 200);
            return;
        }
        slide(game, p, props);
        p.cooldownUntil = new Date().getTime() + 18000;
        return;
    }
    if (dist < settings_1.defaults.ballRadius + settings_1.defaults.playerRadius + 1) {
        (0, message_1.sendMessage)('Too close to the ball.', p);
        return;
    }
    index_1.room.setPlayerAvatar(p.id, "🎯");
    game.rotateNextKick = false;
    index_1.room.setDiscProperties(0, { invMass: settings_1.defaults.ballInvMass });
    const xx = ball.x - props.x;
    const yy = ball.y - props.y;
    const magnitude = Math.sqrt(xx ** 2 + yy ** 2);
    const vecX = xx / magnitude;
    const vecY = yy / magnitude;
    const dir = { x: vecX, y: vecY };
    const totalXspeed = ((dir.x + props.xspeed * 0.4) * (activationRange - dist) ** 0.2) * 4;
    const totalYspeed = ((dir.y + props.yspeed * 0.4) * (activationRange - dist) ** 0.2) * 4;
    index_1.room.setDiscProperties(0, {
        xspeed: totalXspeed,
        yspeed: totalYspeed
    });
    const spMagnitude = Math.sqrt(props.xspeed ** 2 + props.yspeed ** 2);
    const vecXsp = props.xspeed / spMagnitude;
    const vecYsp = props.yspeed / spMagnitude;
    game.ballRotation = { x: -vecXsp, y: -vecYsp, power: spMagnitude * (activationRange - dist) ** 0.2 * 6 };
    (0, offside_1.handleLastTouch)(game, p);
};
const rotateBall = (game) => {
    if (game.ballRotation.power < 0.1) {
        game.ballRotation.power = 0;
        index_1.room.setDiscProperties(0, {
            xgravity: 0,
            ygravity: 0,
        });
        return;
    }
    index_1.room.setDiscProperties(0, {
        xgravity: 0.01 * game.ballRotation.x * game.ballRotation.power,
        ygravity: 0.01 * game.ballRotation.y * game.ballRotation.power,
    });
    game.ballRotation.power *= 0.96;
};
exports.rotateBall = rotateBall;
