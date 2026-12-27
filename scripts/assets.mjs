import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

await mkdir('public/engine', { recursive: true })
for (const ext of ['js', 'wasm']) {
  const name = 'stockfish-19-lite-single.' + ext
  await copyFile(join('node_modules/stockfish/bin', name), join('public/engine', name))
}
const licenses = [
  'Задачи Lichess (снимок от 01.12.2026) и дебюты lichess-org/chess-openings · CC0 1.0\n' +
  'https://database.lichess.org/#puzzles\nhttps://github.com/lichess-org/chess-openings\nhttps://creativecommons.org/publicdomain/zero/1.0/'
]
for (const pkg of ['stockfish', 'chess.js', 'react', 'react-dom', 'scheduler', 'lucide-react', 'zod', '@openuidev/lang-core', '@openuidev/react-lang', '@fontsource-variable/onest', '@fontsource-variable/lora']) {
  const path = join('node_modules', pkg)
  const {version} = JSON.parse(await readFile(join(path, 'package.json'), 'utf8'))
  const name = pkg === 'stockfish' ? 'Copying.txt' : 'LICENSE'
  licenses.push(pkg + ' ' + version + '\n' + await readFile(join(path, name), 'utf8'))
}
await mkdir('public/licenses', { recursive: true })
await writeFile('public/licenses/third-party.txt', licenses.join('\n\n──────────\n\n'))
