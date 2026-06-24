/**
 * Aplica as funções admin no Supabase remoto.
 *
 * Uso (PowerShell):
 *   $env:SUPABASE_ACCESS_TOKEN="seu-token-do-dashboard"
 *   node scripts/apply-admin-functions.mjs
 *
 * Token: https://supabase.com/dashboard/account/tokens
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_REF = 'sedvqswypuhpiglnilxk';
const token = process.env.SUPABASE_ACCESS_TOKEN;

if (!token) {
  console.error('Defina SUPABASE_ACCESS_TOKEN (Dashboard → Account → Access Tokens)');
  process.exit(1);
}

const files = [
  '../supabase/migrations/20260622120000_admin_registration_control.sql',
  '../supabase/migrations/20260622130000_admin_reset_password.sql',
];

const query = files
  .map((file) => fs.readFileSync(path.join(__dirname, file), 'utf8'))
  .join('\n\n');

const response = await fetch(`https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ query }),
});

const body = await response.text();

if (!response.ok) {
  console.error('Falha ao aplicar SQL:', response.status, body);
  process.exit(1);
}

console.log('SQL aplicado com sucesso.');
console.log(body);
