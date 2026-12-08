import { quizInputSchema, type QuizInput } from '@power-quiz/shared';
import type { Api } from '../../lib/api';
import { downloadFile } from '../../lib/download';
import { toDraft } from './editorModel';

export async function exportQuizFile(api: Api, id?: string): Promise<void> {
  const load = async (quizId: string) => toDraft(await api.getQuiz(quizId));
  let content: QuizInput | QuizInput[];
  if (id !== undefined) {
    content = await load(id);
  } else {
    const summaries = await api.listQuizzes();
    if (!summaries.length) throw new Error('There are no quizzes to export.');
    content = [];
    for (const quiz of summaries) content.push(await load(quiz.id));
  }

  const filename = Array.isArray(content)
    ? 'power-quiz-backup.json'
    : `quiz-${content.title.replace(/[^\p{L}\p{N}-]+/gu, '-')}.json`;
  downloadFile(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }), filename);
}

function parseQuizFile(text: string): QuizInput[] {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('This file is not valid JSON. Choose a Power Quiz JSON export.');
  }

  const entries: unknown[] = Array.isArray(value) ? value : [value];
  if (!entries.length) throw new Error('This file contains no quizzes.');
  return entries.map((entry, index) => {
    const result = quizInputSchema.safeParse(entry);
    if (result.success) return result.data;
    const issue = result.error.issues[0]!;
    const path = issue.path.join('.').replace(/\.(\d+)/g, '[$1]');
    throw new Error(`Quiz ${index + 1}${path ? ` (${path})` : ''}: ${issue.message}`);
  });
}

export async function importQuizFile(file: File, createQuiz: Api['createQuiz']): Promise<number> {
  const quizzes = parseQuizFile(await file.text());
  for (const [index, quiz] of quizzes.entries()) {
    try {
      await createQuiz(quiz);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'The save request failed.';
      throw new Error(`Saved ${index} of ${quizzes.length}. Could not save "${quiz.title}": ${reason}`, {
        cause: error,
      });
    }
  }
  return quizzes.length;
}
