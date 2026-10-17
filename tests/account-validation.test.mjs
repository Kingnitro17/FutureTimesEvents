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
 assert.equal(newPasswordSchema.safeParse({password:'Long-enough-password2',confirm:'different'}).success,false);
 assert.equal(newPasswordSchema.safeParse({password:'Long-enough-password2',confirm:'Long-enough-password2'}).success,true);
});

test('recovery passwords match the app minimum and character rules',()=>{
 for(const password of ['Abcdefghi1','alllowercase12345','ALLUPPERCASE12345','NoNumbersAtAllHere','A'.repeat(129)+'a1'])assert.equal(newPasswordSchema.safeParse({password,confirm:password}).success,false);
 const password='UniquePassphrase42';assert.equal(newPasswordSchema.safeParse({password,confirm:password}).success,true);
});
