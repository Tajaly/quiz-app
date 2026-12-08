import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { QuizInput } from '@power-quiz/shared';
import { expectNoPageOverflow, mcQuestion, openHostPage, snap } from './helpers';

const quiz = {
  title: 'The final lap',
  description: 'A race and a reflection.',
  questions: [
    mcQuestion('flag', 'Which flag ends the race?', ['Yellow', 'Chequered'], 1, 15),
    { id: 'notes', type: 'open', text: 'What surprised you?', timeLimitSec: 45 },
  ],
};
const draft = { title: 'Next race', description: '', questions: [] };

async function importFile(page: Page, buffer: Buffer) {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Import JSON' }).click();
  await (await chooser).setFiles({ name: 'quizzes.json', mimeType: 'application/json', buffer });
}

async function exportFile(page: Page, name: string) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name, exact: true }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  return readFile(await download.path());
}

test('one quiz and a whole workspace round-trip as JSON without overwriting existing quizzes', async ({
  page,
  browser,
}) => {
  await page.goto('/host');
  await importFile(page, Buffer.from(JSON.stringify([quiz, draft])));
  await expect(page.getByText('Imported 2 quizzes into your workspace.')).toBeVisible();
  const backup = await exportFile(page, 'Export all');
  const contents: unknown = JSON.parse(backup.toString());
  expect(contents).toHaveLength(2);
  expect(contents).toEqual(expect.arrayContaining([quiz, draft]));
  await snap(page, 'quiz-backup-dashboard');

  const other = await openHostPage(browser, '/host');
  await other.setViewportSize({ width: 390, height: 844 });
  await importFile(other, backup);
  await expect(other.getByText('Imported 2 quizzes into your workspace.')).toBeVisible();
  await other.reload();
  await expect(other.getByRole('heading', { name: draft.title })).toBeVisible();
  const single = await exportFile(other, `Export ${quiz.title} as JSON`);
  expect(JSON.parse(single.toString())).toEqual(quiz);
  await expectNoPageOverflow(other);
  await snap(other, 'quiz-backup-mobile');

  await importFile(other, single);
  await expect(other.getByText('Imported 1 quiz into your workspace.')).toBeVisible();
  const restored: QuizInput[] = JSON.parse((await exportFile(other, 'Export all')).toString());
  expect(restored.toSorted((a, b) => a.title.localeCompare(b.title))).toEqual([draft, quiz, quiz]);
  await other.context().close();
});

test('invalid JSON or a bad quiz in a backup shows an actionable error and saves nothing', async ({
  page,
}) => {
  await page.goto('/host');
  await importFile(page, Buffer.from('{'));
  await expect(page.getByRole('alert')).toContainText('This file is not valid JSON.');

  const invalid = { ...quiz, questions: [{ ...quiz.questions[0], correctOptionId: 'missing' }] };
  await importFile(page, Buffer.from(JSON.stringify([draft, invalid])));
  await expect(page.getByRole('alert')).toContainText(
    'Quiz 2 (questions[0].correctOptionId): Mark the correct answer',
  );
  await page.reload();
  await expect(page.getByText('The garage is empty')).toBeVisible();
});

test('a failed save identifies the quiz and shows which imports completed', async ({ page }) => {
  await page.route('**/api/quizzes', async (route) => {
    if (route.request().method() === 'POST' && route.request().postDataJSON().title === draft.title) {
      await route.fulfill({ status: 503, json: { error: 'Storage unavailable.' } });
    } else {
      await route.continue();
    }
  });
  await page.goto('/host');
  await importFile(page, Buffer.from(JSON.stringify([quiz, draft])));
  await expect(page.getByRole('alert')).toContainText(
    'Saved 1 of 2. Could not save "Next race": Storage unavailable.',
  );
  await expect(page.getByRole('heading', { name: quiz.title })).toBeVisible();
  await expect(page.getByRole('heading', { name: draft.title })).toHaveCount(0);
});
