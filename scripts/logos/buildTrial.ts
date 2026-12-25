/** `npx tsx scripts/logos/buildTrial.ts <file.html>`: the logo editor in one file that opens without a network. */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { build, type Rollup } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const made = await build({
  root, configFile: false, logLevel: 'warn', plugins: [react()], define: { 'process.env.NODE_ENV': '"production"' },
  build: { write: false, assetsInlineLimit: 1e8, cssCodeSplit: false, lib: { entry: 'scripts/logos/trial.tsx', formats: ['iife'], name: 'Prova', cssFileName: 'prova' } },
}) as Rollup.RollupOutput | Rollup.RollupOutput[];
const output = (Array.isArray(made) ? made[0]! : made).output;
const js = output.map((o) => (o.type === 'chunk' ? o.code : '')).join('').replaceAll('</script', '<\\/script');
const css = output.map((o) => (o.type === 'asset' && o.fileName.endsWith('.css') ? String(o.source) : '')).join('');
writeFileSync(process.argv[2] ?? 'prova-editor.html', `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"><title>Prova dell’editor dei loghi</title><style>${css}</style></head><body><div id="root"></div><script>${js}</script></body></html>`);
