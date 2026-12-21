// Course and quiz content for the bot, read from the same data the web app uses.
import { ALL_LESSONS, CERT_EXAMS, COURSES_CATEGORIES } from "../src/data/courses";
import type { InlineKeyboardButton } from "./telegram";

export function coursesText(): string {
  const lines = ["📚 CyberAI Academy courses", ""];
  for (const category of COURSES_CATEGORIES) {
    const lessons = ALL_LESSONS[category.id] ?? [];
    lines.push(`▸ ${category.name}`);
    for (const lesson of lessons) {
      lines.push(`   • ${lesson.title} (${lesson.difficulty})`);
    }
    if (lessons.length === 0) lines.push("   • Lessons coming soon");
    lines.push("");
  }
  lines.push("Ask me about any of these topics, or try /quiz.");
  return lines.join("\n");
}

export interface QuizQuestion {
  text: string;
  keyboard: InlineKeyboardButton[][];
}

const LETTERS = ["A", "B", "C", "D", "E", "F"];

/** Picks a random exam question. Callback data is "quiz:<exam>:<question>:<option>". */
export function randomQuestion(random = Math.random): QuizQuestion | null {
  const all: { examIndex: number; questionIndex: number }[] = [];
  CERT_EXAMS.forEach((exam, examIndex) =>
    exam.questions.forEach((_, questionIndex) => all.push({ examIndex, questionIndex })),
  );
  if (all.length === 0) return null;

  const { examIndex, questionIndex } = all[Math.floor(random() * all.length)];
  const exam = CERT_EXAMS[examIndex];
  const question = exam.questions[questionIndex];

  const text = [
    `📝 ${exam.title} (${exam.code})`,
    "",
    question.question,
    "",
    ...question.options.map((option, i) => `${LETTERS[i] ?? i + 1}. ${option}`),
  ].join("\n");

  const keyboard = [
    question.options.map((_, i) => ({
      text: LETTERS[i] ?? String(i + 1),
      callback_data: `quiz:${examIndex}:${questionIndex}:${i}`,
    })),
  ];
  return { text, keyboard };
}

/** Checks a quiz answer from its callback data. Returns null if the data isn't a valid answer. */
export function checkAnswer(data: string): { correct: boolean; feedback: string } | null {
  const match = /^quiz:(\d+):(\d+):(\d+)$/.exec(data);
  if (!match) return null;
  const [examIndex, questionIndex, chosen] = match.slice(1).map(Number);
  const question = CERT_EXAMS[examIndex]?.questions[questionIndex];
  if (!question || chosen >= question.options.length) return null;

  const correct = chosen === question.correctIndex;
  const correctLetter = LETTERS[question.correctIndex] ?? String(question.correctIndex + 1);
  const feedback = [
    correct ? "✅ Correct!" : `❌ Not quite. The answer is ${correctLetter}: ${question.options[question.correctIndex]}`,
    "",
    question.explanation,
    "",
    "Send /quiz for another question.",
  ].join("\n");
  return { correct, feedback };
}
