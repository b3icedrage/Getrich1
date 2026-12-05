import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (name: string) => fs.readFileSync(new URL(name, import.meta.url), 'utf8');
const rulesText = read('./firestore.rules');
const defaultRulesText = read('./firestore-default.rules');
const storageRulesText = read('./storage.rules');
const firebaseConfig = JSON.parse(read('./firebase.json')) as {
  firestore: Array<{ database: string; rules: string }>;
  storage: { rules: string };
};

test('active marketplace Firestore rules use version 2 and default deny', () => {
  assert.match(rulesText, /rules_version = '2';/);
  assert.match(rulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
});

test('active rules isolate user documents and restrict role changes', () => {
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  assert.match(rulesText, /incoming\(\)\.role == existing\(\)\.role/);
  assert.match(rulesText, /existing\(\)\.role in \['member', 'buyer'\] && incoming\(\)\.role == 'seller'/);
});

test('booking writes are scoped to the buyer, assigned seller, or admin', () => {
  assert.match(rulesText, /incoming\(\)\.clientId == request\.auth\.uid/);
  assert.match(rulesText, /existing\(\)\.providerOwnerId == request\.auth\.uid/);
  assert.match(rulesText, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['status', 'updatedAt'\]\)/);
  assert.match(rulesText, /exists\(\/databases\/\$\(database\)\/documents\/providers\/\$\(incoming\(\)\.providerId\)\)/);
});

test('default Firestore database is private for Storage authorization mirrors', () => {
  assert.match(defaultRulesText, /match \/\{document=\*\*\} \{\s*allow read, write: if false;/);
  assert.match(storageRulesText, /storageBookings/);
  assert.match(storageRulesText, /booking\(bookingId\)\.paymentStatus == 'paid'/);
  assert.match(storageRulesText, /deliverable\(bookingId, fileId\)/);
});

test('Firebase deploy config maps both databases and Storage to their intended rules', () => {
  assert.deepEqual(
    firebaseConfig.firestore.map((entry) => [entry.database, entry.rules]).sort(),
    [
      ['(default)', 'firestore-default.rules'],
      ['ai-studio-f2f56a67-4751-4b1b-b39b-1fcedb8d3f72', 'firestore.rules'],
    ].sort()
  );
  assert.equal(firebaseConfig.storage.rules, 'storage.rules');
});
