import { expect, test } from '@playwright/test'

test('a Classic run shows only the score and essential controls', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => { Math.random = () => 131.5 / 252 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'SnakeMania 3D' })).toBeVisible()
  await page.getByRole('button', { name: 'Play Game' }).click()
  await expect(page.getByRole('status', { name: 'Countdown' })).toBeVisible()
  const score = page.getByRole('status', { name: 'Score' })
  await expect(score).toHaveText('Score10')
  await expect(page.getByText(/personal best|elapsed time|movement speed|snake length|food collected/i)).toHaveCount(0)
  await page.keyboard.press('Space')
  await expect(page.getByRole('heading', { name: 'Game paused' })).toBeVisible()
  await page.waitForTimeout(2000)
  await expect(score).toHaveText('Score10')
  await expect(page.getByRole('heading', { name: 'Game paused' })).toBeVisible()
  await page.getByRole('button', { name: 'Resume Game' }).click()
  await expect(page.getByRole('heading', { name: 'Game over' })).toBeVisible()
  await expect(score).toHaveText('Score10')
  await page.getByRole('button', { name: 'Return to Main Menu' }).click()
  await expect(page.getByRole('button', { name: 'Play Game' })).toBeVisible()
  expect(errors).toEqual([])
})

test('the main menu keeps mode and difficulty choices after reload', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('group', { name: 'Mode', exact: true })).toBeVisible()
  await expect(page.getByRole('group', { name: 'Difficulty', exact: true })).toBeVisible()
  await page.getByText('Endless', { exact: true }).click()
  await page.getByText('Hard', { exact: true }).click()
  await page.reload()
  await expect(page.getByRole('radio', { name: 'Endless', exact: true })).toBeChecked()
  await expect(page.getByRole('radio', { name: 'Hard', exact: true })).toBeChecked()
  await expect(page.getByRole('button')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Play Game' })).toBeVisible()
})

test('keyboard restart and tab visibility changes freeze an active run', async ({ page }) => {
  await page.goto('/')
  const arena = page.getByRole('region', { name: 'Farm game arena' })
  const preview = await arena.boundingBox()
  await page.getByRole('button', { name: 'Play Game' }).click()
  await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true)
  const playing = await arena.boundingBox()
  expect(playing?.height ?? 0).toBeGreaterThan((preview?.height ?? 0) * 1.2)
  await expect(page.locator('.countdown')).toBeHidden()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByRole('heading', { name: 'Game paused' })).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  await expect(page.getByRole('heading', { name: 'Game paused' })).toBeVisible()
  await page.keyboard.press('r')
  await expect(page.getByRole('status', { name: 'Countdown' })).toBeVisible()
  await expect(page.getByRole('status', { name: 'Score' })).toHaveText('Score0')
  await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
  await page.getByRole('button', { name: 'Exit fullscreen' }).click()
  await expect(page.getByRole('button', { name: 'Enter fullscreen' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Game paused' })).toBeVisible()
  await page.getByRole('button', { name: 'Enter fullscreen' }).click()
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true)
  await page.getByRole('button', { name: 'Leave run' }).click()
  await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(false)
  await expect(page.getByRole('heading', { name: 'SnakeMania 3D' })).toBeVisible()
  await expect.poll(async () => (await arena.boundingBox())?.height).toBe(preview?.height)
})

test('touch controls and swipes work on the Canvas fallback in responsive layouts', async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3,
  })
  try {
    const page = await context.newPage()
    await page.addInitScript(() => {
      Object.defineProperty(Element.prototype, 'requestFullscreen', {
        value: () => Promise.reject(new DOMException('Fullscreen unavailable', 'NotAllowedError')),
      })
      const original = HTMLCanvasElement.prototype.getContext
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        value: function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
          if (type.startsWith('webgl')) return null
          return Reflect.apply(original, this, [type, ...args])
        },
      })
      Math.random = () => 118.5 / 252
    })
    await page.goto('http://127.0.0.1:4173/')
    const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
    expect(await noOverflow()).toBe(true)
    await page.getByRole('button', { name: 'Play Game' }).tap()
    await expect(page.getByRole('button', { name: 'Exit fullscreen' })).toBeVisible()
    await expect(page.locator('.fullscreen')).toBeVisible()
    expect(await page.evaluate(() => document.fullscreenElement)).toBeNull()
    const canvas = page.locator('.arena-canvas canvas').first()
    await expect(canvas).toBeVisible()
    expect(await canvas.evaluate((element: HTMLCanvasElement) => element.width / element.clientWidth)).toBeCloseTo(2.5, 2)
    await expect(page.locator('.webgl-canvas')).toBeHidden()
    await page.getByRole('button', { name: 'Move up' }).tap()
    const rect = await page.locator('.arena-canvas').boundingBox()
    if (!rect) throw Error('Missing arena bounds')
    const cdp = await context.newCDPSession(page)
    const touch = { x: Math.floor(rect.x + rect.width * 0.55), y: Math.floor(rect.y + rect.height * 0.55) }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touch.x + 64, y: touch.y }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await expect(page.locator('.run-score strong')).toHaveText('20')
    expect(await noOverflow()).toBe(true)
    await page.setViewportSize({ width: 844, height: 390 })
    await expect(page.getByRole('button', { name: 'Move left' })).toBeVisible()
    expect(await noOverflow()).toBe(true)
    await page.getByRole('button', { name: 'Leave run' }).tap()
    await expect(page.getByRole('heading', { name: 'SnakeMania 3D' })).toBeVisible()
    await expect(page.locator('.app')).not.toHaveClass(/fullscreen/)
  } finally {
    await context.close()
  }
})

test.describe('WebGL renderer', () => {
test.use({ deviceScaleFactor: 2 })
test('the antialiased canvas stays at display resolution through context recovery and legacy settings', async ({ page }) => {
  await page.goto('/')
  const canvas = page.locator('.webgl-canvas')
  await expect(canvas).toBeVisible()
  await canvas.dispatchEvent('webglcontextlost')
  await expect(canvas).toBeHidden()
  await expect(page.locator('.arena-canvas canvas').first()).toBeVisible()
  await canvas.dispatchEvent('webglcontextrestored')
  await expect(canvas).toBeVisible()
  const pixelRatio = () => canvas.evaluate((element: HTMLCanvasElement) => element.width / element.clientWidth)
  expect(await pixelRatio()).toBe(2)
  expect(await canvas.evaluate((element: HTMLCanvasElement) => element.getContext('webgl2')?.getContextAttributes()?.antialias)).toBe(true)
  await page.evaluate(() => {
    localStorage.setItem('snakemania-3d.v1', JSON.stringify({ version: 1, settings: { quality: 'Low' } }))
  })
  await page.reload()
  await expect(canvas).toBeVisible()
  expect(await pixelRatio()).toBe(2)
  await expect(page.getByRole('button', { name: 'Play Game' })).toBeVisible()
})
})
