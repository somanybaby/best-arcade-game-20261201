// LUMEN DRIFT — make.fun entry program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json there with the vendored make.fun
// library. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
// Clear only the entries INSIDE the output directory, never the directory
// itself: the grader mounts it root-owned, and removing or renaming the
// mount point fails with EPERM. Emptying its contents is always allowed.
// A previous run may have left read-only directories behind (copied file
// modes), so make each entry writable before removing it.
function makeWritable(path: string): void {
  try {
    const st = lstatSync(path);
    if (st.isDirectory()) {
      chmodSync(path, 0o755);
      for (const child of readdirSync(path)) makeWritable(join(path, child));
    } else {
      chmodSync(path, 0o644);
    }
  } catch { /* best effort; rmSync below reports any real failure */ }
}
for (const entry of readdirSync(out)) {
  const target = join(out, entry);
  makeWritable(target);
  rmSync(target, { recursive: true, force: true });
}

cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: dossier text under 163,840 bytes, at most 4
// screenshots of at most 256 KiB each, game/ within its file/byte/path caps.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
