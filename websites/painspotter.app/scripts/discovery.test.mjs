import test from 'node:test';
import assert from 'node:assert/strict';
import { organization } from '../public/daily/settings/plan.js';
import { metadataClient } from '../src/discovery.js';

const row = { full_name: 'Group/Tool', has_issues: true, private: false, visibility: 'public' };

test('only plain organization names or exact GitHub organization URLs are accepted', () => {
  for (const name of ['Group', ' https://github.com/Group/ ', 'https://github.com/orgs/Group']) {
    assert.equal(organization(name), 'Group');
  }
  for (const name of ['', 'a/b', 'a--b', 'a%2fb', '-foo', 'foo-', 'https://github.com/Group?x',
    'https://github.com.evil.example/orgs/Group', 'https://github.com@other.example/Group', 'a'.repeat(40), null]) {
    assert.equal(organization(name), '');
  }
});

test('public organization discovery uses fixed page URLs, filters unsupported entries and deduplicates', async () => {
  let calls = 0;
  const client = metadataClient({}, async (url, opts) => {
    assert.equal(opts.redirect, 'manual');
    assert.equal(opts.credentials, 'omit');
    assert.equal(new Headers(opts.headers).has('Authorization'), false);
    assert.equal(url, 'https://api.github.com/orgs/Group/repos?type=public&sort=created&direction=asc&per_page=100&page=' + (++calls));
    const page = calls === 1 ? Array(100).fill(row) : [
      row, { ...row, full_name: 'group/tool' }, { ...row, full_name: 'Another/Tool' },
      { ...row, full_name: 'Group/Hidden', private: true }, { ...row, full_name: 'Group/Team', visibility: 'internal' },
      { ...row, full_name: 'Group/NoIssue', has_issues: false }, { ...row, full_name: 'Group/X', disabled: true },
      { ...row, full_name: 'Group/Tool#hash' }, { ...row, full_name: 'Group/New' }, {}, null,
    ];
    return Response.json(page, { headers: { Link: '<https://other.invalid/>; rel="next"' } });
  });
  assert.deepEqual(await client.discover('Group', 1), { names: ['Group/Tool'], more: true });
  assert.deepEqual(await client.discover('Group', 2), { names: ['group/tool', 'Group/New'], more: false });
  await assert.rejects(client.discover('invalid/id', 1));
  await assert.rejects(client.discover('Group', 0));
  assert.equal(calls, 2);
});

test('optional GitHub App signs a scoped metadata request, rejects excess permissions and never follows redirects', async () => {
  const keys = await crypto.subtle.generateKey({
    name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256',
  }, true, ['sign', 'verify']);
  const pk = await crypto.subtle.exportKey('pkcs8', keys.privateKey);
  const env = {
    GITHUB_APP_ID: 'testclient', GITHUB_INSTALLATION_ID: '42',
    GITHUB_PRIVATE_KEY: '-----BEGIN PRIVATE KEY-----\n' + Buffer.from(pk).toString('base64') + '\n-----END PRIVATE KEY-----',
  };
  let minted = 0;
  let metadata = 0;
  const send = async (url, opts) => {
    assert.equal(opts.redirect, 'manual');
    if (url === 'https://api.github.com/app/installations/42/access_tokens') {
      minted++;
      assert.equal(opts.method, 'POST');
      const [head, body, signature] = opts.headers.Authorization.slice(7).split('.');
      const claims = JSON.parse(Buffer.from(body, 'base64url'));
      assert.equal(claims.iss, env.GITHUB_APP_ID);
      assert.equal(claims.exp - claims.iat, 600);
      assert.equal(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', keys.publicKey,
        Buffer.from(signature, 'base64url'), new TextEncoder().encode(head + '.' + body)), true);
      assert.deepEqual(JSON.parse(opts.body), { permissions: { metadata: 'read' } });
      return Response.json({
        token: 'test-only', permissions: minted === 1 ? { metadata: 'read' } : { metadata: 'read', issues: 'write' },
        expires_at: new Date(Date.now() + 600000),
      });
    }
    metadata++;
    assert.equal(opts.headers.Authorization, 'Bearer test-only');
    if (url === 'https://api.github.com/orgs/Group') return Response.json({ login: 'Group' });
    if (url === 'https://api.github.com/repos/Group/Tool') return Response.json(row);
    return Response.redirect('https://other.invalid/');
  };
  const client = metadataClient(env, send);
  assert.equal(await client.organization('Group'), 'Group');
  assert.equal(await client.repository('Group/Tool'), 'Group/Tool');
  await assert.rejects(client.discover('Group', 1));
  assert.equal(await client.repository('Group/Tool/issues'), null);
  assert.equal(minted, 1);
  await assert.rejects(metadataClient(env, send).organization('Group'), /Invalid GitHub App/);
  await assert.rejects(metadataClient({ GITHUB_APP_ID: 'partial' }, send).organization('Group'));
  assert.equal(minted, 2);
  assert.equal(metadata, 3);
});
