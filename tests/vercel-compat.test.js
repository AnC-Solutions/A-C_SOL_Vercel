'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
process.env.NODE_ENV = 'production';
process.env.JWT_SECRET = 'test-only-not-a-real-secret-123456789';
delete process.env.MONGODB_URI;

test('Vercel cold start imports without creating directories or writing files', () => {
  const mkdir = fs.mkdirSync, write = fs.writeFileSync;
  try {
    fs.mkdirSync = () => { throw new Error('EROFS: mkdir denied'); };
    fs.writeFileSync = () => { throw new Error('EROFS: write denied'); };
    assert.equal(typeof require('../api/index'), 'function');
  } finally { fs.mkdirSync=mkdir; fs.writeFileSync=write; }
});

test('Vercel handler serves portal assets and health checks before DB is available', async () => {
  const server = http.createServer(require('../api/index'));
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const [route,type] of [['/','text/html'],['/employee-login','text/html'],['/favicon.png','image/png'],['/api/health','application/json'],['/api/notifications/status','application/json']]) {
      const r = await fetch(base+route);
      assert.equal(r.status,200,route); assert.ok(r.headers.get('content-type').includes(type),route);
      await r.arrayBuffer();
    }
    const r = await fetch(base+'/api/users/me');
    assert.equal(r.status,503);
    assert.equal((await r.json()).success,false);
  } finally { await new Promise(resolve => server.close(resolve)); }
});

const {createMultipartParser} = require('../src/utils/multipart');
function parse(extension, data) {
  const boundary = 'ACBOUNDARY123';
  const raw = Buffer.concat([Buffer.from('--'+boundary+'\r\nContent-Disposition: form-data; name="reason"\r\n\r\nExample\r\n--'+boundary+'\r\nContent-Disposition: form-data; name="proof"; filename="test'+extension+'"\r\n\r\n'),data,Buffer.from('\r\n--'+boundary+'--\r\n')]);
  const req = {headers:{'content-type':'multipart/form-data; boundary='+boundary},body:raw};
  const res = {status(n){this.code=n;return this},json(body){this.body=body;return this}};
  let called=false;
  createMultipartParser({uploadDir:'/read-only/nonexistent',maxFileSize:8*1024*1024,allowedExtensions:['.pdf']})(req,res,e=>{if(e)throw e;called=true});
  return {req,res,called};
}
test('multipart works in memory and preserves fields and bytes', () => {
  const binary=Buffer.from([0,1,2,255]);
  const {req,called}=parse('.pdf',binary);
  assert.equal(called,true); assert.equal(req.body.reason,'Example');
  assert.deepEqual(req.files.proof.buffer,binary); assert.equal(req.files.proof.path,undefined);
});
test('multipart rejects disallowed types and files exceeding the Vercel-safe limit', () => {
  assert.equal(parse('.exe',Buffer.from('x')).res.code,400);
  assert.equal(parse('.pdf',Buffer.alloc(4*1024*1024+1)).res.code,400);
});
test('XLSX reader works directly with a buffer', () => {
  const {parseXlsxWithImages} = require('../src/utils/xlsxLite');
  const b = fs.readFileSync(require('node:path').join(__dirname,'../public/employee-bulk-import-template.xlsx'));
  assert.ok(parseXlsxWithImages(b).rows.length > 0);
});
test('private attachments store bytes and are removed using a Mongo reference', async () => {
  const store = require('../src/utils/privateFiles');
  const model = require('mongoose').models.PrivateFile;
  const originals = [model.create,model.findById,model.deleteOne];
  let doc,deleted;
  try {
    model.create = async d => {doc=d;return d;};
    model.findById = id => ({select:async()=> id===doc._id?doc:null});
    model.deleteOne=async q=>{deleted=q._id;};
    const ref=await store.save({buffer:Buffer.from('private bytes'),originalname:'proof.pdf'});
    assert.match(ref,/^mongo-file:[a-f0-9]{32}$/);
    const res={set(){return this},attachment(){return this},type(){return this},send(bytes){return bytes}};
    assert.equal(String(await store.send(res,ref,'proof.pdf')),'private bytes');
    await store.remove(ref);assert.equal(deleted,doc._id);
  } finally {[model.create,model.findById,model.deleteOne]=originals;}
});
