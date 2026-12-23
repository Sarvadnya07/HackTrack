import assert from "node:assert/strict";
import { describe, it } from "node:test";
import configCore from "../src/lib/auth/workos-config-core.js";

const { STAGING_CALLBACK_URI, evaluateWorkosConfiguration, sanitizeReturnTo } = configCore;

const validEnvironment = {
  WORKOS_AUTH_ENABLED: "true",
  WORKOS_CLIENT_ID: "client_stagingexample123",
  WORKOS_COOKIE_PASSWORD: "a-test-only-password-longer-than-32-characters",
  NEXT_PUBLIC_WORKOS_REDIRECT_URI: STAGING_CALLBACK_URI,
};

describe("WorkOS AuthKit configuration", () => {
  it("is disabled by default", () => {
    assert.deepEqual(evaluateWorkosConfiguration({}), {
      enabled: false,
      ready: false,
      error: null,
    });
  });

  it("accepts a complete keyless Staging configuration", () => {
    const result = evaluateWorkosConfiguration(validEnvironment);
    assert.equal(result.enabled, true);
    assert.equal(result.ready, true);
    assert.equal(result.redirectUri, STAGING_CALLBACK_URI);
  });

  it("reports a missing Client ID without exposing environment values", () => {
    const result = evaluateWorkosConfiguration({
      ...validEnvironment,
      WORKOS_CLIENT_ID: "",
    });
    assert.equal(result.ready, false);
    assert.match(result.error, /WORKOS_CLIENT_ID/);
    assert.equal(JSON.stringify(result).includes("test-only"), false);
  });

  it("rejects a missing or short cookie password", () => {
    for (const password of [undefined, "too-short"]) {
      const result = evaluateWorkosConfiguration({
        ...validEnvironment,
        WORKOS_COOKIE_PASSWORD: password,
      });
      assert.equal(result.ready, false);
      assert.match(result.error, /at least 32 characters/);
    }
  });

  it("requires the exact registered callback URI", () => {
    const result = evaluateWorkosConfiguration({
      ...validEnvironment,
      NEXT_PUBLIC_WORKOS_REDIRECT_URI: "http://127.0.0.1:3000/callback",
    });
    assert.equal(result.ready, false);
    assert.match(result.error, /NEXT_PUBLIC_WORKOS_REDIRECT_URI/);
  });

  it("blocks keyless AuthKit if a non-empty API key is present", () => {
    const result = evaluateWorkosConfiguration({
      ...validEnvironment,
      WORKOS_API_KEY: "must-not-appear-in-result",
    });
    assert.equal(result.ready, false);
    assert.match(result.error, /WORKOS_API_KEY/);
    assert.equal(JSON.stringify(result).includes("must-not-appear"), false);
  });

  it("keeps the feature disabled unless explicitly enabled", () => {
    const result = evaluateWorkosConfiguration({
      ...validEnvironment,
      WORKOS_AUTH_ENABLED: "yes",
    });
    assert.equal(result.enabled, false);
    assert.equal(result.ready, false);
  });
});

describe("WorkOS returnTo validation", () => {
  it("accepts safe relative paths with query strings", () => {
    assert.equal(sanitizeReturnTo("/profile"), "/profile");
    assert.equal(sanitizeReturnTo("/map?city=Pune#results"), "/map?city=Pune#results");
  });

  it("rejects absolute, protocol-relative and backslash paths", () => {
    for (const value of [
      "https://attacker.invalid",
      "//attacker.invalid/path",
      "/\\attacker.invalid",
      "javascript:alert(1)",
      "profile",
      "",
      null,
      "/ok\r\nSet-Cookie: x=1",
    ]) {
      assert.equal(sanitizeReturnTo(value), null);
    }
  });
});
