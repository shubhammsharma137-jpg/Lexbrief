// One-time local setup: .env with a fresh secret, Postgres + pgvector, migrations.
import { execSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

const run = (cmd) => execSync(cmd, { stdio: 'inherit' })

if (!existsSync('.env')) {
  const env = readFileSync('.env.example', 'utf8').replace(
    /^PAYLOAD_SECRET=$/m,
    `PAYLOAD_SECRET=${randomBytes(32).toString('hex')}`,
  )
  writeFileSync('.env', env)
  console.log('Created .env with a new PAYLOAD_SECRET')
}

run('docker compose up -d --wait postgres')
run('npm run migrate')
console.log('\nReady. Start the app with: npm run dev')
