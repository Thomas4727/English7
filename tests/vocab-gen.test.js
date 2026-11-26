import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { parseVocab, buildVocabQuestions, askable, slug } from "../scripts/vocab-lib.mjs";

const MD = `
### Unit 1: Hobbies (sở thích)

| Từ / cụm từ | Nghĩa |
| --- | --- |
| gardening (n) | làm vườn |
| vitamin, protein (n) | vitamin, chất đạm |
| perform (v), creative (adj) | biểu diễn, sáng tạo |
| go jogging / swimming | đi chạy bộ / bơi |
| noodles, soup, rice | mì, canh |
| school ahead, hospital ahead | phía trước có trường học, bệnh viện |

**Ngữ pháp**

| Dạng | Động từ to be |
| --- | --- |
| Khẳng định | S + am |

### Unit 2: Healthy living

| Từ / cụm từ | Nghĩa |
| --- | --- |
| avoid (v) | tránh |
| gardening (n) | trồng cây |
`;

describe("parseVocab", () => {
  const list = parseVocab(MD);
  const byWord = Object.fromEntries(list.map((e) => [e.word, e]));

  it("chỉ đọc bảng 'Từ / cụm từ | Nghĩa', bỏ bảng ngữ pháp", () => {
    expect(byWord["Khẳng định"]).toBeUndefined();
  });
  it("tách dòng gộp khi số từ khớp số nghĩa, loại từ chỉ gán cho phần có ghi", () => {
    expect(byWord.vitamin).toMatchObject({ meaning: "vitamin", type: "" });
    expect(byWord.protein).toMatchObject({ meaning: "chất đạm", type: "n" });
    expect(byWord.perform).toMatchObject({ meaning: "biểu diễn", type: "v" });
    expect(byWord.creative).toMatchObject({ meaning: "sáng tạo", type: "adj" });
  });
  it("không khớp số lượng thì giữ nguyên một thẻ", () => {
    expect(byWord["go jogging / swimming"]).toMatchObject({ meaning: "đi chạy bộ / bơi" });
    expect(byWord["noodles, soup, rice"]).toMatchObject({ meaning: "mì, canh" });
  });
  it("từ tiếng Anh có chữ chung mà nghĩa viết gộp thì không tách", () => {
    expect(byWord["school ahead, hospital ahead"]).toMatchObject({ meaning: "phía trước có trường học, bệnh viện" });
  });
  it("ghi unit và bỏ từ trùng (giữ lần đầu)", () => {
    expect(byWord.gardening).toMatchObject({ unit: 1, meaning: "làm vườn" });
    expect(list.filter((e) => e.word === "gardening")).toHaveLength(1);
    expect(byWord.avoid.unit).toBe(2);
  });
});

describe("buildVocabQuestions", () => {
  const entries = parseVocab(readFileSync("docs/kien-thuc-tieng-anh-7.md", "utf8"));
  const qs = buildVocabQuestions(entries);
  const meaning = qs.filter((q) => q.topic === "vocab-meaning");
  const word = qs.filter((q) => q.topic === "vocab-word");

  it("mỗi từ có một câu chọn nghĩa và một câu chọn từ, id ổn định theo từ", () => {
    const n = askable(entries).length;
    expect(n).toBeGreaterThan(150);
    expect(meaning).toHaveLength(n);
    expect(word).toHaveLength(n);
    expect(qs.some((q) => q.id === "voc-halloween-m")).toBe(false);
    const donate = entries.find((e) => e.word === "donate");
    expect(qs.find((q) => q.id === `voc-${slug("donate")}-m`).options[qs.find((q) => q.id === "voc-donate-m").answer]).toBe(donate.meaning);
    expect(buildVocabQuestions(entries).map((q) => q.id)).toEqual(qs.map((q) => q.id));
  });
  it("chạy lại cho cùng kết quả (không ngẫu nhiên mỗi lần)", () => {
    expect(buildVocabQuestions(entries)).toEqual(qs);
  });
  it("đáp án nhiễu không trùng nhau, không trùng chữ và không đồng nghĩa với đáp án đúng", () => {
    for (const q of qs) expect(new Set(q.options).size, q.id).toBe(4);
    const boring = qs.find((q) => q.id === "voc-boring-m");
    expect(boring.options).not.toContain("tẻ nhạt");
    const festival = qs.find((q) => q.id === "voc-festival-w");
    expect(festival.options.filter((o) => /festival/i.test(o))).toEqual(["festival"]);
  });
  it("đáp án nhiễu ưu tiên lấy từ cùng unit", () => {
    const byWord = Object.fromEntries(entries.map((e) => [e.word, e]));
    let same = 0, total = 0;
    for (const q of word) {
      const u = byWord[q.options[q.answer]].unit;
      for (const o of q.options) { total++; if (byWord[o].unit === u) same++; }
    }
    expect(same / total).toBeGreaterThan(0.9);
  });
});
