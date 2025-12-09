import HaxballJS from "haxball.js";
import roomBuilder from "./index";
import config from "./config";

console.log("Starting Haxball server...");
HaxballJS.then((HBInit) => {
  console.log("HaxballJS initialized, creating room...");
  console.log("Token being used:", config.token ? `${config.token.substring(0, 10)}...` : "MISSING");
  roomBuilder(HBInit, { ...config, noPlayer: true }); // noPlayer is required for team chooser to work correctly
}).catch((err) => {
  console.error("Failed to initialize HaxballJS:", err);
  process.exit(1);
});

// Keep the process running
process.on('SIGINT', () => {
  console.log('\nServer shutting down...');
  process.exit(0);
});
