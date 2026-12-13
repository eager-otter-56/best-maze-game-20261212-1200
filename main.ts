// Lantern Atlas hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it)
// and writes dossier.json there with buildDossier from the kit vendor
// library. The output directory itself is never deleted — only the
// entries this program owns inside it are refreshed — and every copied
// file is chmod 0644. Runs are deterministic: same repository, same
// bytes out.

import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// Dossier caps for this competition: 160 KiB of source text, at most
// four screenshots of at most 256 KiB each.
const CAPS = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
};

function listFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) out.push(relative(root, full));
    }
  };
  walk(root);
  return out.sort();
}

function copyTree(name: string): number {
  const source = join(repoDir, name);
  const target = join(outputDir, name);
  // Refresh only the owned entry; the output directory itself stays.
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  let count = 0;
  for (const rel of listFiles(source)) {
    const destination = join(target, rel);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(source, rel), destination);
    chmodSync(destination, 0o644);
    count++;
  }
  return count;
}

function main(): void {
  if (!existsSync(join(repoDir, 'game', 'index.html'))) {
    throw new Error('game/index.html missing — run from the Lantern Atlas repository');
  }
  mkdirSync(outputDir, { recursive: true });
  const gameFiles = copyTree('game');
  const screenshots = copyTree('screenshots');

  const dossier = buildDossier(repoDir, CAPS);
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);

  const size = statSync(dossierPath).size;
  console.log(
    `Lantern Atlas: copied ${gameFiles} game files and ${screenshots} screenshots, `
    + `dossier.json ${size} bytes -> ${outputDir}`,
  );
}

main();
