// Đọc bảng từ vựng trong docs/kien-thuc-tieng-anh-7.md và sinh câu hỏi từ vựng.
// Dùng bởi scripts/gen-vocab.mjs và tests/vocab-gen.test.js.

const TYPE = /\s*\(([a-z, ]+)\)\s*$/i; // "(n)", "(v, n)", "(adj)" ở cuối

function stripType(s) {
  const m = s.match(TYPE);
  return m ? { text: s.replace(TYPE, "").trim(), type: m[1].replace(/\s+/g, "") } : { text: s.trim(), type: "" };
}

// Tách theo dấu phẩy nằm ngoài ngoặc.
function splitComma(s) {
  const parts = [];
  let depth = 0, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "," && depth === 0) { parts.push(cur.trim()); cur = ""; } else cur += ch;
  }
  parts.push(cur.trim());
  return parts.filter(Boolean);
}

function sharesToken(parts, sep) {
  const sets = parts.map((p) => new Set(p.toLowerCase().split(sep).filter(Boolean)));
  for (let i = 0; i < sets.length; i++)
    for (let j = i + 1; j < sets.length; j++)
      for (const t of sets[i]) if (sets[j].has(t)) return true;
  return false;
}

export function slug(word) {
  return word.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

// Trả về [{ unit, word, type, meaning }], bỏ từ trùng (giữ lần xuất hiện đầu).
export function parseVocab(md) {
  const out = [];
  const seen = new Set();
  let unit = 0, inTable = false;
  for (const raw of md.split(/\r?\n/)) {
    const line = raw.trim();
    const u = line.match(/^###\s+Unit\s+(\d+)/i);
    if (u) { unit = +u[1]; inTable = false; continue; }
    if (/^\|\s*Từ \/ cụm từ\s*\|\s*Nghĩa\s*\|$/i.test(line)) { inTable = true; continue; }
    if (!line.startsWith("|")) { inTable = false; continue; }
    if (!inTable || /^\|\s*-/.test(line)) continue;
    const cells = line.split("|").slice(1, -1).map((c) => c.trim());
    if (cells.length < 2 || !cells[0] || !cells[1]) continue;

    const words = splitComma(cells[0]).map(stripType);
    const meanings = splitComma(cells[1]);
    let items;
    // Tách khi số từ khớp số nghĩa. Nếu các từ tiếng Anh có chữ chung (school ahead, hospital ahead)
    // mà các nghĩa không có chữ chung, nghĩa đang được viết gộp nên giữ nguyên cả dòng.
    const enShared = sharesToken(words.map((w) => w.text), /\s+/);
    const viShared = sharesToken(meanings, /[^\p{L}]+/u);
    if (words.length > 1 && words.length === meanings.length && (!enShared || viShared)) {
      // Loại từ chỉ gán cho đúng phần có ghi, vì file đôi khi ghi loại từ của phần cuối cho cả dòng.
      items = words.map((w, i) => ({ word: w.text, type: w.type, meaning: meanings[i] }));
    } else {
      const whole = stripType(cells[0]);
      items = [{ word: whole.text, type: whole.type, meaning: cells[1] }];
    }
    for (const it of items) {
      const key = it.word.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ unit, ...it });
    }
  }
  return out;
}

// Xáo trộn có seed để mỗi lần chạy ra cùng kết quả.
function hash(s) {
  let h = 2166136261;
  for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rngFrom(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(arr, rng) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Âm tiết tiếng Việt quá phổ biến, không coi là "trùng nghĩa".
const STOP = new Set(["một", "các", "sự", "có", "đi", "người", "của", "và", "trong", "với", "cái", "những", "bằng", "theo", "lên", "không"]);
const tokens = (s) => new Set(s.toLowerCase().split(/[^\p{L}]+/u).filter((t) => t && !STOP.has(t)));
function overlaps(a, b) {
  const tb = tokens(b);
  for (const t of tokens(a)) if (tb.has(t)) return true;
  return false;
}
const EN_STOP = new Set(["a", "an", "the", "of", "to", "in", "on", "your", "and", "up"]);
const enTokens = (s) => new Set(s.toLowerCase().split(/[^a-z]+/).filter((t) => t && !EN_STOP.has(t)));
function enOverlaps(a, b) {
  const tb = enTokens(b);
  for (const t of enTokens(a)) if (tb.has(t)) return true;
  return false;
}
// Các cặp nghĩa quá gần nhau, không cho cùng xuất hiện trong một câu.
const CONFUSABLE = [["boring", "dull"], ["interesting", "gripping"], ["interesting", "enjoyable"], ["gripping", "enjoyable"], ["ancient", "historic"], ["funny", "silly"]];
const confusable = (a, b) => CONFUSABLE.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
const tooClose = (a, b) => a === b || overlaps(a.meaning, b.meaning) || enOverlaps(a.word, b.word) ||
  a.meaning.toLowerCase() === b.meaning.toLowerCase() || confusable(a.word, b.word);

// Chọn 3 từ nhiễu: ưu tiên cùng unit và cùng loại từ, bỏ từ có nghĩa gần với đáp án.
function distractors(entry, all, rng) {
  const ok = (e) => !tooClose(e, entry);
  const tiers = [
    all.filter((e) => ok(e) && e.unit === entry.unit && e.type && e.type === entry.type),
    all.filter((e) => ok(e) && e.unit === entry.unit),
    all.filter((e) => ok(e) && e.type && e.type === entry.type),
    all.filter(ok),
  ];
  const picked = [];
  for (const tier of tiers) {
    for (const e of shuffled(tier, rng)) {
      if (picked.length === 3) break;
      const clash = picked.some((p) => tooClose(p, e));
      if (!clash) picked.push(e);
    }
    if (picked.length === 3) break;
  }
  if (picked.length < 3) throw new Error(`Không đủ đáp án nhiễu cho "${entry.word}"`);
  return picked;
}

const label = (e) => (e.type ? `${e.word} (${e.type})` : e.word);

// Từ có nghĩa giống hệt chính nó (Halloween = Halloween) không dùng để hỏi.
export function askable(entries) {
  return entries.filter((e) => e.word.toLowerCase() !== e.meaning.toLowerCase());
}

export function buildVocabQuestions(all) {
  const entries = askable(all);
  const out = [];
  for (const [topic, suffix] of [["vocab-meaning", "m"], ["vocab-word", "w"]]) {
    const rngPos = rngFrom(hash(topic));
    let positions = [];
    for (const e of entries) {
      const id = `voc-${slug(e.word)}-${suffix}`;
      const rng = rngFrom(hash(id));
      const wrong = distractors(e, entries, rng);
      if (!positions.length) positions = shuffled([0, 1, 2, 3], rngPos);
      const pos = positions.pop();
      const pick = topic === "vocab-meaning" ? (x) => x.meaning : (x) => x.word;
      const options = wrong.map(pick);
      options.splice(pos, 0, pick(e));
      out.push({
        id,
        exercise: "vocab",
        format: "mc",
        topic,
        level: 1,
        prompt: topic === "vocab-meaning" ? `"${label(e)}" nghĩa là gì?` : `Từ nào có nghĩa là "${e.meaning}"?`,
        options,
        answer: pos,
        explain: `${label(e)}: ${e.meaning}.`,
      });
    }
  }
  return out;
}
