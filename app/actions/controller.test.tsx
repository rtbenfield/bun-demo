import os from 'node:os'

import { expect } from 'remix/assert'
import { describe, it } from 'remix/test'

import { router } from '../router.ts'
import { routes } from '../routes.ts'

describe('home route', () => {
  it('renders the Bun runtime version and revision in the footer', async () => {
    let response = await router.fetch('http://localhost' + routes.home.href())
    expect(response.status).toBe(200)

    let html = await response.text()
    expect(html).toContain('<footer')
    expect(html).toContain(Bun.version)
    expect(html).toContain(Bun.revision)
  })

  it('renders the host name in the footer', async () => {
    let response = await router.fetch('http://localhost' + routes.home.href())
    let html = await response.text()

    expect(html).toContain(`host ${os.hostname()}`)
  })

  it('renders the machine and usable CPU counts in the footer', async () => {
    let response = await router.fetch('http://localhost' + routes.home.href())
    let html = await response.text()

    expect(html).toContain(`${os.cpus().length} vCPU (${os.availableParallelism()} usable)`)
    expect(html).toMatch(/\d+\.\d GiB RAM \(\d+\.\d GiB usable\)/)
  })
})
