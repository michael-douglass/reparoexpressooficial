const fs = require('node:fs');
const path = require('node:path');

const part = process.argv[2];
if (!part) {
  console.error('Usage: node run-apply.cjs part1|part2|part3');
  process.exit(1);
}

const file = path.join(__dirname, `mcp_${part}.json`);
const payload = JSON.parse(fs.readFileSync(file, 'utf8'));
process.stdout.write(JSON.stringify(payload));
