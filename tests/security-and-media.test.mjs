import test from "node:test";
import assert from "node:assert/strict";
import {
  ALLOWED_EMAILS,
  isWhitelistedEmail,
  normalizeEmail,
} from "../src/lib/whitelist.ts";
import {
  decodeSafePathSegments,
  formatRepoFolder,
  normalizeGitHubToken,
  parseByteRange,
  parseGitHubMediaSegments,
  parseMediaReposConfig,
  parseSingleGitHubRepo,
  sliceWebStream,
} from "../src/lib/media-utils.ts";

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

test("parseMediaReposConfig parses slugs, branches, URLs, quotes, and deduplicates", () => {
  const parsed = parseMediaReposConfig(
    '"TalupulaYaswanth/songs-1, \'TalupulaYaswanth/songs-2@main\', https://github.com/TalupulaYaswanth/songs-3.git, TalupulaYaswanth/songs-1, ../bad/repo"'
  );

  assert.deepEqual(parsed, [
    {
      owner: "TalupulaYaswanth",
      repo: "songs-1",
      branch: undefined,
      slug: "TalupulaYaswanth/songs-1",
    },
    {
      owner: "TalupulaYaswanth",
      repo: "songs-2",
      branch: "main",
      slug: "TalupulaYaswanth/songs-2",
    },
    {
      owner: "TalupulaYaswanth",
      repo: "songs-3",
      branch: undefined,
      slug: "TalupulaYaswanth/songs-3",
    },
  ]);
});

test("parseGitHubMediaSegments allows only configured repos and valid media files", () => {
  const allowed = parseMediaReposConfig(
    "TalupulaYaswanth/songs-1,TalupulaYaswanth/songs-2"
  );

  const validTree = parseGitHubMediaSegments(
    ["gh", "TalupulaYaswanth", "songs-1", "tree", "main", "Albums", "track.mp3"],
    allowed
  );
  assert.deepEqual(validTree, {
    type: "tree",
    owner: "TalupulaYaswanth",
    repo: "songs-1",
    branch: "main",
    relativePath: "Albums/track.mp3",
    filename: "track.mp3",
    kind: "audio",
    mimeType: "audio/mpeg",
  });

  const validRelease = parseGitHubMediaSegments(
    ["gh", "TalupulaYaswanth", "songs-2", "release", "123456", "Record.mp4"],
    allowed
  );
  assert.deepEqual(validRelease, {
    type: "release",
    owner: "TalupulaYaswanth",
    repo: "songs-2",
    assetId: "123456",
    filename: "Record.mp4",
    kind: "audio",
    mimeType: "video/mp4",
  });

  // Unconfigured repo must be rejected
  assert.equal(
    parseGitHubMediaSegments(
      ["gh", "TalupulaYaswanth", "other-private-repo", "tree", "main", "song.mp3"],
      allowed
    ),
    null
  );

  // Hidden files and disallowed extensions must be rejected
  assert.equal(
    parseGitHubMediaSegments(
      ["gh", "TalupulaYaswanth", "songs-1", "tree", "main", ".trashed.mp3"],
      allowed
    ),
    null
  );
  assert.equal(
    parseGitHubMediaSegments(
      ["gh", "TalupulaYaswanth", "songs-1", "tree", "main", ".env"],
      allowed
    ),
    null
  );
  assert.equal(
    decodeSafePathSegments(["gh", "TalupulaYaswanth", "..", "secret"]),
    null
  );
});

test("parseByteRange and sliceWebStream produce exact byte slices", async () => {
  assert.deepEqual(parseByteRange("bytes=2-5", 10), { start: 2, end: 5 });
  assert.deepEqual(parseByteRange("bytes=6-", 10), { start: 6, end: 9 });
  assert.deepEqual(parseByteRange("bytes=-3", 10), { start: 7, end: 9 });
  assert.equal(parseByteRange("bytes=20-25", 10), "invalid");

  const encoder = new TextEncoder();
  const source = new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode("0123"));
      controller.enqueue(encoder.encode("456789"));
      controller.close();
    },
  });

  const sliced = sliceWebStream(source, 2, 6);
  const text = await new Response(sliced).text();
  assert.equal(text, "23456");
});

test("parseSingleGitHubRepo, formatRepoFolder, and normalizeGitHubToken work cleanly", () => {
  assert.deepEqual(
    parseSingleGitHubRepo("https://github.com/TalupulaYaswanth/songs-part1.git"),
    {
      owner: "TalupulaYaswanth",
      repo: "songs-part1",
      branch: undefined,
      slug: "TalupulaYaswanth/songs-part1",
    }
  );
  assert.deepEqual(
    parseSingleGitHubRepo("TalupulaYaswanth/songs-part2", "main"),
    {
      owner: "TalupulaYaswanth",
      repo: "songs-part2",
      branch: "main",
      slug: "TalupulaYaswanth/songs-part2",
    }
  );
  assert.equal(parseSingleGitHubRepo("../evil/repo"), null);

  assert.equal(formatRepoFolder("Telugu Hits", "."), "Telugu Hits");
  assert.equal(
    formatRepoFolder("Telugu Hits", "New folder (1.2)/images"),
    "Telugu Hits/New folder (1.2)/images"
  );
  assert.equal(formatRepoFolder(undefined, "."), "Root");

  assert.equal(
    normalizeGitHubToken(' "Bearer github_pat_abc123" '),
    "github_pat_abc123"
  );
  assert.equal(normalizeGitHubToken("   "), undefined);
});
