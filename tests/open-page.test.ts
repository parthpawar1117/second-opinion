import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { isPublicAddress, openPage } from '../src/core/open-page'

const article = `<title>Report</title><p>${'India recorded 1,84,769 road deaths in 2025. '.repeat(8)}</p>`
let server: Server
let base: string

beforeAll(async () => {
  server = createServer((req, res) => {
    const html = (status: number, body: string) => res.writeHead(status, { 'content-type': 'text/html; charset=utf-8' }).end(body)
    const to = (location: string) => res.writeHead(302, { location }).end()
    switch (req.url) {
      case '/ok': return html(200, article)
      case '/moved': return to('/ok')
      case '/loop': return to('/loop')
      case '/to-metadata': return to('http://169.254.169.254/latest/meta-data')
      case '/to-file': return to('file:///etc/passwd')
      case '/403': return html(403, 'Forbidden')
      case '/404': return html(404, 'Gone')
      case '/500': return html(500, 'Oops')
      case '/challenge': return html(200, '<title>Just a moment...</title><p>Verify you are human by completing the action below. This may take a few seconds. Enable JavaScript and cookies to continue.</p>')
      case '/interrupted': return html(200, '<title>Pardon Our Interruption</title><p>As you were browsing something about your browser made us think you were a bot. There are a few reasons this might happen, such as moving through this website with super-human speed.</p>')
      case '/about-captcha': return html(200, `<p>${'A captcha is a test. '.repeat(120)}</p>`)
      case '/empty': return html(200, '<div id="root"></div>')
      case '/image': return res.writeHead(200, { 'content-type': 'image/png' }).end('x')
      case '/big': return html(200, 'x'.repeat(60_000))
      case '/slow': return void 0
      case '/latin': return res.writeHead(200, { 'content-type': 'text/html; charset=iso-8859-1' }).end(Buffer.from(`<p>${'caf\u00e9 '.repeat(60)}</p>`, 'latin1'))
      default: return html(404, '')
    }
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
afterAll(() => { server.closeAllConnections(); server.close() })

const open = (path: string, more = {}) =>
  openPage(base + path, { allowAddress: (ip) => ip === '127.0.0.1', allowPort: () => true, timeoutMs: 1500, ...more })

describe('openPage', () => {
  it('opens a page', async () => {
    const r = await open('/ok')
    expect(r.status).toBe('ok')
    expect(r.page?.title).toBe('Report')
  })
  it('follows a redirect and says where it ended', async () => {
    const r = await open('/moved')
    expect(r.status).toBe('ok')
    expect(r.finalUrl).toBe(`${base}/ok`)
  })
  it('uses the character set the page declares', async () => {
    expect((await open('/latin')).page?.blocks[0]?.text).toContain('café')
  })
  it.each([
    ['/403', 'blocked'], ['/challenge', 'blocked'], ['/404', 'not-found'], ['/500', 'failed'],
    ['/403', 'blocked'], ['/interrupted', 'blocked'], ['/404', 'not-found'], ['/500', 'failed'],
    ['/empty', 'empty'], ['/image', 'unsupported'], ['/loop', 'failed'],
    ['/to-metadata', 'unsafe'], ['/to-file', 'unsafe'],
  ])('reports %s as %s', async (path, status) => {
    const r = await open(path)
    expect(r.status).toBe(status)
    expect(r.page).toBeNull()
  })
  it('does not mistake an article about captchas for a block page', async () => {
    expect((await open('/about-captcha')).status).toBe('ok')
  })
  it('stops at the size limit', async () => {
    expect((await open('/big', { maxBytes: 10_000 })).status).toBe('too-large')
  })
  it('stops at the time limit', async () => {
    expect((await open('/slow', { timeoutMs: 200 })).status).toBe('timeout')
  })
})

describe('openPage safety with the real rules', () => {
  it.each([
    'http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'http://2130706433/', 'http://10.0.0.1/',
    'http://192.168.1.1/', 'http://169.254.169.254/', 'http://[::ffff:127.0.0.1]/',
    'http://example.com:22/', 'http://user:pass@example.com/', 'ftp://example.com/', 'nonsense',
  ])('refuses %s', async (url) => {
    expect((await openPage(url, { timeoutMs: 3000 })).status).toBe('unsafe')
  })
  it('knows public from private addresses', () => {
    expect(isPublicAddress('8.8.8.8')).toBe(true)
    expect(isPublicAddress('2606:4700:4700::1111')).toBe(true)
    for (const ip of ['0.0.0.0', '100.64.0.1', '172.16.0.1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1', '64:ff9b::7f00:1']) expect(isPublicAddress(ip)).toBe(false)
  })
})
