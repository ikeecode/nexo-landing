import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import test from "node:test";

const script = new URL("../scripts/check-vercel-env.mjs", import.meta.url);
function check(url, extra = {}) {
  return spawnSync(process.execPath, [script.pathname], {
    encoding: "utf8",
    env: { ...process.env, NEXT_PUBLIC_NEXO_API_URL: url, ...extra },
  });
}

for (const url of ["https://nexo-api.onrender.com", " https://api.example.com/ "]) {
  test(`Vercel accepts a public HTTPS backend origin: ${url.trim()}`, () => {
    assert.equal(check(url).status, 0);
  });
}

for (const url of ["", "   ", "not a URL", "http://api.example.com", "http://127.0.0.1:8787", "https://localhost", "https://api.localhost", "https://127.0.0.1", "https://[::1]", "https://0.0.0.0", "https://api.example.com/api/v1", "https://api.example.com?token=private", "https://api.example.com/#fragment", "https://user:private@api.example.com"]) {
  test(`Vercel rejects an unsafe or incomplete API configuration: ${url}`, () => {
    const result = check(url);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Vercel configuration:/);
    assert.doesNotMatch(result.stderr, /token=private|user:private/);
  });
}

for (const name of ["NEXT_PUBLIC_AZURE_AI_KEY", "NEXT_PUBLIC_DATABASE_URL", "NEXT_PUBLIC_DJANGO_SECRET_KEY", "NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_SUPABASE_SECRET_KEY", "NEXT_PUBLIC_SUPABASE_DB_PASSWORD"]) {
  test(`Vercel prevents exposing backend credentials through ${name}`, () => {
    const result = check("https://api.example.com", { [name]: "private-placeholder" });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Backend credentials/);
    assert.doesNotMatch(result.stderr, /private-placeholder/);
  });
}

test("deployment settings use native Next.js, a pinned runtime and a mandatory preflight", () => {
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url)));
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));
  assert.equal(config.framework, "nextjs");
  assert.equal(config.installCommand, "npm ci");
  assert.equal(config.buildCommand, "npm run build:vercel");
  assert.equal(pkg.scripts["build:vercel"], "node scripts/check-vercel-env.mjs && next build");
  assert.equal(pkg.scripts.build, "next build", "local builds preserve the localhost API fallback");
  assert.equal(pkg.engines.node, "22.x");
  assert.equal(config.outputDirectory, undefined, "do not replace native Next.js output with a static export");
  assert.equal(config.rewrites, undefined, "REST and WebSocket connect directly to Render");
});
