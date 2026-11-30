/**
 * cPanel / CloudLinux Node.js startup file.
 * Application startup file in cPanel should be: app.js
 *
 * Before first start (via SSH):
 *   source /home/logowebc/nodevenv/machenicapp/20/bin/activate && cd /home/logowebc/machenicapp
 *   npm install
 *   npx prisma generate
 *   npx prisma db push
 *   npm run build
 * Then Restart the app in cPanel.
 */
try {
  require('./dist/server.js');
} catch (err) {
  console.error('[FindMachenic] Failed to start. Did you run: npm install && npx prisma generate && npm run build ?');
  console.error(err);
  process.exit(1);
}
