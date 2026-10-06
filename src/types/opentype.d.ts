/**
 * opentype.js ships no type declarations and there's no @types/opentype.js
 * package. We only ever touch a handful of its API surface (see the
 * `OpentypeModuleShape`/`OpentypeFont`/`OpentypeGlyph` types declared
 * locally in `src/components/Signature.tsx`), so this ambient module
 * declaration just tells TypeScript "trust the explicit casts at the call
 * site" instead of failing the build with TS7016.
 */
declare module 'opentype.js';
