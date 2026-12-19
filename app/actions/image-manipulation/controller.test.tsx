import { expect } from 'remix/assert'
import { describe, it } from 'remix/test'

import { router } from '../../router.ts'
import { routes } from '../../routes.ts'
import { parseOptions } from './transform.ts'

const FIXTURE_PATH = 'test/fixtures/gradient-64x48.png'

function fixtureFile(): File {
  return new File([Bun.file(FIXTURE_PATH)], 'gradient.png', { type: 'image/png' })
}

/** Upscales the fixture so a full-quality JPEG is far larger than the limit. */
function jpegForm(maxKilobytes: string): FormData {
  let body = new FormData()
  body.set('image', fixtureFile())
  body.set('width', '1024')
  body.set('height', '768')
  body.set('fit', 'fill')
  body.set('format', 'jpeg')
  body.set('quality', '100')
  body.set('maxKilobytes', maxKilobytes)
  return body
}

describe('image manipulation route', () => {
  it('renders the empty manipulation page', async () => {
    let response = await router.fetch('http://localhost' + routes.imageManipulation.index.href())
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('Image Manipulation')
  })

  it('defaults the rotation select to 0', async () => {
    let response = await router.fetch('http://localhost' + routes.imageManipulation.index.href())
    let html = await response.text()
    expect(html).toContain('<option value="0" selected>0°</option>')
  })

  it('transforms an uploaded image', async () => {
    let body = new FormData()
    body.set('image', fixtureFile())
    body.set('width', '32')
    body.set('rotate', '90')
    body.set('format', 'webp')
    body.set('quality', '80')

    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('data:image/webp;base64,')
    expect(html).toContain('PNG')
    expect(html).toContain('WebP')
  })

  it('fits a JPEG under the size limit by lowering its quality', async () => {
    let body = jpegForm('20')

    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(200)
    let html = await response.text()
    let kilobytes = Number(html.match(/1024×768 · ([\d.]+) KB/)?.[1])
    expect(kilobytes).toBeLessThanOrEqual(20)
    expect(html).toContain('limit 20 KB')
    expect(html).not.toContain('No quality setting fits the limit')
  })

  it('says when no JPEG quality fits the size limit', async () => {
    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body: jpegForm('1'),
    })

    expect(response.status).toBe(200)
    expect(await response.text()).toContain('No quality setting fits the limit')
  })

  it('accepts a negative rotation', async () => {
    let body = new FormData()
    body.set('image', fixtureFile())
    body.set('rotate', '-90')
    body.set('format', 'png')

    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('48×64')
  })

  it('rejects a missing upload', async () => {
    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body: new FormData(),
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Choose an image')
  })

  it('rejects invalid transform options', async () => {
    let body = new FormData()
    body.set('image', fixtureFile())
    body.set('brightness', 'way too bright')

    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('brightness')
  })

  it('rejects height-only resize', async () => {
    let body = new FormData()
    body.set('image', fixtureFile())
    body.set('height', '24')

    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('width')
  })

  it('reports a decode failure without throwing', async () => {
    let body = new FormData()
    body.set('image', new File([new TextEncoder().encode('not an image')], 'fake.png'))

    let response = await router.fetch('http://localhost' + routes.imageManipulation.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Could not transform')
  })
})

describe('parseOptions', () => {
  it('applies defaults for empty forms', () => {
    let parsed = parseOptions(new FormData())
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.value.format).toBe('webp')
      expect(parsed.value.rotate).toBe(0)
      expect(parsed.value.width).toBeUndefined()
    }
  })

  it('clamps nothing but validates ranges', () => {
    let form = new FormData()
    form.set('quality', '0')
    expect(parseOptions(form).success).toBe(false)
  })
})
