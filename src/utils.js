"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.blendColorsInt = exports.decodeHexIP = exports.sleep = void 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
exports.sleep = sleep;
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
    // Extract RGB components from integer color values
    const extractRGB = (color) => {
        const r = (color >> 16) & 0xff;
        const g = (color >> 8) & 0xff;
        const b = color & 0xff;
        return { r, g, b };
    };
    // Combine RGB components back into an integer color
    const combineRGB = (r, g, b) => {
        return (r << 16) | (g << 8) | b;
    };
    // Blend the RGB values
    const blend = (c1, c2, p) => {
        return Math.round(c1 + (c2 - c1) * (p / 100));
    };
    // Extract RGB values from the two input colors
    const rgb1 = extractRGB(color1);
    const rgb2 = extractRGB(color2);
    // Blend each RGB component individually
    const r = blend(rgb1.r, rgb2.r, percentage);
    const g = blend(rgb1.g, rgb2.g, percentage);
    const b = blend(rgb1.b, rgb2.b, percentage);
    // Combine the blended RGB components back into an integer
    return combineRGB(r, g, b);
};
exports.blendColorsInt = blendColorsInt;
