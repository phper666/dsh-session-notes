import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, it } from "node:test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(await readFile(path.join(root, "package.json"), "utf8"));

describe("package manifest", () => {
  it("points exports at existing files", async () => {
    for (const target of [pkg.main, pkg.exports["."], pkg.exports["./client"], pkg.dsh.bundle.patch]) {
      await access(path.join(root, target));
    }
    assert.equal(pkg.type, "module");
    assert.equal(pkg.dsh.client.platform, "web");
    assert.equal(pkg.dsh.client.immediately, true);
    assert.equal(pkg.engines.node, ">=22");
  });

  it("ships every runtime file and declares the DSH compatibility target", async () => {
    for (const file of ["lib/index.js", "lib/client.js", "cordis.patch.yml"]) {
      await access(path.join(root, file));
    }
    assert.deepEqual(pkg.dsh.compatibility.dshReleases, { "0.3.0-rc.3": "compatible" });
    assert.ok(pkg.files.includes("lib/**/*.js"));
  });

  it("defines a working test script", () => {
    assert.equal(typeof pkg.scripts.test, "string");
    assert.notEqual(pkg.scripts.test.trim(), "");
  });
});
