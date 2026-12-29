import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import { sheetRows, splitAnswers, writeCsv } from './score'

/** Turns saved AI answers into a sheet for checking by hand. It prints counts only, never the answers. */
test('make the sheet', () => {
  const file = process.env.ANSWERS ?? join(homedir(), 'set-b.txt')
  if (!existsSync(file)) throw new Error(`Save the answers as ${file} first`)
  const text = readFileSync(file, 'utf8')
  const parts = splitAnswers(text)
  const rows = sheetRows(text)
  for (const ai of new Set(parts.map((p) => p.ai))) {
    const mine = rows.filter((r) => r.ai === ai)
    console.log(`${ai}: ${parts.filter((p) => p.ai === ai).length} questions, ${mine.length} links, ${new Set(mine.map((r) => r.question)).size} questions with a link`)
  }
  if (!parts.length) throw new Error('No answers found. Put each AI’s name on its own line above its answers, and number the questions 1, 2, 3.')
  if (!rows.length) throw new Error('No links found. Copying from an AI often drops them.')
  const out = file.replace(/\.\w+$/, '') + '-sheet.csv'
  if (existsSync(out)) throw new Error('The sheet already exists, and may hold your hand checks. It was not replaced.')
  writeFileSync(out, writeCsv(rows))
  console.log('Sheet saved next to your answers.')
})
