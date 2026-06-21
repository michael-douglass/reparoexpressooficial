/**
 * Applies local SQL migration parts via stdin JSON to stdout for tooling.
 * Usage: node apply_via_mcp.js part1|part2|part3
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const part = process.argv[2];
const map = {
  part1: '_part1.sql',
  part2: '_part2.sql',
  part3: '_part3.sql',
};

if (!map[part]) {
  console.error('Usage: node apply_via_mcp.js part1|part2|part3');
  process.exit(1);
}

const sql = fs.readFileSync(path.join(__dirname, map[part]), 'utf8');
process.stdout.write(JSON.stringify({ name: `20260619120000_mvp_fresh_schema_${part}`, query: sql }));
