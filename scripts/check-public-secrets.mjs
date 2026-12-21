import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const blockedNames = [
  "settings.json",
  "local.properties",
  ".env",
  "sct.key",
];
const patterns = [
  /sk-[A-Za-z0-9]{16,}/,
  /ghp_[A-Za-z0-9]{20,}/,
  /github_pat_/,
  /BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY/,
  /C:\\Users\\[^\\\s"']+/i,
  /C:\/Users\/[^/\s"']+/i,
];

function list(cmd) {
  return execSync(cmd, { cwd: root, encoding: "utf8" })
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

const files = [...new Set([...list("git ls-files"), ...list("git ls-files --others --exclude-standard")])];
const problems = [];

for (const file of files) {
  const base = path.basename(file);
  if (file.replaceAll("\\", "/") === "scripts/check-public-secrets.mjs") continue;
  if (blockedNames.includes(base) || file.endsWith(".key") || file.endsWith(".pem")) {
    problems.push(`blocked file: ${file}`);
    continue;
  }
  const full = path.join(root, file);
  if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) continue;
  if (/\.(png|jpg|jpeg|gif|webp|ico|icns|exe|msi|apk|zip)$/i.test(file)) continue;
  const text = fs.readFileSync(full, "utf8");
  for (const pattern of patterns) {
    if (pattern.test(text)) {
      problems.push(`suspicious content: ${file}`);
      break;
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(`checked ${files.length} files, no public secrets found`);
