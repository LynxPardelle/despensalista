# TEST deployment verification

The TEST workflow publishes a short JSON marker at `/.well-known/qa-release.json`
after reconciling the frontend and checking the serving backend version. The
marker has schema 1, stage `testing` and a lowercase hexadecimal SHA-256
fingerprint of `qa-v1:` followed by the lowercase 40-character TEST merge
commit. The deployment smoke checks the exact value and no-store response.

The marker lives in the existing TEST bucket, outside the immutable dev release.
Dev and production never publish it. Automatic recovery restores the previous
snapshot and a manual rollback uses the verified deployment receipt. An older
snapshot may have no marker. Missing or inconsistent results require review.
This evidence identifies the deployed revision. It does not certify visible
behavior or a client decision.

Run `node --test .github/scripts/*.test.mjs` to check promotion, smoke and rollback.
