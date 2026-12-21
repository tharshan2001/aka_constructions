// Validates /content/*.json before every build so a bad CMS edit fails loudly.
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { contentSchemas } from "../shared/content-schemas.mjs";

const read = (name) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../content/${name}.json`, import.meta.url)), "utf8"));

let failed = false;
for (const [name, schema] of Object.entries(contentSchemas)) {
  const result = schema.safeParse(read(name));
  if (!result.success) {
    failed = true;
    console.error(`\n✗ content/${name}.json`);
    for (const issue of result.error.issues) console.error(`  ${issue.path.join(".") || "(root)"}: ${issue.message}`);
  }
}
// Uploaded media: every "/uploads/..." reference must exist, be an image, and stay web-sized.
const MAX_BYTES = 1.5 * 1024 * 1024;
const publicDir = fileURLToPath(new URL("../public", import.meta.url));
const uploadRefs = (value, file, found = []) => {
  if (typeof value === "string") {
    if (value.startsWith("/uploads/")) found.push({ file, ref: value });
  } else if (value && typeof value === "object") {
    for (const child of Object.values(value)) uploadRefs(child, file, found);
  }
  return found;
};
for (const name of Object.keys(contentSchemas)) {
  for (const { ref } of uploadRefs(read(name), name)) {
    const path = `${publicDir}${ref}`;
    const problem = !existsSync(path)
      ? "file not found in public/uploads"
      : !/\.(jpe?g|png|webp|avif|gif|svg)$/i.test(ref)
        ? "not an image file"
        : statSync(path).size > MAX_BYTES
          ? `larger than ${(MAX_BYTES / 1024 / 1024).toFixed(1)} MB (${(statSync(path).size / 1024 / 1024).toFixed(1)} MB) - resize or compress it`
          : "";
    if (problem) {
      failed = true;
      console.error(`\n✗ content/${name}.json\n  ${ref}: ${problem}`);
    }
  }
}
if (failed) process.exit(1);
console.log(`✓ content valid (${Object.keys(contentSchemas).length} files)`);
