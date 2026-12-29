// A thread has no storage of its own, where the language is, so it comes as its name. It goes before
// anything else, because the language is chosen as its module loads.
globalThis.localStorage = { getItem: () => name };
