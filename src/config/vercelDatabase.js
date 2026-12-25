const mongoose = require('mongoose');
let pending;
async function connect() {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (!pending) {
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required on Vercel.');
    mongoose.set('strictQuery', false);
    pending = mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000, maxPoolSize: 5, minPoolSize: 0
    }).then(() => mongoose.connection).finally(() => { pending = undefined; });
  }
  return pending;
}
module.exports = {connect};
