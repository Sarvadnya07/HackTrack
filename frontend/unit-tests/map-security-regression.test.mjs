import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const frontendRoot = path.resolve(import.meta.dirname, "..");

function readRel(relPath) {
  return fs.readFileSync(path.join(frontendRoot, relPath), "utf8");
}

test("map packages are exact-pinned to patched compatible versions", () => {
  const pkg = JSON.parse(readRel("package.json"));
  const lock = JSON.parse(readRel("package-lock.json"));

  assert.equal(pkg.dependencies["maplibre-gl"], "5.24.2");
  assert.equal(pkg.dependencies["react-map-gl"], "8.1.3");
  assert.equal(lock.packages["node_modules/maplibre-gl"]?.version, "5.24.2");
  assert.equal(lock.packages["node_modules/react-map-gl"]?.version, "8.1.3");
});

test("EventMap uses react-map-gl/maplibre v8 API and patched maplibre CSS", () => {
  const src = readRel("src/components/map/EventMap.tsx");

  assert.match(src, /from "react-map-gl\/maplibre"/);
  assert.match(src, /import "maplibre-gl\/dist\/maplibre-gl\.css"/);
  assert.doesNotMatch(src, /maplibre\.css/);
  assert.doesNotMatch(src, /<source\b/);
  assert.doesNotMatch(src, /<layer\b/);
  assert.match(src, /<Source\b/);
  assert.match(src, /<Layer\b/);
  assert.match(src, /cluster=\{true\}/);
  assert.match(src, /attributionControl=\{\{ compact: true \}\}/);
  assert.match(src, /onMoveEnd=/);
  assert.doesNotMatch(src, /onViewStateChange=/);
});

test("MapPage avoids raw HTML injection and legacy mock heatmap artifacts", () => {
  const src = readRel("src/app/(app)/map/page.tsx");

  assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
  assert.doesNotMatch(src, /devNodes|Density Heatmap|Pune Network|zoomLevel/);
  assert.match(src, /OpenFreeMap/);
  assert.match(src, /OpenStreetMap/);
  assert.match(src, /rel="noreferrer"/);
  assert.match(src, /unmappedCount/);
  assert.match(src, /Switch to List view/);
});

test("BFF route enforces strict canonical Origin and safe legacy CSRF", () => {
  const src = readRel("src/app/api/backend/[...path]/route.ts");

  assert.doesNotMatch(src, /^"use server";/m);
  assert.doesNotMatch(src, /getTrustedOrigins\(origin\)/);
  assert.match(src, /function getTrustedOrigins\(\)/);
  assert.match(src, /extractCookieValue\(request\.headers\.get\("cookie"\), "hacktrack_csrf"\)/);
  assert.match(src, /const \{ path \} = await params;/);
  assert.match(src, /backendUrl = buildBackendUrl\(path, searchParams\);/);
  assert.match(src, /if \(!workosConfig\.enabled \|\| !workosConfig\.ready\)/);
  assert.match(src, /authInfo\.accessToken/);
});
