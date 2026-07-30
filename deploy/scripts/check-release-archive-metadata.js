#!/usr/bin/env node

import fs from 'node:fs'
import zlib from 'node:zlib'

const archivePath = process.argv[2]
if (!archivePath) {
  process.stderr.write('usage: check-release-archive-metadata.js <artifact.tar.gz>\n')
  process.exit(2)
}

const prohibited = [
  'LIBARCHIVE.xattr',
  'SCHILY.xattr',
  'com.apple.provenance',
  'com.apple.macl',
]

let tar
try {
  tar = zlib.gunzipSync(fs.readFileSync(archivePath))
} catch {
  process.stderr.write('archive metadata scan could not read the gzip tar artifact\n')
  process.exit(2)
}

const blockSize = 512
let offset = 0
let foundEndMarker = false
while (offset + blockSize <= tar.length) {
  const header = tar.subarray(offset, offset + blockSize)
  if (header.every((byte) => byte === 0)) {
    foundEndMarker = true
    break
  }

  const sizeText = header.subarray(124, 136).toString('ascii').replace(/\0.*$/, '').trim()
  const size = sizeText ? Number.parseInt(sizeText, 8) : 0
  if (!Number.isSafeInteger(size) || size < 0) {
    process.stderr.write('archive metadata scan found an invalid tar entry size\n')
    process.exit(2)
  }

  const type = String.fromCharCode(header[156] || 0)
  const bodyStart = offset + blockSize
  const bodyEnd = bodyStart + size
  if (bodyEnd > tar.length) {
    process.stderr.write('archive metadata scan found a truncated tar entry\n')
    process.exit(2)
  }

  if (type === 'x' || type === 'g') {
    const paxBody = tar.subarray(bodyStart, bodyEnd).toString('latin1')
    if (prohibited.some((marker) => paxBody.includes(marker))) {
      process.stderr.write('archive contains prohibited macOS extended metadata\n')
      process.exit(1)
    }
  }

  offset = bodyStart + Math.ceil(size / blockSize) * blockSize
}

if (!foundEndMarker) {
  process.stderr.write('archive metadata scan found a tar stream without an end marker\n')
  process.exit(2)
}

process.stdout.write('ARCHIVE_EXTENDED_METADATA_SCAN=PASS\n')
