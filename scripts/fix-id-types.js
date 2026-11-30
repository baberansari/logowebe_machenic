const fs = require('fs');
const path = require('path');

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.ts$/.test(entry.name)) files.push(full);
  }
  return files;
}

const root = path.join(__dirname, '../src');
const files = walk(root);

const replacements = [
  [/userId: string/g, 'userId: number'],
  [/actorId: string/g, 'actorId: number'],
  [/bookingId: string/g, 'bookingId: number'],
  [/shopId: string/g, 'shopId: number'],
  [/staffId: string/g, 'staffId: number'],
  [/vehicleId: string/g, 'vehicleId: number'],
  [/packageId: string/g, 'packageId: number'],
  [/serviceId: string/g, 'serviceId: number'],
  [/getBookingOrThrow\(id: string\)/g, 'getBookingOrThrow(id: number)'],
  [/getShopById\(id: string\)/g, 'getShopById(id: number)'],
  [/getUserById\(id: string\)/g, 'getUserById(id: number)'],
  [/getStaffById\(id: string,/g, 'getStaffById(id: number,'],
  [/getVehicle\(userId: number, id: string\)/g, 'getVehicle(userId: number, id: number)'],
  [/deleteVehicle\(userId: number, id: string\)/g, 'deleteVehicle(userId: number, id: number)'],
  [/deleteStaff\(id: string,/g, 'deleteStaff(id: number,'],
  [/deleteShop\(shopId: number,/g, 'deleteShop(shopId: number,'],
  [/updateAccountStatus\(id: string,/g, 'updateAccountStatus(id: number,'],
  [/deleteAccount\(userId: number\)/g, 'deleteAccount(userId: number)'],
  [/String\(req\.params\.id\)/g, 'Number(req.params.id)'],
  [/String\(req\.params\.bookingId\)/g, 'Number(req.params.bookingId)'],
  [/String\(req\.params\.shopId\)/g, 'Number(req.params.shopId)'],
  [/String\(req\.params\.staffId\)/g, 'Number(req.params.staffId)'],
  [/\.isUUID\(\)/g, '.isInt({ min: 1 }).toInt()'],
  [/\.isUUID\(\)/g, '.isInt({ min: 1 }).toInt()'],
];

// More specific function signatures that remain string id
const extra = [
  [/export async function getBooking\(id: string,/g, 'export async function getBooking(id: number,'],
  [/export async function acceptBooking\(id: string,/g, 'export async function acceptBooking(id: number,'],
  [/  id: string,\n  userId: number/g, '  id: number,\n  userId: number'],
  [/id: string,\n  actorId: number/g, 'id: number,\n  actorId: number'],
  [/userId: number,\n  id: string,/g, 'userId: number,\n  id: number,'],
  [/\{ id: string; customer\?/g, '{ id: number; customer?'],
  [/userId\?: string/g, 'userId?: number'],
];

for (const file of files) {
  let content = fs.readFileSync(file, 'utf8');
  const before = content;
  for (const [re, to] of replacements) content = content.replace(re, to);
  for (const [re, to] of extra) content = content.replace(re, to);
  if (content !== before) {
    fs.writeFileSync(file, content);
    console.log('updated', path.relative(root, file));
  }
}

console.log('done');
