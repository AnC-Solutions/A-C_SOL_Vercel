'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const http=require('node:http');
const jwt=require('jsonwebtoken');
process.env.NODE_ENV='production';
process.env.JWT_SECRET='test-only-not-a-real-secret-123456789';
delete process.env.MONGODB_URI;
const handler=require('../api/index');
const User=require('../src/models/User');
const {requireAuth,optionalAuth}=require('../src/middleware/authMiddleware');
const {login}=require('../src/controllers/authController');
const LoginLog=require('../src/models/LoginLog');

test('retired client pages and API routes return safe 404 without connecting to MongoDB',async()=>{
 const server=http.createServer(handler);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try {
  const base='http://127.0.0.1:'+server.address().port;
  for(const path of ['/client','/client-login','/api/workspace/client/dashboard','/api/workspace-admin/clients','/api/workspace-admin/clients/000000000000000000000001']){
   const r=await fetch(base+path);
   assert.equal(r.status,404,path);
   assert.deepEqual(await r.json(),{success:false,message:'Resource not found.'});
  }
  for(const path of ['/','/login','/employee-login','/intern-login','/admin-login','/api/health']){
   const r=await fetch(base+path);
   assert.equal(r.status,200,path);await r.arrayBuffer();
  }
 } finally {await new Promise(resolve=>server.close(resolve));}
});

test('legacy account is denied login and old signed sessions, without deleting the account',async()=>{
 const id='000000000000000000000001';
 const oldUser={_id:id,username:'retired-account',email:'retired@example.test',role:'client',isActive:true,passwordHash:await User.hashPassword('test-password')};
 const original=[User.findById,User.findOne,LoginLog.create];
 User.findById=async()=>oldUser;
 User.findOne=async()=>oldUser;
 LoginLog.create=async()=>({});
 try {
  const res=()=>({status(n){this.code=n;return this},json(b){this.body=b;return this},clearCookie(){}});
  const token=jwt.sign({sub:id},process.env.JWT_SECRET);
  const req={cookies:{ac_session:token},headers:{}};
  const denied=res();await requireAuth(req,denied,()=>assert.fail('Retired session accepted'));
  assert.equal(denied.code,403);
  const optional={cookies:{ac_session:token},headers:{}};await optionalAuth(optional,res(),()=>{});
  assert.equal(optional.user,undefined);
  const credentials={body:{username:'retired-account',password:'test-password'},headers:{},get:()=>'',ip:'127.0.0.1'};
  const rejected=res();await login(credentials,rejected,e=>{throw e});
  assert.equal(rejected.code,401);
  const explicit=res();await login({...credentials,body:{...credentials.body,role:'client'}},explicit,e=>{throw e});
  assert.equal(explicit.code,401);
 }finally{[User.findById,User.findOne,LoginLog.create]=original;}
});
