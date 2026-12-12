import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOWED_EMAILS,
  isWhitelistedEmail,
  normalizeEmail,
} from "../src/lib/whitelist.ts";

test("whitelist strictly permits only the two authorized Gmail accounts", () => {
  assert.deepEqual(ALLOWED_EMAILS, [
    "talupulayaswanth13@gmail.com",
    "talupulayaswanth17@gmail.com",
  ]);

  assert.equal(isWhitelistedEmail("talupulayaswanth13@gmail.com"), true);
  assert.equal(isWhitelistedEmail("talupulayaswanth17@gmail.com"), true);
  assert.equal(isWhitelistedEmail("  TALUPULAYASWANTH13@GMAIL.COM "), true);
});

test("whitelist rejects all other emails and malformed inputs", () => {
  assert.equal(isWhitelistedEmail("talupulayaswanth14@gmail.com"), false);
  assert.equal(isWhitelistedEmail("someone@gmail.com"), false);
  assert.equal(isWhitelistedEmail("talupulayaswanth13@googlemail.com"), false);
  assert.equal(isWhitelistedEmail(""), false);
  assert.equal(isWhitelistedEmail(null), false);
  assert.equal(isWhitelistedEmail(undefined), false);
});

test("normalizeEmail trims and lowercases safely", () => {
  assert.equal(
    normalizeEmail("  TalupulaYaswanth17@Gmail.Com  "),
    "talupulayaswanth17@gmail.com"
  );
  assert.equal(normalizeEmail(null), "");
});
