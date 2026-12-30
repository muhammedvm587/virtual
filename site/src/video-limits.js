// Decimal MB, matching the upload progress display. A large file is sent in
// small requests so the server never has to hold the whole movie in memory.
export const videoBytes = 100_000_000;
export const chunkBytes = 3_000_000;
export const maxParts = Math.ceil(videoBytes / chunkBytes);
export const videoLimitMessage = 'Videos must be 100 MB (100,000,000 bytes) or smaller.';
