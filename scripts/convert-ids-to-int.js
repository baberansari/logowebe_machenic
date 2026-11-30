const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../prisma/schema.prisma');
let s = fs.readFileSync(schemaPath, 'utf8');

s = s.replace(/String(\s+)@id @default\(uuid\(\)\)/g, 'Int$1@id @default(autoincrement())');

const fkFields = [
  'userId',
  'ownerId',
  'shopId',
  'customerId',
  'vehicleId',
  'categoryId',
  'packageId',
  'serviceId',
  'bookingId',
  'staffId',
  'conversationId',
  'senderId',
  'authorId',
  'subjectId',
  'reviewedBy',
  'cancelledBy',
  'changedBy',
  'submittedBy',
  'confirmedBy',
];

for (const f of fkFields) {
  const re = new RegExp('(' + f + '\\s+)String', 'g');
  s = s.replace(re, '$1Int');
}

fs.writeFileSync(schemaPath, s);
console.log('uuid leftovers:', (s.match(/uuid\(\)/g) || []).length);
console.log('autoincrement count:', (s.match(/autoincrement\(\)/g) || []).length);
