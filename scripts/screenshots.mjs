import { spawn, spawnSync } from 'node:child_process'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'docs', 'screenshots')
const viteBin = path.join(root, 'node_modules', 'vite', 'bin', 'vite.js')
const host = '127.0.0.1'
const port = 4238
const url = `http://${host}:${port}`

async function waitForServer(targetUrl, timeoutMs = 20000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const response = await fetch(targetUrl)
      if (response.ok) return
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error(`Önizleme sunucusu zamanında başlatılamadı: ${targetUrl}`)
}

function stopServer(child) {
  if (!child || child.exitCode !== null) return
  if (process.platform === 'win32' && child.pid) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' })
  } else {
    child.kill('SIGTERM')
  }
}

async function main() {
  const build = spawnSync(process.execPath, [viteBin, 'build'], {
    cwd: root,
    stdio: 'inherit',
  })
  if (build.status !== 0) {
    process.exit(build.status ?? 1)
  }

  await mkdir(outDir, { recursive: true })

  const server = spawn(
    process.execPath,
    [viteBin, 'preview', '--host', host, '--port', String(port), '--strictPort'],
    {
      cwd: root,
      stdio: 'ignore',
    },
  )

  let browser
  try {
    await waitForServer(url)
    browser = await chromium.launch()
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: 'tr-TR',
    })
    const page = await context.newPage()
    const nav = (name) => page.getByRole('navigation').getByRole('button', { name, exact: true })

    await page.goto(url, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: /Veri setleri, etkin dosya e_ticaret_2025\.csv/ }).waitFor()
    await page.evaluate(() => document.fonts.ready)

    // 1. Genel bakış (görsel açıdan zengin bir dağılım sütunu ile)
    await page.getByRole('button', { name: /^Dağılım sütunu:/ }).click()
    await page.getByRole('listbox').getByRole('option', { name: /^Şehir\b/ }).click()
    await page.waitForTimeout(250)
    await page.screenshot({ path: path.join(outDir, '01-genel-bakis.png') })

    // 2. Sütunlar (sayısal dağılım ve kutu grafiği ile)
    await nav('Sütunlar').click()
    await page.getByRole('button', { name: 'Toplam Tutar Sayısal', exact: true }).click()
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(250)
    await page.screenshot({ path: path.join(outDir, '02-sutunlar.png') })

    // 3. Veri bulguları
    await nav('Veri bulguları').click()
    await page.getByText('Bulgular inceleniyor…').waitFor({ state: 'hidden' }).catch(() => {})
    await page.locator('.findings-summary').waitFor({ state: 'visible' })
    await page.waitForTimeout(250)
    await page.screenshot({ path: path.join(outDir, '03-veri-bulgulari.png') })

    // 4. Notlar
    await nav('Notlar').click()
    await page.locator('.note-card').first().waitFor({ state: 'visible' })
    await page.waitForTimeout(250)
    await page.screenshot({ path: path.join(outDir, '04-notlar.png') })

    console.log('Ekran görüntüleri kaydedildi:', outDir)
  } finally {
    if (browser) await browser.close()
    stopServer(server)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
