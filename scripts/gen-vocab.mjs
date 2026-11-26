// Sinh src/data/questions/vocab.json từ bảng từ vựng trong docs/kien-thuc-tieng-anh-7.md.
// Chạy: npm run gen:vocab (chạy lại mỗi khi sửa bảng từ vựng trong file kiến thức).
import { readFileSync, writeFileSync } from "node:fs";
import { parseVocab, buildVocabQuestions } from "./vocab-lib.mjs";

const SRC = "docs/kien-thuc-tieng-anh-7.md";
const OUT = "src/data/questions/vocab.json";

const entries = parseVocab(readFileSync(SRC, "utf8"));
const questions = buildVocabQuestions(entries);

const items = questions.map((q) =>
  "  {\n" + Object.entries(q).map(([k, v]) => `    ${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n  }"
);
writeFileSync(OUT, "[\n" + items.join(",\n") + "\n]\n", "utf8");
console.log(`${entries.length} từ → ${questions.length} câu, ghi vào ${OUT}`);
