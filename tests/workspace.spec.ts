import { expect, test } from '@playwright/test'
import { activeDataset, button, choose, createNote, section, upload } from './support'
import type { Dataset } from '../src/data/types'

test('tabs merge notes, and re-upload preserves the latest working record', async ({ page, context }) => {
  await page.goto('/')
  await upload(page, 'calisma.csv')
  const second = await context.newPage()
  await second.goto('/')
  await expect(activeDataset(second, 'calisma.csv')).toBeEnabled()

  await createNote(second, 'İkinci sekme', 'Bu not korunmalı.')
  await upload(page, 'yeniden.csv')
  await page.reload()
  await expect(activeDataset(page, 'yeniden.csv')).toBeEnabled()
  await section(page, 'Notlar').click()
  await expect(page.getByRole('button', { name: /^İkinci sekme Bu not/ })).toBeVisible()
})

test('a failed database opening can be retried without losing previous datasets', async ({ page, context }) => {
  await page.goto('/')
  await upload(page, 'onceki.csv')
  await createNote(page, 'Önceki not', 'Bu kayıt korunmalı.')

  const recovering = await context.newPage()
  await recovering.addInitScript(() => {
    const open = indexedDB.open.bind(indexedDB)
    let fail = true
    indexedDB.open = (name, version) => {
      if (fail) {
        fail = false
        throw new DOMException('Temporary IndexedDB failure', 'UnknownError')
      }
      return open(name, version)
    }
  })
  await recovering.goto('/')
  await expect(recovering.getByRole('alert')).toContainText('Kayıtlı veri setleri açılamadı.')
  await upload(recovering, 'yeni.csv', 'kod,tutar\nA,1\nB,2')
  await expect(recovering.getByRole('alert')).toHaveCount(0)
  await activeDataset(recovering, 'yeni.csv').click()
  const library = recovering.getByRole('dialog', { name: 'Tüm veri setleri' })
  await library.getByRole('button', { name: 'onceki.csv 4 satır · 3 sütun', exact: true }).click()
  await expect(activeDataset(recovering, 'onceki.csv')).toBeEnabled()
  await section(recovering, 'Notlar').click()
  await expect(recovering.getByRole('button', { name: /^Önceki not/ })).toBeVisible()

  await page.reload()
  await activeDataset(page, 'onceki.csv').click()
  await expect(page.getByRole('button', { name: 'yeni.csv 2 satır · 2 sütun', exact: true })).toBeEnabled()
})

test('saving a deleted note fails without recreating it or showing a success notification', async ({ page, context }) => {
  await page.goto('/')
  await upload(page, 'notlar.csv')
  await createNote(page, 'Silinecek not', 'Eski içerik.')
  const second = await context.newPage()
  await second.goto('/')
  await expect(activeDataset(second, 'notlar.csv')).toBeEnabled()
  const findNote = (tab: typeof page) => tab.getByRole('button', { name: /^Silinecek not/ })
  for (const tab of [page, second]) {
    await section(tab, 'Notlar').click()
    await findNote(tab).click()
  }

  await button(second, 'Notu sil').click()
  await second.getByRole('dialog', { name: 'Not silinsin mi?' }).getByRole('button', { name: 'Notu sil', exact: true }).click()
  await expect(findNote(second)).toHaveCount(0)

  const editor = page.getByRole('dialog', { name: 'Notu düzenle' })
  await editor.getByLabel('Not', { exact: true }).fill('Geç kalmış düzenleme.')
  const toast = page.locator('.success-toast')
  await expect(toast).toHaveCount(0)
  await button(page, 'Notu kaydet').click()
  await expect(editor.getByRole('alert')).toContainText('Not kaydedilemedi.')
  await expect(toast).toHaveCount(0)
  await button(page, 'Vazgeç').click()
  await button(page, 'Değişiklikleri at').click()
  await page.reload()
  await section(page, 'Notlar').click()
  await expect(findNote(page)).toHaveCount(0)
})

test('long integers stay exact, including when an older saved profile is refreshed', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'uzun-kodlar.csv', 'kod,grup,PassengerId,CustomerID\n9007199254740992,A,1,10\n9007199254740993,B,2,20')
  const codeColumn = page.getByRole('columnheader', { name: 'kod Kimlik' })
  await expect(codeColumn).toBeVisible()

  await page.evaluate(async () => {
    const id = localStorage.getItem('veri-atlasi.active.v1')
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('veri-atlasi', 1)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        const transaction = db.transaction(['datasets', 'workspaces'], 'readwrite')
        transaction.oncomplete = () => { db.close(); resolve() }
        transaction.onabort = () => { db.close(); reject(transaction.error) }
        const datasets = transaction.objectStore('datasets')
        const workspaces = transaction.objectStore('workspaces')
        const oldDataset = datasets.get(id!)
        const oldWorkspace = workspaces.get(id!)
        oldDataset.onsuccess = () => {
          const record = oldDataset.result as Dataset
          record.profileVersion = 3
          for (const column of record.columns.slice(2)) {
            column.kind = column.inferred = 'number'
            column.numeric = column.numericCandidate
          }
          record.columns[0].kind = 'number'
          datasets.put(record)
        }
        oldWorkspace.onsuccess = () => {
          workspaces.put({ ...oldWorkspace.result, roles: ['excluded', 'target', 'excluded', 'excluded'], plan: { revision: 'legacy', steps: [{ title: 'Eski adım' }] }, overrides: { 3: 'number' }, notes: { general: 'Eski kayıttaki not', columns: {} } })
        }
      }
    })
  })

  await page.reload()
  await expect(codeColumn).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'PassengerId Kimlik' })).toBeVisible()
  await expect(page.getByRole('columnheader', { name: 'CustomerID Sayısal' })).toBeVisible()
  await button(page, 'Filtre ekle').click()
  await choose(page, /^Filtre değeri:/, '9007199254740993')
  await button(page, 'Filtreyi uygula').click()
  await expect(page.getByText('2 kayıttan 1 kayıt eşleşti.')).toBeVisible()
  await expect(page.getByRole('cell', { name: '9007199254740993', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: '9007199254740992', exact: true })).toHaveCount(0)
  await section(page, 'Notlar').click()
  await expect(page.getByRole('button', { name: /Eski kayıttaki not/ })).toBeVisible()
  await section(page, 'Genel bakış').click()
  await section(page, 'Genel bakış').click()
  await createNote(page, 'Yeni not', 'Eski kaydı koru')
  const savedPlan = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('veri-atlasi', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    try {
      const id = localStorage.getItem('veri-atlasi.active.v1')!
      return await new Promise<unknown>((resolve, reject) => {
        const request = db.transaction('workspaces').objectStore('workspaces').get(id)
        request.onsuccess = () => resolve(request.result.plan)
        request.onerror = () => reject(request.error)
      })
    } finally {
      db.close()
    }
  })
  expect(savedPlan).toEqual({ revision: 'legacy', steps: [{ title: 'Eski adım' }] })
})

test('corrupted persisted records reset the active localStorage pointer and fall back to demo without crashing', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'saglam.csv', 'kod,tutar\nA,10\nB,20')
  await createNote(page, 'Sağlam not', 'Bozuk tarihe rağmen açılmalı.')

  await page.evaluate(async () => {
    const validId = localStorage.getItem('veri-atlasi.active.v1')!
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('veri-atlasi', 1)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(['datasets', 'workspaces'], 'readwrite')
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); reject(tx.error) }
      const datasets = tx.objectStore('datasets')
      const workspaces = tx.objectStore('workspaces')
      datasets.put({ id: 'bozuk-aktif', name: 'bozuk.csv', profileVersion: 99, delimiter: ',', columns: [], rows: [] })
      workspaces.put({ id: 'bozuk-aktif', name: 'bozuk.csv', rowCount: 0, isDemo: false, notes: null })
      workspaces.put({ id: 'gecersiz-kayit', name: 12345, notes: {} })
      const validReq = workspaces.get(validId)
      validReq.onsuccess = () => {
        const ws = validReq.result
        ws.notes[0].updatedAt = 1e20
        workspaces.put(ws)
      }
    })
    localStorage.setItem('veri-atlasi.active.v1', 'bozuk-aktif')
  })

  await page.reload()
  await expect(activeDataset(page, 'e_ticaret_2025.csv')).toBeEnabled()
  await expect(page.getByRole('alert')).toContainText('Son veri seti açılamadı.')
  expect(await page.evaluate(() => localStorage.getItem('veri-atlasi.active.v1'))).toBe('demo-siparisler-v2')

  await activeDataset(page, 'e_ticaret_2025.csv').click()
  const library = page.getByRole('dialog', { name: 'Tüm veri setleri' })
  await library.getByRole('button', { name: 'saglam.csv 2 satır · 2 sütun', exact: true }).click()
  await section(page, 'Notlar').click()
  await expect(page.getByRole('button', { name: /^Sağlam not/ })).toBeVisible()
})

test('quota exceeded fallback preserves previous active localStorage key and supports in-memory edits and deletion', async ({ page }) => {
  await page.goto('/')
  await upload(page, 'kalici.csv', 'grup,adet\nA,10\nB,20')
  const persistedId = await page.evaluate(() => localStorage.getItem('veri-atlasi.active.v1'))
  expect(persistedId).toBeTruthy()

  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('Quota exceeded', 'QuotaExceededError')
    }
    IDBObjectStore.prototype.delete = () => {
      throw new DOMException('Storage blocked', 'InvalidStateError')
    }
  })

  await upload(page, 'kota-asan.csv', 'kod,miktar\nK1,5\nK2,15')
  await expect(page.getByRole('alert')).toContainText('Değişiklik tarayıcıya kaydedilemedi.')
  expect(await page.evaluate(() => localStorage.getItem('veri-atlasi.active.v1'))).toBe(persistedId)

  await section(page, 'Sütunlar').click()
  await button(page, 'miktar Sayısal').click()
  await choose(page, /^Sütun türü:/, 'Kategorik')
  await page.getByRole('dialog', { name: 'Sütun türü değiştirilsin mi?' }).getByRole('button', { name: 'Türü değiştir', exact: true }).click()
  await expect(button(page, 'miktar Kategorik')).toBeVisible()

  await createNote(page, 'Kota notu', 'Bellek içinde düzenlendi.')
  await section(page, 'Notlar').click()
  await expect(page.getByRole('button', { name: /^Kota notu/ })).toBeVisible()

  await activeDataset(page, 'kota-asan.csv').click()
  const library = page.getByRole('dialog', { name: 'Tüm veri setleri' })
  await button(page, 'kota-asan.csv işlemleri').click()
  await library.getByRole('button', { name: 'kota-asan.csv veri setini sil', exact: true }).click()
  await page.getByRole('dialog', { name: 'Veri seti silinsin mi?' }).getByRole('button', { name: 'Veri setini sil', exact: true }).click()
  await expect(library.getByText('kota-asan.csv', { exact: true })).toHaveCount(0)
  await library.getByRole('button', { name: 'Paneli kapat' }).click()
  await expect(activeDataset(page, 'kalici.csv')).toBeEnabled()
})
