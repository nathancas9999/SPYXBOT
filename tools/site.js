// Fabrique dist/ : la version en ligne, sans serveur, pour GitHub Pages.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
const N = 'node_modules/', D = 'dist/';
const LIBS = ['three/build/three.module.js', 'three/build/three.core.js', 'three/LICENSE', 'peerjs/dist/peerjs.min.js', 'peerjs/LICENSE',
  ...['postprocessing/Pass', 'objects/Reflector', 'utils/BufferGeometryUtils'].map(f => `three/examples/jsm/${f}.js`)];
await rm(D, { recursive: true, force: true });
await cp('public', D, { recursive: true });
await cp('shared', D + 'shared', { recursive: true });
for (const f of LIBS) { await mkdir(path.dirname(D + 'vendor/' + f), { recursive: true }); await cp(N + f, D + 'vendor/' + f); }
await writeFile(D + 'index.html', (await readFile(D + 'index.html', 'utf8')).replace('<html lang="fr">', '<html lang="fr" data-enligne>'));
await writeFile(D + '.nojekyll', '');
console.log('Site prêt dans dist/');
