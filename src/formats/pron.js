// Phát âm: 4 từ, phần cần so sánh viết trong [[...]] và được gạch chân. Chọn từ phát âm khác.
// Cũng dùng cho câu trọng âm câu (các phương án không có [[...]]).
import { esc } from "../ui/dom.js";
import { choiceFormat } from "./mc.js";

const PART = /\[\[(.+?)\]\]/g;

export default choiceFormat("pron", {
  optionHtml: (t) => esc(t).replace(PART, '<u class="pronPart">$1</u>'),
  optionText: (t) => t.replace(PART, "$1"),
});
