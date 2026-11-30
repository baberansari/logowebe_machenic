const fs = require('fs');
const path = require('path');

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const root = path.join(__dirname, '../../mobile/src');
const files = walk(root);

const replacements = [
  [/\bid: string;/g, 'id: number;'],
  [/\buserId: string;/g, 'userId: number;'],
  [/\bstaffId: string;/g, 'staffId: number;'],
  [/\bshopId: string;/g, 'shopId: number;'],
  [/\bbookingId: string;/g, 'bookingId: number;'],
  [/\bauthorId: string;/g, 'authorId: number;'],
  [/shopId\?: string;/g, 'shopId?: number;'],
  [/staffId\?: string;/g, 'staffId?: number;'],
  [/bookingId\?: string/g, 'bookingId?: number'],
  [/\(id: string\)/g, '(id: number)'],
  [/\(id: string,/g, '(id: number,'],
  [/staffId: string\)/g, 'staffId: number)'],
];

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  const before = content;
  for (const [re, to] of replacements) content = content.replace(re, to);
  if (content !== before) {
    fs.writeFileSync(file, content);
    console.log('updated', path.relative(root, file));
  }
}
