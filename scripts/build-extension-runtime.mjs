import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const resolvedEntry = require.resolve("@huggingface/transformers");
const transformersDist = dirname(resolvedEntry);
const source = join(transformersDist, "transformers.web.min.js");
const destination = join(process.cwd(), "browser-extension", "translation-runtime.js");

await mkdir(dirname(destination), { recursive: true });
await copyFile(source, destination);
console.log(`Built browser-extension/translation-runtime.js from @huggingface/transformers ${source}`);
