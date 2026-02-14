"use strict";

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

function fileStats(absPath) {
  const buf = fs.readFileSync(absPath);
  const gzipBuf = zlib.gzipSync(buf, { level: 9 });

  return {
    path: absPath,
    bytes: buf.length,
    gzipBytes: gzipBuf.length,
  };
}

function rel(p) {
  return path.relative(process.cwd(), p).replace(/\\/g, "/");
}

function main() {
  const root = process.cwd();
  const targets = [
    path.join(root, "widget", "dist", "widget.esm.js"),
    path.join(root, "widget", "dist", "widget.umd.js"),
    path.join(root, "server", "assets", "price-drop-widget.min.js"),
    path.join(root, "embed", "price-drop.html"),
    path.join(root, "userscript", "price-drop-injector.user.js"),
  ];

  const results = {
    generatedAt: new Date().toISOString(),
    files: [],
  };

  for (const p of targets) {
    if (!fs.existsSync(p)) continue;
    const st = fileStats(p);
    results.files.push({
      file: rel(p),
      bytes: st.bytes,
      gzipBytes: st.gzipBytes,
    });
  }

  results.files.sort((a, b) => b.gzipBytes - a.gzipBytes);

  const outDir = path.join(root, "artifacts");
  fs.mkdirSync(outDir, { recursive: true });

  const outFile = path.join(outDir, "bundle-size.json");
  fs.writeFileSync(outFile, JSON.stringify(results, null, 2) + "\n", "utf8");

  process.stdout.write(`Wrote ${rel(outFile)} (${results.files.length} files)\n`);
  for (const f of results.files) {
    process.stdout.write(`- ${f.file}: ${f.bytes} bytes (gzip ${f.gzipBytes})\n`);
  }
}

main();
