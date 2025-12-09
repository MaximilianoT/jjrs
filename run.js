"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const haxball_js_1 = __importDefault(require("haxball.js"));
const index_1 = __importDefault(require("./index"));
const config_1 = __importDefault(require("./config"));
console.log("Starting Haxball server...");
haxball_js_1.default.then((HBInit) => {
    console.log("HaxballJS initialized, creating room...");
    console.log("Token being used:", config_1.default.token ? `${config_1.default.token.substring(0, 10)}...` : "MISSING");
    (0, index_1.default)(HBInit, Object.assign(Object.assign({}, config_1.default), { noPlayer: true })); // noPlayer is required for team chooser to work correctly
}).catch((err) => {
    console.error("Failed to initialize HaxballJS:", err);
    process.exit(1);
});
// Keep the process running
process.on('SIGINT', () => {
    console.log('\nServer shutting down...');
    process.exit(0);
});
