// Vercel HTTP entrypoint. Never starts the persistent Render worker or rotates admin credentials.
const app = require('../src/app');
const {connect} = require('../src/config/vercelDatabase');
const protectedPages = /^\/(portal|admin|admin-workspace|employee|intern|management|client)\/?$/;
module.exports = async function handler(req,res) {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  if (req.method !== 'OPTIONS' &&
      ((pathname.startsWith('/api/') && !['/api/health','/api/notifications/status'].includes(pathname)) || protectedPages.test(pathname))) {
    try { await connect(); }
    catch (err) {
      console.error('Database connection unavailable:', err.name);
      res.statusCode=503;
      res.setHeader('Content-Type','application/json');
      res.setHeader('Cache-Control','no-store');
      return res.end(JSON.stringify({success:false,message:'Database temporarily unavailable. Verify MONGODB_URI and database network access.'}));
    }
  }
  return app(req,res);
};
