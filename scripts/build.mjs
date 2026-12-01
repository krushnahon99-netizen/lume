import { execSync } from 'node:child_process'

const isCloudflareCI = Boolean(process.env.WORKERS_CI || process.env.CF_PAGES)
const alreadyInsideOpenNext = Boolean(process.env.__OPENNEXT_BUILDING)

if (isCloudflareCI && !alreadyInsideOpenNext) {
  execSync('pnpm exec opennextjs-cloudflare build', {
    stdio: 'inherit',
    env: { ...process.env, __OPENNEXT_BUILDING: '1' },
  })
} else {
  execSync('pnpm exec next build', { stdio: 'inherit' })
}
