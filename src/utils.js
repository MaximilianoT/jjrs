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
exports.blendColorsInt = exports.decodeHexIP = void 0;
const index_1 = require("../index");
// Decode hex-encoded IP address from connection string
const decodeHexIP = (hexString) => {
    if (!hexString)
        return null;
    try {
        // Remove any whitespace
        const cleanHex = hexString.trim();
        // Check if it's a valid hex string (IPv4 = 8 chars, IPv6 = 32 chars)
        if (!/^[0-9a-fA-F]+$/.test(cleanHex)) {
            // If not hex, return as-is (might already be decoded)
            return cleanHex;
        }
        // IPv4: 8 hex characters = 4 bytes
        if (cleanHex.length === 8) {
            const bytes = [];
            for (let i = 0; i < 8; i += 2) {
                const byte = parseInt(cleanHex.substr(i, 2), 16);
                bytes.push(byte);
            }
            return bytes.join('.');
        }
        // IPv6: 32 hex characters = 16 bytes
        if (cleanHex.length === 32) {
            const groups = [];
            for (let i = 0; i < 32; i += 4) {
                const group = cleanHex.substr(i, 4);
                groups.push(group);
            }
            // Format as IPv6: xxxx:xxxx:xxxx:xxxx:xxxx:xxxx:xxxx:xxxx
            return groups.join(':').replace(/(^|:)0+([0-9a-fA-F])/g, '$1$2');
        }
        // If length doesn't match IPv4 or IPv6, return as-is
        return cleanHex;
    }
    catch (e) {
        console.log("Error decoding hex IP:", e);
        return hexString; // Return original on error
    }
};
exports.decodeHexIP = decodeHexIP;
const blendColorsInt = (color1, color2, percentage) => {
    // Ensure the percentage is between 0 and 100
    percentage = Math.min(100, Math.max(0, percentage));
    export const getOrCreatePlayer = (p) => __awaiter(void 0, void 0, void 0, function* () {
        const auth = p.auth;
        const playerInDb = yield index_1.db.get('SELECT * FROM players WHERE auth=?', [auth]);
        if (!playerInDb) {
            const res = yield index_1.db.run('INSERT INTO players(auth, name, points) VALUES (?, ?, ?)', [p.auth, p.name, 0]);
            const newPlayer = { id: res.lastID, name: p.name, points: 0 };
            return newPlayer;
        }
        return playerInDb;
    });
    export const getStats = (p) => __awaiter(void 0, void 0, void 0, function* () {
        const playerInDb = yield getOrCreatePlayer(p);
        const stats = yield index_1.db.get('SELECT * FROM stats WHERE playerId=?', [playerInDb.id]);
        if (!stats) {
            yield index_1.db.run('INSERT INTO stats(playerId, mapSlug) VALUES (?)', [playerInDb.id]);
            return { playerId: playerInDb.id };
        }
        return stats;
    });
    export const setStats = (p, key, value) => __awaiter(void 0, void 0, void 0, function* () {
        const auth = p.auth;
        const playerInDb = yield index_1.db.get('SELECT id FROM players WHERE auth=?', [auth]);
        const query = 'UPDATE stats SET ' + key + '=? WHERE playerId=?';
        yield index_1.db.run(query, [value, playerInDb.id]);
    });
    export const msToHhmmss = (ms) => {
        if (!ms) {
            return '-';
        }
        const hours = Math.floor(ms / (1000 * 60 * 60));
        ms %= (1000 * 60 * 60);
        const minutes = Math.floor(ms / (1000 * 60));
        ms %= (1000 * 60);
        const seconds = Math.floor(ms / 1000);
        const milliseconds = ms % 1000;
        // Ensure two digits for hours, minutes, and seconds, and three digits for milliseconds
        const formattedHours = String(hours).padStart(2, '0');
        const formattedMinutes = String(minutes).padStart(2, '0');
        const formattedSeconds = String(seconds).padStart(2, '0');
        const formattedMilliseconds = String(milliseconds).padStart(3, '0');
        // Return the formatted string
        return `${formattedHours}:${formattedMinutes}:${formattedSeconds}.${formattedMilliseconds}`;
    };
    export const addTransparency = (p) => {
        let cf = index_1.room.CollisionFlags;
        // @ts-ignore
        index_1.room.setPlayerDiscProperties(p.id, { cGroup: cf.c1 });
    };
};
exports.blendColorsInt = blendColorsInt;
