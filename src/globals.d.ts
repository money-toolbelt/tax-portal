/** The tax-engine commit in engine.lock, written in at build time. */
declare const __ENGINE_COMMIT__: string;
/** The Rust version in engine.lock that compiled the engine. */
declare const __ENGINE_RUST__: string;
/** Set by tools/pwa.ts: the site has withdrawn its service worker. */
declare const __PWA_WITHDRAWN__: boolean;
