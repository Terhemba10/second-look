// Puts the on-device text reader in public/, so it is served by this app and never from another site.
import { copyFileSync, mkdirSync } from 'node:fs';

mkdirSync('public/tesseract', { recursive: true });
for (const file of [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz',
]) copyFileSync(`node_modules/${file}`, `public/tesseract/${file.split('/').pop()}`);
