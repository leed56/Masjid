/**
 * Minimal ZIP builder (DEFLATE store-only, no compression).
 * Produces a valid .zip file readable by all ZIP tools.
 * No external dependencies.
 */

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  const table = crc32Table()
  for (let i = 0; i < data.length; i++) {
    crc = (crc >>> 8) ^ (table[(crc ^ (data[i] ?? 0)) & 0xff] ?? 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}

let _table: Uint32Array | null = null
function crc32Table(): Uint32Array {
  if (_table) return _table
  _table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let j = 0; j < 8; j++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    _table[i] = c
  }
  return _table
}

function u16le(n: number): Uint8Array {
  return new Uint8Array([n & 0xff, (n >> 8) & 0xff])
}
function u32le(n: number): Uint8Array {
  return new Uint8Array([n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff])
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0)
  const out   = new Uint8Array(total)
  let offset  = 0
  for (const a of arrays) { out.set(a, offset); offset += a.length }
  return out
}

interface ZipEntry {
  name:     string
  data:     Uint8Array
  crc:      number
  offset:   number
}

export function buildZip(files: { name: string; content: string }[]): Uint8Array {
  const enc     = new TextEncoder()
  const entries: ZipEntry[] = []
  const locals:  Uint8Array[] = []
  let   offset  = 0

  const DOS_DATE = 0           // no date (zero = 1980-01-01)
  const DOS_TIME = 0

  for (const file of files) {
    const data    = enc.encode(file.content)
    const nameBytes = enc.encode(file.name)
    const crc     = crc32(data)

    // Local file header
    const local = concat(
      new Uint8Array([0x50, 0x4b, 0x03, 0x04]),  // signature
      u16le(20),          // version needed
      u16le(0),           // general purpose flag
      u16le(0),           // compression: STORE
      u16le(DOS_TIME),
      u16le(DOS_DATE),
      u32le(crc),
      u32le(data.length), // compressed size = uncompressed (store)
      u32le(data.length),
      u16le(nameBytes.length),
      u16le(0),           // extra field length
      nameBytes,
      data,
    )

    entries.push({ name: file.name, data, crc, offset })
    locals.push(local)
    offset += local.length
  }

  // Central directory
  const enc2         = new TextEncoder()
  const centralParts: Uint8Array[] = []
  let   centralStart = offset

  for (const entry of entries) {
    const nameBytes = enc2.encode(entry.name)
    centralParts.push(concat(
      new Uint8Array([0x50, 0x4b, 0x01, 0x02]),  // signature
      u16le(20),          // version made by
      u16le(20),          // version needed
      u16le(0),           // flags
      u16le(0),           // compression: STORE
      u16le(DOS_TIME),
      u16le(DOS_DATE),
      u32le(entry.crc),
      u32le(entry.data.length),
      u32le(entry.data.length),
      u16le(nameBytes.length),
      u16le(0),           // extra
      u16le(0),           // comment
      u16le(0),           // disk start
      u16le(0),           // internal attr
      u32le(0),           // external attr
      u32le(entry.offset),
      nameBytes,
    ))
  }

  const central     = concat(...centralParts)
  const centralSize = central.length

  // End of central directory record
  const eocd = concat(
    new Uint8Array([0x50, 0x4b, 0x05, 0x06]),  // signature
    u16le(0),                   // disk number
    u16le(0),                   // disk with central dir
    u16le(entries.length),      // entries on this disk
    u16le(entries.length),      // total entries
    u32le(centralSize),
    u32le(centralStart),
    u16le(0),                   // comment length
  )

  return concat(...locals, central, eocd)
}
