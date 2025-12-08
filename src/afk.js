"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.afk = void 0;
const __1 = require("..");
const message_1 = require("./message");
const __2 = require("..");
let j = 0;
exports.afk = {
    onTick: () => {
        if (!process.env.DEBUG) {
            j += 6;
        }
        if (j > 60) {
            j = 0;
            __1.players
                .filter((p) => p.team == 1 || p.team == 2)
                .forEach((p) => {
                var _a;
                // Skip admins - don't move them to spectators
                if ((_a = __1.room.getPlayer(p.id)) === null || _a === void 0 ? void 0 : _a.admin) {
                    return;
                }
                p.afkCounter += 1;
                if (p.afkCounter == 14) {
                    (0, message_1.sendMessage)("Vas a ser movido a AFK en 5 segundos...", p);
                }
                else if (p.afkCounter > 19) {
                    p.afkCounter = 0;
                    __1.room.setPlayerTeam(p.id, 0);
                    p.afk = true;
                }
            });
        }
    },
    onActivity: (p) => {
        (0, __2.toAug)(p).afkCounter = 0;
    },
};
