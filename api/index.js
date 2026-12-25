// Vercel HTTP entrypoint. Never starts the persistent Render worker or rotates admin credentials.
// Enforce production before Express, dotenv, cookie and JWT configuration load.
process.env.NODE_ENV = 'production';
let app, connect;
try {
  app = require('../src/app');
  ({connect} = require('../src/config/vercelDatabase'));
} catch (err) {
  // Fail closed without exposing initialization errors or configuration values.
  console.error('Vercel startup failed. Check production configuration.');
}
function unavailable(res) {
  res.statusCode = 503;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  return res.end(JSON.stringify({success:false,message:'Service temporarily unavailable. Please try again later.'}));
}
const protectedPages = /^\/(portal|admin|admin-workspace|employee|intern|management)\/?$/;
module.exports = async function handler(req,res) {
  if (!app || !connect) return unavailable(res);
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (/^\/(?:client(?:-login)?|api\/workspace\/client|api\/workspace-admin\/clients)(?:\/|$)/i.test(pathname)) return app(req,res);
  if (req.method !== 'OPTIONS' &&
      ((pathname.startsWith('/api/') && !['/api/health','/api/notifications/status'].includes(pathname)) || protectedPages.test(pathname))) {
    try { await connect(); }
    catch (err) {
      console.error('Database connection unavailable.');
      return unavailable(res);
    }
  }
  return app(req,res);
};
