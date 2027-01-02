import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { markerKey, publishMarker, releaseMarker, snapshotMarker } from './qa-release.mjs';
import { verifyDeployment } from './smoke.mjs';

const deployment = 'b'.repeat(40);
const expected = releaseMarker(deployment);

test('only TEST publishes the deployment identity separate from the release artifact', () => {
  const calls = [];
  const aws = (args, input) => calls.push({ args, input });
  for (const stage of ['dev', 'prod', undefined]) publishMarker({ stage }, expected, aws);
  assert.equal(calls.length, 0);
  assert.throws(() => releaseMarker('not-a-commit'));
  publishMarker({ stage: 'tst', bucket: 'test-web' }, expected, aws);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].args.includes('s3://test-web/.well-known/qa-release.json'));
  assert.ok(calls[0].args.includes('no-store'));
  assert.deepEqual(JSON.parse(calls[0].input), {
    schema: 1, stage: 'testing',
    version: createHash('sha256').update('qa-v1:' + deployment).digest('hex'),
  });
});

test('snapshot rollback keeps the previously published marker when available', async () => {
  const frontend = await mkdtemp(path.join(os.tmpdir(), 'test-frontend-'));
  assert.equal(await snapshotMarker(frontend), undefined);
  const file = path.join(frontend, markerKey);
  await mkdir(path.dirname(file));
  await writeFile(file, expected);
  assert.equal(await snapshotMarker(frontend), expected);
  await writeFile(file, '{}');
  assert.equal(await snapshotMarker(frontend), undefined);
});

test('post-deploy smoke checks the exact uncached TEST marker and rejects stale or missing evidence', async () => {
  const baseUrl = 'https://test.example.test';
  const verify = (content, cache = 'no-store') => verifyDeployment({
    baseUrl, testDeployment: deployment,
    fetchImpl: async (url, options) => {
      if (url === baseUrl + '/' + markerKey) {
        assert.equal(options.redirect, 'error');
        assert.equal(options.credentials, 'omit');
        return new Response(content, {
          headers: { 'content-type': 'application/json', 'cache-control': cache },
        });
      }
      if (url.endsWith('/healthz')) return Response.json({
        status: 'ok', service: url.includes('/api/') ? 'despensalista-backend' : 'despensalista-frontend',
      });
      return new Response('<app-root></app-root><script src="main-code.js"></script>');
    },
  });
  await verify(expected);
  await assert.rejects(verify(releaseMarker('a'.repeat(40))), /marker/);
  await assert.rejects(verify(expected, 'public'), /marker/);
  await assert.rejects(verify('<html>'), /marker/);
});
