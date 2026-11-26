// Trắc nghiệm 4 phương án. Có chỗ trống "___" thì điền đáp án vào câu; không có thì prompt là câu hỏi.
import { esc, LETTERS, withBlank, blank } from "../ui/dom.js";

// Tạo một format chọn đáp án. optionHtml: cách hiện một phương án; optionText: chữ thường để xem lại.
export function choiceFormat(id, { optionHtml = (t) => esc(t), optionText = (t) => t } = {}) {
  const hasBlank = (q) => q.prompt.includes("___");
  return {
    id,

    grade(q, given) {
      return given === q.answer;
    },

    answerText(q) {
      return `${LETTERS[q.answer]}. ${optionText(q.options[q.answer])}`;
    },

    givenText(q, given) {
      return given == null ? "(bỏ trống)" : `${LETTERS[given]}. ${optionText(q.options[given])}`;
    },

    // Câu hoàn chỉnh với đáp án đúng in đậm, dùng ở trang xem lại.
    solvedHtml(q) {
      const ans = `<b>${optionHtml(q.options[q.answer])}</b>`;
      return hasBlank(q) ? withBlank(q.prompt, ans) : `${esc(q.prompt)} ${ans}`;
    },

    render(root, q, state, onAnswer) {
      const done = !!state;
      const cls = done ? (state.correct ? "ok" : "no") : "";
      const title = hasBlank(q)
        ? withBlank(q.prompt, blank(done ? optionText(q.options[state.given]) : "", cls))
        : esc(q.prompt);
      let h = `<h2 class="qtext">${title}</h2><div class="opts">`;
      q.options.forEach((t, i) => {
        let c = "opt";
        if (done && i === q.answer) c += " right";
        else if (done && i === state.given) c += " wrong";
        h += `<button type="button" class="${c}" data-i="${i}" ${done ? 'aria-disabled="true"' : ""}><span class="letter">${LETTERS[i]}</span><span>${optionHtml(t)}</span></button>`;
      });
      root.innerHTML = h + "</div>";
      if (!done) {
        root.querySelector(".opts").addEventListener("click", (e) => {
          const b = e.target.closest(".opt");
          if (b) onAnswer(+b.dataset.i);
        });
      }
    },

    onKey(e, q, state, onAnswer) {
      const i = "abcd".indexOf(e.key.toLowerCase());
      if (!state && e.key.length === 1 && i >= 0 && i < q.options.length) {
        onAnswer(i);
        return true;
      }
      return false;
    },
  };
}

export default choiceFormat("mc");
