'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawnSync } = require('node:child_process');
process.env.NODE_ENV = 'development'; // Deliberately misconfigured deployment.
process.env.JWT_SECRET = 'test-only-not-a-real-secret-123456789';
process.env.EMAIL_FROM = 'sender@example.test';
delete process.env.MONGODB_URI;
const handler = require('../api/index');
const environment = require('../src/config/environment');

test('Vercel enforces production before loading the application', () => {
  assert.equal(process.env.NODE_ENV, 'production');
  assert.equal(environment.isProduction, true);
});

test('missing files and database failures return safe non-cacheable responses', async () => {
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    const base = 'http://127.0.0.1:' + server.address().port;
    for (const [route, status, message] of [
      ['/client-login', 404, 'Resource not found.'],
      ['/api/users/me', 503, 'Service temporarily unavailable. Please try again later.']
    ]) {
      const r = await fetch(base + route);
      assert.equal(r.status, status);
      assert.equal(r.headers.get('cache-control'), 'no-store');
      assert.deepEqual(await r.json(), {success:false,message});
    }
    const bad = await fetch(base + '/client-login', {
      method:'POST',headers:{'Content-Type':'application/json'},body:'{"secret":'
    });
    assert.equal(bad.status,400);
    assert.deepEqual(await bad.json(),{success:false,message:'Invalid request. Please check your input.'});
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test('error responses never include internal details even outside production', () => {
  const {errorHandler} = require('../src/middleware/errorMiddleware');
  const original = environment.isProduction;
  environment.isProduction = false;
  try {
    for (const [props, code] of [
      [{},500],
      [{name:'ValidationError',errors:{password:{message:'PRIVATE'}}},400],
      [{code:11000,keyValue:{password:'PRIVATE'}},409],
      [{type:'entity.too.large'},413],
      [{status:503},503]
    ]) {
      const err = Object.assign(new Error('PRIVATE /var/task/internal'), props);
      const res = {statusCode:200,setHeader(){},status(n){this.statusCode=n;return this},json(value){this.body=value;return this}};
      errorHandler(err,{method:'GET'},res,()=>assert.fail('Unexpected next'));
      assert.equal(res.statusCode,code);
      assert.equal(res.body.success,false);
      assert.equal(Object.hasOwn(res.body,'stack'),false);
      assert.doesNotMatch(JSON.stringify(res.body),/PRIVATE|\/var\/task/);
    }
  } finally { environment.isProduction=original; }
});

test('invalid production JWT configuration fails closed', () => {
  const script = `
    process.env.JWT_SECRET='short';
    process.env.NODE_ENV='development';
    const handler=require('./api/index');
    const response={setHeader(){},end(body){
      require('node:assert/strict').equal(this.statusCode,503);
      require('node:assert/strict').deepEqual(JSON.parse(body),{
        success:false,message:'Service temporarily unavailable. Please try again later.'
      });
    }};
    handler({url:'/',method:'GET'},response);
  `;
  const child = spawnSync(process.execPath,['-e',script],{cwd:require('node:path').join(__dirname,'..'),encoding:'utf8'});
  assert.equal(child.status,0,child.stderr);
});

test('Nodemailer generates the existing attendance email without sending it', async () => {
  const nodemailer = require('nodemailer');
  const email = require('../src/utils/emailService');
  const transport = nodemailer.createTransport({streamTransport:true,buffer:true});
  let rendered;
  email.setTransporter({async sendMail(options) {
    rendered = await transport.sendMail(options);
    return rendered;
  }});
  try {
    const result = await email.sendAttendanceEmail({
      employeeEmail:'test@example.test',employeeName:'Test Employee',
      type:'check-in',date:new Date('2026-01-01T09:00:00Z'),
      checkInTime:new Date('2026-01-01T09:00:00Z')
    });
    assert.equal(result.success,true);
    assert.deepEqual(rendered.envelope.to,['test@example.test']);
    assert.equal(rendered.envelope.from,'sender@example.test');
    assert.match(rendered.message.toString(),/Check-In Confirmation/);
    assert.match(rendered.message.toString(),/multipart\/alternative/);
  } finally { email.setTransporter(null); transport.close(); }
});
