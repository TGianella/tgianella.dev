import { describe, it, mock, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import {
  isUpcoming,
  getLocalizedPath,
  getAlternateLocale,
  slugOf,
  getDateFormatter,
} from "./utils.ts";

// ── isUpcoming ──────────────────────────────────────

describe("isUpcoming", () => {
  const NOW = new Date("2025-06-01T00:00:00Z");

  beforeEach(() => {
    mock.timers.enable({ apis: ["Date"] });
    mock.timers.setTime(NOW.getTime());
  });

  afterEach(() => {
    mock.timers.reset();
  });

  it("returns true when all events are in the future", () => {
    const events = [
      { date: new Date("2025-12-01") },
      { date: new Date("2026-01-01") },
    ];
    assert.equal(isUpcoming(events), true);
  });

  it("returns false when any event is in the past", () => {
    const events = [
      { date: new Date("2025-01-01") }, // past
      { date: new Date("2025-12-01") }, // future
    ];
    assert.equal(isUpcoming(events), false);
  });

  it("returns true for empty events array", () => {
    // Design choice: a talk with no events is considered "upcoming"
    assert.equal(isUpcoming([]), true);
  });

  it("returns false when event date equals now (uses strict >)", () => {
    const events = [{ date: new Date(NOW.getTime()) }];
    assert.equal(isUpcoming(events), false);
  });
});

// ── getLocalizedPath ────────────────────────────────

describe("getLocalizedPath", () => {
  it("prefixes bare path for fr", () => {
    assert.equal(getLocalizedPath("/blog", "fr"), "/fr/blog/");
  });

  it("returns bare path unchanged for en (no prefix)", () => {
    assert.equal(getLocalizedPath("/blog", "en"), "/blog/");
  });

  it("strips /en and applies fr prefix", () => {
    assert.equal(getLocalizedPath("/en/blog", "fr"), "/fr/blog/");
  });

  it("strips /fr and returns bare path for en", () => {
    assert.equal(getLocalizedPath("/fr/blog", "en"), "/blog/");
  });

  it("handles root path for en (returns '/')", () => {
    assert.equal(getLocalizedPath("/", "en"), "/");
  });

  it("handles root path for fr (returns '/fr/')", () => {
    assert.equal(getLocalizedPath("/", "fr"), "/fr/");
  });

  it("handles deeply nested path", () => {
    assert.equal(
      getLocalizedPath("/en/blog/my-post", "fr"),
      "/fr/blog/my-post/",
    );
  });

  it("is idempotent when already matching target locale", () => {
    assert.equal(getLocalizedPath("/fr/blog", "fr"), "/fr/blog/");
    assert.equal(getLocalizedPath("/blog", "en"), "/blog/");
  });
});

// ── getAlternateLocale ──────────────────────────────

describe("getAlternateLocale", () => {
  it("returns fr for en", () => {
    assert.equal(getAlternateLocale("en"), "fr");
  });

  it("returns en for fr", () => {
    assert.equal(getAlternateLocale("fr"), "en");
  });
});

// ── slugOf ──────────────────────────────────────────

describe("slugOf", () => {
  it("strips the lang prefix from a content ID", () => {
    assert.equal(slugOf("en/my-post", "en"), "my-post");
  });

  it("strips fr prefix", () => {
    assert.equal(slugOf("fr/my-post", "fr"), "my-post");
  });

  it("handles nested paths", () => {
    assert.equal(slugOf("en/2024/my-post", "en"), "2024/my-post");
  });

  it("is a no-op when prefix does not match", () => {
    assert.equal(slugOf("en/my-post", "fr"), "en/my-post");
  });
});

// ── getDateFormatter ────────────────────────────────

describe("getDateFormatter", () => {
  it("respects locale", () => {
    const en = getDateFormatter("en").format(new Date("2025-03-15T12:00"));
    const fr = getDateFormatter("fr").format(new Date("2025-03-15T12:00"));
    assert.equal(en, "March 15, 2025");
    assert.equal(fr, "15 mars 2025");
  });

  it("uses the ordinal 1er for the first day of the month in French", () => {
    const date = new Date("2025-03-01T12:00");
    assert.equal(getDateFormatter("fr").format(date), "1er mars 2025");
    assert.equal(
      getDateFormatter("fr", "medium").format(date),
      "1er mars 2025",
    );
    assert.equal(getDateFormatter("en").format(date), "March 1, 2025");
  });

  it("leaves other French days untouched", () => {
    const date = new Date("2025-03-11T12:00");
    assert.equal(getDateFormatter("fr").format(date), "11 mars 2025");
  });
});
