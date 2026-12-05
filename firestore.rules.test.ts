import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Assert against the rules file that is actually deployed (see firebase.json),
// not the stale DRAFT_firestore.rules copy.
const rulesText = fs.readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8');
const defaultRulesText = fs.readFileSync(new URL('./firestore-default.rules', import.meta.url), 'utf8');

test('rules enforce global safety net and rules_version 2', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
});

test('default database denies all client access (server-only storage mirror)', () => {
  assert.match(defaultRulesText, /rules_version = '2';/);
  assert.match(defaultRulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
});

test('rules isolate user PII and forbid blanket user list queries', () => {
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  assert.match(rulesText, /incoming\(\)\.role == existing\(\)\.role/);
  assert.match(rulesText, /data\.role is string && data\.role in \['member', 'buyer', 'seller'\]/);
});

test('rules enforce validation helpers and path ID hardening', () => {
  assert.match(rulesText, /function isValidId\(id\)/);
  assert.match(rulesText, /function isValidProvider\(data\)/);
  assert.match(rulesText, /function isValidBooking\(data\)/);
  assert.match(rulesText, /function isValidSubscription\(data\)/);
  assert.match(rulesText, /allow update: if isValidId\(providerId\)\s*&& isVerifiedUser\(\)\s*&& isValidProvider\(incoming\(\)\)/);
  assert.match(rulesText, /allow update: if isValidId\(bookingId\)\s*&& isVerifiedUser\(\)\s*&& isValidBooking\(incoming\(\)\)/);
});

test('rules enforce terminal state locking and parent provider existence on bookings', () => {
  // The active rules gate each transition on the current status explicitly.
  assert.match(rulesText, /existing\(\)\.status == 'pending'/);
  assert.match(rulesText, /existing\(\)\.status == 'confirmed'/);
  assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/providers\/\$\(incoming\(\)\.providerId\)\)/);
});

test('provider updates allow geolocation fields but not trust or payout fields', () => {
  assert.match(rulesText, /'location', 'locationLat', 'locationLng', 'hourlyRate'/);
  // Trust/payout fields must never be client-writable.
  const providerUpdateBlock = rulesText.slice(
    rulesText.indexOf('match /providers/{providerId}'),
    rulesText.indexOf('match /bookings/{bookingId}')
  );
  const allowedKeys = providerUpdateBlock.slice(providerUpdateBlock.indexOf('affectedKeys().hasOnly(['));
  assert.doesNotMatch(allowedKeys, /'whopConnectedAccountId'/);
  assert.doesNotMatch(allowedKeys, /'whopPayoutReady'/);
  assert.doesNotMatch(allowedKeys, /'isVerified'/);
});
