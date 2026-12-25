const mongoose = require('mongoose');
const path = require('path');
const crypto = require('crypto');

const schema = new mongoose.Schema({
  _id: String,
  bytes: {type: Buffer, required: true, select: false},
  filename: {type: String, required: true}
}, {timestamps: true, versionKey: false});
const PrivateFile = mongoose.models.PrivateFile || mongoose.model('PrivateFile', schema);
const PREFIX = 'mongo-file:';
function idOf(ref) {
  const match = /^mongo-file:([a-f0-9]{32})$/.exec(String(ref || ''));
  return match ? match[1] : null;
}
async function save(file) {
  if (!file || !Buffer.isBuffer(file.buffer) || file.buffer.length > 4 * 1024 * 1024) throw new Error('Invalid attachment (maximum 4 MB).');
  const id = crypto.randomBytes(16).toString('hex');
  await PrivateFile.create({_id: id, bytes: file.buffer, filename: path.basename(file.originalname || 'attachment')});
  return PREFIX + id;
}
async function remove(ref) {
  const id = idOf(ref);
  if (id) await PrivateFile.deleteOne({_id:id});
  // An old Render local path is not accessible from this deployment.
}
async function send(res, ref, filename) {
  const id = idOf(ref);
  if (!id) return res.status(404).json({success:false,message:'This legacy attachment is stored on the original Render server. Open it from the original website.'});
  const file = await PrivateFile.findById(id).select('+bytes');
  if (!file) return res.status(404).json({success:false,message:'Attachment not found.'});
  res.set('Cache-Control','private, no-store');
  res.set('X-Content-Type-Options','nosniff');
  res.attachment(path.basename(filename || file.filename));
  res.type('application/octet-stream');
  return res.send(Buffer.from(file.bytes));
}
module.exports = { save, remove, send };
