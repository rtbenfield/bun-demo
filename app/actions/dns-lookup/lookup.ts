import { isIP } from 'node:net'

export const RECORD_TYPES = ['a', 'aaaa', 'cname', 'mx', 'ns', 'txt', 'srv', 'soa', 'caa', 'naptr', 'tlsa', 'ptr'] as const

export type RecordType = (typeof RECORD_TYPES)[number]

export interface RecordEntry {
  main: string
  detail?: string
}

export interface LookupResult {
  type: RecordType
  records?: RecordEntry[]
  error?: string
}

type RecordFetcher = (hostname: string) => Promise<RecordEntry[]>

type CaaRecord = Bun.dns.Records['CAA'][number]

/** A CAA record carries its value under the property named by its tag. */
const CAA_TAGS = ['issue', 'issuewild', 'iodef', 'contactemail', 'contactphone'] as const satisfies readonly (keyof CaaRecord)[]

let dns = Bun.dns

function addresses(records: { address: string; ttl?: number }[]): RecordEntry[] {
  return records.map((record) => ({
    main: record.address,
    detail: record.ttl == null ? undefined : `TTL ${record.ttl}`,
  }))
}

function names(records: string[]): RecordEntry[] {
  return records.map((record) => ({ main: record }))
}

const FETCHERS: Record<RecordType, RecordFetcher> = {
  a: async (hostname) => addresses(await dns.resolve(hostname, 'A')),
  aaaa: async (hostname) => addresses(await dns.resolve(hostname, 'AAAA')),
  cname: async (hostname) => names(await dns.resolveCname(hostname)),
  mx: async (hostname) =>
    (await dns.resolveMx(hostname))
      .sort((a, b) => a.priority - b.priority)
      .map((record) => ({
        main: record.exchange,
        detail: `priority ${record.priority}`,
      })),
  ns: async (hostname) => names(await dns.resolveNs(hostname)),
  txt: async (hostname) =>
    (await dns.resolveTxt(hostname)).map((chunks) => ({ main: chunks.join('') })),
  srv: async (hostname) =>
    (await dns.resolveSrv(hostname)).map((record) => ({
      main: `${record.name}:${record.port}`,
      detail: `priority ${record.priority} · weight ${record.weight}`,
    })),
  soa: async (hostname) => {
    let record = await dns.resolveSoa(hostname)
    return [
      {
        main: record.nsname,
        detail: `serial ${record.serial} · hostmaster ${record.hostmaster}`,
      },
    ]
  },
  caa: async (hostname) => (await dns.resolveCaa(hostname)).map(describeCaa),
  naptr: async (hostname) =>
    (await dns.resolveNaptr(hostname))
      .sort((a, b) => a.order - b.order || a.preference - b.preference)
      .map((record) => ({
        main: [record.service, record.regexp, record.replacement].filter(Boolean).join(' '),
        detail: `order ${record.order} · preference ${record.preference} · flags ${record.flags || '-'}`,
      })),
  tlsa: async (hostname) =>
    (await dns.resolveTlsa(hostname)).map((record) => ({
      main: Buffer.from(record.data).toString('hex'),
      detail: `usage ${record.certUsage} · selector ${record.selector} · match ${record.match}`,
    })),
  ptr: async (hostname) => names(await dns.resolvePtr(hostname)),
}

function describeCaa(record: CaaRecord): RecordEntry {
  let tag = CAA_TAGS.find((candidate) => record[candidate] != null)
  return {
    main: tag ? `${tag} ${record[tag]}` : JSON.stringify(record),
    detail: `critical ${record.critical}`,
  }
}

export async function lookupRecord(type: RecordType, hostname: string): Promise<LookupResult> {
  try {
    return { type, records: await FETCHERS[type](hostname) }
  } catch (error) {
    return { type, error: error instanceof Error ? error.message : String(error) }
  }
}

/**
 * Resolves every record type for a host name.
 * An IP address has no forward records, so it gets a reverse (PTR) lookup only.
 */
export async function lookupAll(name: string): Promise<LookupResult[]> {
  if (isIP(name)) return [await reverseLookup(name)]
  return Promise.all(RECORD_TYPES.map((type) => lookupRecord(type, name)))
}

async function reverseLookup(ip: string): Promise<LookupResult> {
  try {
    return { type: 'ptr', records: names(await dns.reverse(ip)) }
  } catch (error) {
    return { type: 'ptr', error: error instanceof Error ? error.message : String(error) }
  }
}

/** Describes the name servers that answer the lookups and the lookup cache. */
export function resolverStats(): RecordEntry[] {
  let stats = Bun.dns.getCacheStats()
  return [
    ...Bun.dns.getServers().map((server) => ({ main: 'Name server', detail: server })),
    { main: 'Entries', detail: String(stats.size) },
    { main: 'Completed lookups served from cache', detail: String(stats.cacheHitsCompleted) },
    { main: 'In-flight lookups served from cache', detail: String(stats.cacheHitsInflight) },
    { main: 'Cache misses', detail: String(stats.cacheMisses) },
    { main: 'Cache errors', detail: String(stats.errors) },
  ]
}
