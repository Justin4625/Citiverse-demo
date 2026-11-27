// The demo runs without AI: no local model, no network. Same interface as the game's ai.js, so
// every game falls back to its built-in content.

export const isAvailable = () => Promise.resolve(false);

export const modelName = () => null;

export const chat = async () => null;
