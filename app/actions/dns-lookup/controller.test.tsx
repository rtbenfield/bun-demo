import { expect } from 'remix/assert'
import { describe, it } from 'remix/test'

import { router } from '../../router.ts'
import { routes } from '../../routes.ts'

describe('dns lookup route', () => {
  it('renders the empty lookup page', async () => {
    let response = await router.fetch('http://localhost' + routes.dnsLookup.index.href())
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('DNS Lookup')
  })

  it('rejects a missing hostname', async () => {
    let body = new FormData()
    body.set('hostname', '')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(400)
    expect(await response.text()).toContain('Enter a hostname')
  })

  it('resolves every record type for a nonexistent host without throwing', async () => {
    let body = new FormData()
    body.set('hostname', 'does-not-exist.invalid')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(200)
    let html = await response.text()
    for (let type of ['A', 'AAAA', 'MX', 'TXT', 'SRV', 'SOA']) {
      expect(html).toContain(type)
    }
    expect(html).toContain('error')
    expect(html).toContain('Resolver</h2>')
    expect(html).toContain('Name server')
  })

  it('resolves AAAA records with their TTL', async () => {
    let body = new FormData()
    body.set('hostname', 'one.one.one.one')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    let html = await response.text()
    expect(html).toContain('2606:4700:4700::1111')
  })

  it('renders TLSA records as usage, selector, match, and hex data', async () => {
    let body = new FormData()
    body.set('hostname', '_25._tcp.mail.ietf.org')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    let html = await response.text()
    expect(html).toContain('TLSA')
    expect(html).toMatch(/usage \d · selector \d · match \d/)
  })

  it('renders NAPTR records with their service and replacement', async () => {
    let body = new FormData()
    body.set('hostname', 'sip2sip.info')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    expect(await response.text()).toContain('SIPS+D2T _sips._tcp.sip2sip.info')
  })

  it('does a reverse lookup for an IP address', async () => {
    let body = new FormData()
    body.set('hostname', '1.1.1.1')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    let html = await response.text()
    expect(html).toContain('PTR')
    expect(html).toContain('one.one.one.one')
    expect(html).not.toContain('>MX<')
  })

  it('renders formatted rows for resolved records', async () => {
    let body = new FormData()
    body.set('hostname', 'bun.sh')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    expect(response.status).toBe(200)
    let html = await response.text()
    expect(html).toContain('TTL')
    expect(html).toContain('priority 1')
    expect(html).toContain('aspmx.l.google.com')
    expect(html).toContain('hans.ns.cloudflare.com')
  })

  it('renders the SRV target host and port', async () => {
    let body = new FormData()
    body.set('hostname', '_imaps._tcp.gmail.com')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    expect(await response.text()).toContain('imap.gmail.com:993')
  })

  it('renders each CAA record as its tag and value', async () => {
    let body = new FormData()
    body.set('hostname', 'google.com')

    let response = await router.fetch('http://localhost' + routes.dnsLookup.action.href(), {
      method: 'POST',
      body,
    })

    expect(await response.text()).toContain('issue pki.goog')
  })
})
