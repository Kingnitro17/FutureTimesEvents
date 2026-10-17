import test from 'node:test';
import assert from 'node:assert/strict';
import { parseRecoveryLink, verifyRecoveryLink, readRecoveryMarker, recoveryRedirect, cooldownSeconds, recoveryErrorMessage, RECOVERY_SESSION_MS, RECOVERY_URL } from '../lib/password-recovery.ts';
const receiver='https://www.futuretimesevents.com/reset-password';
function fakeAuth(failure=null){
 const calls=[];
 return {calls,
  async verifyOtp(input){calls.push(['otp',input]);return {error:failure};},
  async exchangeCodeForSession(code){calls.push(['code',code]);return {error:failure};},
  async setSession(input){calls.push(['legacy',input]);return {error:failure};},
  async getUser(){calls.push(['user']);return {data:{user:{id:'user-test',email:'guest@example.test'}},error:null};}
 };
}
test('recovery parser accepts a recovery TokenHash and standard PKCE code',()=>{
 assert.deepEqual(parseRecoveryLink(receiver+'?token_hash=test-only-hash&type=recovery'),{kind:'token',tokenHash:'test-only-hash'});
 assert.deepEqual(parseRecoveryLink(receiver+'?code=test-only-code'),{kind:'code',code:'test-only-code'});
 assert.deepEqual(parseRecoveryLink(receiver),{kind:'missing'});
});
test('recovery parser rejects wrong types, missing credentials, error links and ambiguous inputs',()=>{
 for(const suffix of ['?token_hash=test&type=signup','?token_hash=&type=recovery','?type=recovery','?error_code=otp_expired','?token_hash=test&type=recovery&code=other','?token_hash=test&token_hash=other&type=recovery','?code=test&type=signup','#error=access_denied','#access_token=partial&type=recovery'])assert.equal(parseRecoveryLink(receiver+suffix).kind,'invalid',suffix);
});
test('legacy fragments only accept complete recovery sessions',()=>{
 assert.deepEqual(parseRecoveryLink(receiver+'#access_token=test-access&refresh_token=test-refresh&type=recovery'),{kind:'legacy',accessToken:'test-access',refreshToken:'test-refresh'});
 assert.equal(parseRecoveryLink(receiver+'#access_token=test&refresh_token=test&type=signup').kind,'invalid');
});
test('missing or invalid links cannot use an existing signed-in session',async()=>{
 const auth=fakeAuth();
 await assert.rejects(()=>verifyRecoveryLink(auth,{kind:'missing'}));
 await assert.rejects(()=>verifyRecoveryLink(auth,{kind:'invalid'}));
 assert.equal(auth.calls.length,0);
});
test('a valid TokenHash must exchange with recovery type and then validate the user',async()=>{
 const auth=fakeAuth();const user=await verifyRecoveryLink(auth,{kind:'token',tokenHash:'test-only-hash'});
 assert.equal(user.id,'user-test');assert.deepEqual(auth.calls,[['otp',{token_hash:'test-only-hash',type:'recovery'}],['user']]);
});
test('expired exchanges cannot fall back to another signed-in user',async()=>{
 const auth=fakeAuth({code:'otp_expired'});
 await assert.rejects(()=>verifyRecoveryLink(auth,{kind:'token',tokenHash:'expired-test-hash'}));
 assert.equal(auth.calls.length,1);
});
test('PKCE and legacy recovery still require successful server user validation',async()=>{
 const auth=fakeAuth();await verifyRecoveryLink(auth,{kind:'code',code:'test-code'});assert.deepEqual(auth.calls[0],['code','test-code']);
 const legacy=fakeAuth();await verifyRecoveryLink(legacy,{kind:'legacy',accessToken:'test-access',refreshToken:'test-refresh'});assert.equal(legacy.calls[0][0],'legacy');
 const invalid=fakeAuth();invalid.getUser=async()=>({data:{user:null},error:null});await assert.rejects(()=>verifyRecoveryLink(invalid,{kind:'code',code:'test-code'}));
});
test('recovery markers are bounded, account-specific and contain no credentials',()=>{
 const now=1_000_000;
 assert.deepEqual(readRecoveryMarker(JSON.stringify({userId:'user-test',verifiedAt:now-1}),now),{userId:'user-test',verifiedAt:now-1});
 for(const marker of [null,'{invalid}',JSON.stringify({userId:'user-test',verifiedAt:now+1}),JSON.stringify({userId:'user-test',verifiedAt:now-RECOVERY_SESSION_MS}),JSON.stringify({userId:'',verifiedAt:now})])assert.equal(readRecoveryMarker(marker,now),null);
});
test('redirects only use canonical production URL or local development origins',()=>{
 assert.equal(recoveryRedirect('http://localhost:3000'),'http://localhost:3000/reset-password');
 assert.equal(recoveryRedirect('http://127.0.0.1:3000'),'http://127.0.0.1:3000/reset-password');
 for(const origin of ['https://preview.example.test','https://localhost.evil.test','javascript:evil','invalid'])assert.equal(recoveryRedirect(origin),RECOVERY_URL);
});
test('resend cooldown rounds up, expires and ignores invalid deadlines',()=>{
 assert.equal(cooldownSeconds(2001,1001),1);assert.equal(cooldownSeconds(2001,2002),0);assert.equal(cooldownSeconds(Infinity),0);assert.equal(cooldownSeconds(1_000_000,0),60);
});
test('auth errors expose safe actionable copy rather than raw messages',()=>{
 assert.match(recoveryErrorMessage({code:'over_email_send_rate_limit',message:'private detail'}),/wait a minute/);
 assert.match(recoveryErrorMessage({code:'same_password'},true),/different/);
 assert.match(recoveryErrorMessage({code:'weak_password'},true),/stronger/);
 assert.doesNotMatch(recoveryErrorMessage({message:'private detail'}),/private detail/);
});
