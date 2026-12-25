// Process-local, loopback-only SDK transport. Exercise the real application
// read/delete functions without accepting an endpoint or credentials from CI.
import { S3Client } from '@aws-sdk/client-s3'
import { strict as assert } from 'node:assert'
import { readR2Media, deleteR2Media, ConsumerMediaNotFound } from '../../src/lib/consumer-r2-media'

async function run() {
  const [port, id, pixels] = process.argv.slice(2)
  assert.match(port, /^\d{1,5}$/)
  assert.match(id, /^[a-f0-9-]{36}$/)
  process.env.CONSUMER_MEDIA_R2_ACCOUNT_ID = '0'.repeat(32)
  process.env.CONSUMER_MEDIA_R2_ACCESS_KEY_ID = 'local'
  process.env.CONSUMER_MEDIA_R2_SECRET_ACCESS_KEY = 'fixture-only'
  process.env.CONSUMER_MEDIA_R2_BUCKET = 'local-test-only'
  const local = new S3Client({ region: 'auto', endpoint: 'http://127.0.0.1:' + port,
    forcePathStyle: true, maxAttempts: 1, requestChecksumCalculation: 'WHEN_REQUIRED',
    responseChecksumValidation: 'WHEN_REQUIRED',
    credentials: { accessKeyId: 'local', secretAccessKey: 'fixture-only' } })
  const send = S3Client.prototype.send
  // Only redirect the endpoint. Use SDK serialization, streams and errors.
  S3Client.prototype.send = send.bind(local)
  const ref = 'r2:face-analysis/' + id
  try {
    const image = await readR2Media(ref, 'face')
    assert.equal(image.contentType, 'image/png')
    assert.equal(Buffer.from(image.bytes).toString('base64'), pixels)
    await assert.rejects(deleteR2Media(ref), { name: 'ServiceUnavailable' })
    await deleteR2Media(ref)
    await assert.rejects(readR2Media(ref, 'face'), ConsumerMediaNotFound)
  } finally {
    S3Client.prototype.send = send
    local.destroy()
  }
}

run().catch(() => { console.error('Local R2 to S3 contract failed'); process.exitCode = 1 })
