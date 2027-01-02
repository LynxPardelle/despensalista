import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export const markerKey = '.well-known/qa-release.json';

// TEST-only metadata, independent of the immutable artifact promoted from dev.
// Bind the deployed tst merge (the GitHub deployment), not its dev parent.
export function releaseMarker(sha) {
  if (typeof sha !== 'string' || !/^[a-f0-9]{40}$/i.test(sha)) {
    throw new Error('Invalid TEST deployment commit');
  }
  const version = createHash('sha256').update('qa-v1:' + sha.toLowerCase()).digest('hex');
  return JSON.stringify({ schema: 1, stage: 'testing', version });
}

export async function snapshotMarker(frontend) {
  try {
    const text = await readFile(path.join(frontend, markerKey), 'utf8');
    if (!/^\{"schema":1,"stage":"testing","version":"[a-f0-9]{64}"\}$/.test(text)) return;
    return text;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    // Snapshots taken before marker support have no identity to advertise.
  }
}

export function publishMarker(state, marker, aws) {
  if (state.stage !== 'tst' || !marker) return;
  aws([
    's3', 'cp', '-', `s3://${state.bucket}/${markerKey}`,
    '--content-type', 'application/json', '--cache-control', 'no-store', '--only-show-errors',
  ], marker);
}
