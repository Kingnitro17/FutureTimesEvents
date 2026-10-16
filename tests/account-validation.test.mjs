import test from 'node:test';
import assert from 'node:assert/strict';
import { safeAccountPath, recoveryEmailSchema, newPasswordSchema } from '../lib/account-validation.ts';
test('account redirects reject external URLs and backslash origin tricks',()=>{
 for(const input of ['https://evil.test','//evil.test','/\\evil.test','/profile\r\nLocation:evil',null]) assert.equal(safeAccountPath(input),'/profile');
 assert.equal(safeAccountPath('/tickets?event=123'),'/tickets?event=123');
});
test('recovery validates email and matching minimum-length passwords',()=>{
 assert.equal(recoveryEmailSchema.parse(' guest@example.com '),'guest@example.com');
 assert.equal(recoveryEmailSchema.safeParse('not-email').success,false);
 assert.equal(newPasswordSchema.safeParse({password:'short',confirm:'short'}).success,false);
 assert.equal(newPasswordSchema.safeParse({password:'long-enough-password',confirm:'different'}).success,false);
 assert.equal(newPasswordSchema.safeParse({password:'long-enough-password',confirm:'long-enough-password'}).success,true);
});
