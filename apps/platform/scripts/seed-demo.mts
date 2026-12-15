import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { getPayload, type CollectionSlug, type Where } from 'payload';
import config from '../payload.config.ts';
import { auth, authPool } from '../src/lib/auth/server.ts';
import { provisionTree, createTreeServiceToken } from '../src/lib/gramps/provisioning.ts';
import { openTreeCredential, sealTreeCredential } from '../src/lib/gramps/credentials.ts';
import {
  serviceAccessToken,
  parseTreeServiceCredentials,
} from '../src/lib/gramps/service-login.ts';
import { grampsRequest } from '../src/lib/gramps/client.ts';
import { makeDemoAssets } from './demo/assets.mts';
import { demoRecords, demoHandle, regions } from './demo/data.mts';

if (
  process.env.NODE_ENV === 'production' ||
  !['localhost', '127.0.0.1'].includes(new URL(process.env.APP_URL || '').hostname)
)
  throw new Error('Demo seeding is restricted to the local development application.');
const directory = resolve('.cache/demo');
await mkdir(directory, { recursive: true });
const credentialPath = resolve(directory, 'credentials.json');
type Journal = {
  password: string;
  trees: Record<string, { grampsTreeId: string; credentials: string; syncToken: string }>;
  media: Record<string, string>;
  users: Record<string, string>;
  report?: unknown;
  backupTask?: string;
  setupVersion?: number;
};
const journal: Journal = existsSync(credentialPath)
  ? JSON.parse(await readFile(credentialPath, 'utf8'))
  : { password: `Demo-${randomBytes(18).toString('base64url')}!`, trees: {}, media: {}, users: {} };
const saveJournal = () =>
  writeFile(credentialPath, JSON.stringify(journal, null, 2), { mode: 0o600 });
await saveJournal();
const lock = await authPool.connect();
const locked = await lock.query<{ locked: boolean }>(
  "SELECT pg_try_advisory_lock(hashtext('genealogy-demo-seed-v1')) AS locked",
);
if (!locked.rows[0].locked) {
  lock.release();
  await authPool.end();
  throw new Error('Another demo seed is already running.');
}
const payload = await getPayload({ config });
const context = await auth.$context;
const assets = await makeDemoAssets(resolve(directory, 'assets'));
const report: Record<string, unknown> = {
  namespace: 'genealogy-demo-v1',
  fictional: true,
  assets: assets.length,
  accounts: [],
  trees: [],
  coverage: [],
};
const richText = (text: string) => ({
  root: {
    type: 'root',
    format: '',
    indent: 0,
    version: 1,
    direction: 'ltr',
    children: text.split('\n').map((line) => ({
      type: 'paragraph',
      format: '',
      indent: 0,
      version: 1,
      direction: 'ltr',
      children: [
        { type: 'text', text: line, format: 0, detail: 0, mode: 'normal', style: '', version: 1 },
      ],
    })),
  },
});
async function ensure(collection: CollectionSlug, where: Where, data: Record<string, unknown>) {
  if (['blog-posts', 'legal-documents', 'pages'].includes(collection) && !data.seo)
    data = {
      ...data,
      seo: {
        title: String(data.title || 'Demo archive'),
        description: String(
          data.excerpt || 'Fictional local demonstration content for the genealogy platform.',
        ),
      },
    };
  const found = await payload.find({ collection, where, limit: 1, overrideAccess: true });
  return found.docs[0] || payload.create({ collection, data, overrideAccess: true });
}
const accounts = [
  ['owner', 'Demo Archive Owner', 'active'],
  ['administrator', 'Demo Tree Administrator', 'active'],
  ['editor', 'Demo Editor', 'active'],
  ['contributor', 'Demo Contributor', 'active'],
  ['viewer', 'Demo Viewer', 'active'],
  ['empty', 'Demo New Account', 'trialing'],
  ['limit', 'Demo At Tree Limit', 'active'],
  ['canceling', 'Demo Canceling Plan', 'canceling'],
  ['canceled', 'Demo Canceled Plan', 'canceled'],
  ['suspended', 'Demo Suspended Account', 'active'],
  ['unverified', 'Demo Unverified Account', 'trialing'],
] as const;
try {
  console.log('Preparing fictional local demo accounts and product states...');
  for (const [key, name, state] of accounts) {
    const email = `${key}@demo.genealogy.invalid`;
    let user = (await context.internalAdapter.findUserByEmail(email))?.user;
    if (user && !user.name.startsWith('Demo '))
      throw new Error(`Reserved demo email already belongs to a non-demo account: ${email}`);
    if (!user) {
      user = await context.internalAdapter.createUser(
        {
          email,
          name,
          emailVerified: key !== 'unverified',
        },
        { method: 'email-password' },
      );
      await context.internalAdapter.linkAccount({
        userId: user.id,
        providerId: 'credential',
        accountId: user.id,
        password: await context.password.hash(journal.password),
      });
    }
    journal.users[key] = user.id;
    await saveJournal();
    const plans = await payload.find({
      collection: 'plans',
      where: { slug: { equals: key === 'limit' || key === 'empty' ? 'roots' : 'heritage' } },
      limit: 1,
      overrideAccess: true,
    });
    if (!plans.docs[0])
      throw new Error('Run cms:seed before demo:seed to create the plan catalog.');
    await ensure(
      'subscriptions',
      {
        and: [{ productUserId: { equals: user.id } }, { provider: { equals: 'demo-no-payments' } }],
      },
      {
        productUserId: user.id,
        plan: plans.docs[0].id,
        billingPeriod: key === 'owner' ? 'annual' : 'monthly',
        status: state,
        provider: 'demo-no-payments',
        providerSubscriptionId: `demo-${key}`,
      },
    );
    await ensure(
      'notification-preferences',
      { userId: { equals: user.id } },
      {
        userId: user.id,
        productUpdates: key !== 'viewer',
        subscriptionUpdates: true,
        importCompletion: false,
      },
    );
    if (key === 'suspended')
      await ensure(
        'product-access',
        { userId: { equals: user.id } },
        {
          userId: user.id,
          status: 'suspended',
          reason: 'Fictional demo account-suspension state.',
        },
      );
    (report.accounts as unknown[]).push({
      key,
      email,
      status: state,
      emailVerified: key !== 'unverified',
    });
  }
  const adminEmail = 'admin@demo.genealogy.invalid';
  await ensure(
    'users',
    { email: { equals: adminEmail } },
    {
      email: adminEmail,
      password: journal.password,
      role: 'superadmin',
      displayName: 'Demo CMS Administrator',
      accountStatus: 'active',
    },
  );
  await ensure(
    'users',
    { email: { equals: 'operator@demo.genealogy.invalid' } },
    {
      email: 'operator@demo.genealogy.invalid',
      password: journal.password,
      role: 'operator',
      displayName: 'Demo Restricted CMS Operator',
      accountStatus: 'active',
    },
  );
  const treeSpecs = [
    ['heritage', '[DEMO] Rao & Sen - Generations', 'owner', 'active', true],
    ['empty-tree', '[DEMO] A New Beginning', 'owner', 'active', false],
    ['archived', '[DEMO] Archived Research', 'owner', 'archived', false],
    ['suspended-tree', '[DEMO] Suspended Workspace', 'owner', 'suspended', false],
    ['at-limit', '[DEMO] One Tree Plan', 'limit', 'active', false],
    ['canceling-tree', '[DEMO] Family Letters', 'canceling', 'active', false],
  ] as const;
  for (const [key, name, owner, status, populated] of treeSpecs) {
    const slug = `demo-${key}`;
    let organization = await context.adapter.findOne<{ id: string }>({
      model: 'organization',
      where: [{ field: 'slug', value: slug }],
    });
    if (!organization)
      organization = await context.adapter.create({
        model: 'organization',
        data: { name, slug, createdAt: new Date() },
      });
    if (!organization) throw new Error('Demo organization creation failed.');
    const roles =
      key === 'heritage'
        ? [
            [owner, 'owner'],
            ['administrator', 'admin'],
            ['editor', 'editor'],
            ['contributor', 'contributor'],
            ['viewer', 'viewer'],
          ]
        : [[owner, 'owner']];
    for (const [account, role] of roles) {
      const existing = await context.adapter.findOne({
        model: 'member',
        where: [
          { field: 'organizationId', value: organization.id },
          { field: 'userId', value: journal.users[account] },
        ],
      });
      if (!existing)
        await context.adapter.create({
          model: 'member',
          data: {
            organizationId: organization.id,
            userId: journal.users[account],
            role,
            createdAt: new Date(),
          },
        });
    }
    const result = await payload.find({
      collection: 'family-trees',
      where: { slug: { equals: slug } },
      limit: 1,
      overrideAccess: true,
    });
    let tree = result.docs[0];
    if (!tree) {
      console.log(`Provisioning ${name}...`);
      if (!journal.trees[key]) {
        const rootToken = await serviceAccessToken({
          username: process.env.GRAMPS_SERVICE_USERNAME!,
          password: process.env.GRAMPS_SERVICE_PASSWORD!,
        });
        const nativeTrees = await grampsRequest<Array<{ id: string; name: string }>>(
          '/api/trees/',
          rootToken,
        );
        const matches = nativeTrees.filter((native) => native.name === name);
        if (matches.length > 1)
          throw new Error(
            'Multiple unfinished demo trees have the same name; refusing ambiguous recovery.',
          );
        const recovered = matches[0] ? await createTreeServiceToken(matches[0].id) : undefined;
        const provisioned = recovered
          ? {
              grampsTreeId: matches[0].id,
              grampsSyncToken: recovered.syncToken,
              grampsServiceCredentials: recovered.credentials,
            }
          : await provisionTree({
              name,
              ownerUserId: journal.users[owner],
              organizationId: organization.id,
            });
        journal.trees[key] = {
          grampsTreeId: provisioned.grampsTreeId,
          credentials: sealTreeCredential(JSON.stringify(provisioned.grampsServiceCredentials)),
          syncToken: sealTreeCredential(provisioned.grampsSyncToken),
        };
        await saveJournal();
      }
      const saved = journal.trees[key];
      tree = await payload.create({
        collection: 'family-trees',
        overrideAccess: true,
        data: {
          name,
          slug,
          organizationId: organization.id,
          ownerUserId: journal.users[owner],
          status,
          grampsTreeId: saved.grampsTreeId,
          grampsServiceCredentials: saved.credentials,
          grampsSyncToken: saved.syncToken,
          ...(populated ? { limitOverrides: { collaborators: 6 } } : {}),
          // The populated demo tree is shared and featured so the homepage showcase has content.
          ...(populated
            ? {
                publicListing: {
                  listed: true,
                  featured: true,
                  featuredOrder: 1,
                  tagline: 'Saraswat Brahmin families of coastal Karnataka, seven generations',
                },
              }
            : {}),
        },
      });
    }
    const treeReport: Record<string, unknown> = {
      id: String(tree.id),
      name,
      status,
      path: `/app/tree/${tree.id}/tree`,
    };
    (report.trees as unknown[]).push(treeReport);
    if (!populated) continue;
    const credentials = parseTreeServiceCredentials(
      openTreeCredential(String(tree.grampsServiceCredentials)),
    );
    const token = await serviceAccessToken(credentials.owner);
    const media = await grampsRequest<Array<{ handle: string; desc?: string; checksum?: string }>>(
      '/api/media/',
      token,
    );
    const mediaHandles: string[] = [];
    for (const [assetIndex, asset] of assets.entries()) {
      const marker = `DEMO/v1/${asset.key}`;
      const mediaId = `DEMO-M${assetIndex + 1}`;
      const bytes = await readFile(asset.path);
      const checksums = ['md5', 'sha256'].map((algorithm) =>
        createHash(algorithm).update(bytes).digest('hex'),
      );
      let handle =
        media.find((item) => item.desc === marker || checksums.includes(item.checksum || ''))
          ?.handle || journal.media[asset.key];
      if (!handle) {
        const created = await grampsRequest<{ handle: string }>('/api/media/', token, {
          method: 'POST',
          body: new Uint8Array(bytes),
          headers: { 'Content-Type': asset.mime },
        });
        handle = created.handle;
        journal.media[asset.key] = handle;
        await saveJournal();
      }
      let object = await grampsRequest<Record<string, unknown>>(`/api/media/${handle}/`, token);
      if (
        process.env.DEMO_REFRESH_ASSETS === '1' &&
        String(object.gramps_id || '').startsWith('DEMO-M') &&
        !checksums.includes(String(object.checksum || ''))
      ) {
        await grampsRequest(`/api/media/${handle}/file`, token, {
          method: 'PUT',
          body: new Uint8Array(bytes),
          headers: { 'Content-Type': asset.mime },
        });
        object = await grampsRequest<Record<string, unknown>>(`/api/media/${handle}/`, token);
      }
      if (object.gramps_id !== mediaId || object.desc === marker) {
        await grampsRequest(`/api/media/${handle}/`, token, {
          method: 'PUT',
          body: JSON.stringify({
            ...object,
            gramps_id: mediaId,
            desc: `[DEMO] ${asset.description}`,
            private: ['portrait-21', 'portrait-24'].includes(asset.key),
          }),
        });
      }
      mediaHandles.push(handle);
    }
    const objects = demoRecords(mediaHandles);
    const endpoints: Record<string, string> = {
      Place: 'places',
      Tag: 'tags',
      Source: 'sources',
      Citation: 'citations',
      Note: 'notes',
      Event: 'events',
      Person: 'people',
      Family: 'families',
    };
    const counts: Record<string, number> = {};
    for (const [kind, endpoint] of Object.entries(endpoints)) {
      const existing = await grampsRequest<Array<{ handle: string }>>(
        `/api/${endpoint}/?keys=handle`,
        token,
      );
      const handles = new Set(existing.map((item) => item.handle));
      const all = objects.filter((item) => item._class === kind);
      const missing = all.filter((item) => !handles.has(String(item.handle)));
      if (missing.length) {
        console.log(`Adding ${missing.length} demo ${endpoint}...`);
        await grampsRequest('/api/objects/', token, {
          method: 'POST',
          body: JSON.stringify(missing),
        });
      }
      counts[endpoint] = all.length;
    }
    treeReport.counts = {
      ...counts,
      media: (await grampsRequest<unknown[]>('/api/media/?keys=handle', token)).length,
    };
    // The bulk-create API accepts caller-supplied reference indices; existing
    // first-run fixtures may lack them. Let Gramps' normal person-update path
    // derive the indices rather than implementing the domain rule here.
    for (let index = 0; index < 70; index++) {
      const personHandle = demoHandle(`person-${index}`);
      const person = await grampsRequest<Record<string, unknown>>(
        `/api/people/${personHandle}`,
        token,
      );
      if (
        (journal.setupVersion || 0) < 3 &&
        person.birth_ref_index === -1 &&
        String(person.gramps_id || '').startsWith('DEMO-I')
      )
        await grampsRequest(`/api/people/${personHandle}`, token, {
          method: 'PUT',
          body: JSON.stringify(person),
        });
    }
    treeReport.focusPerson = demoHandle('person-0');
    treeReport.profilePath = `/app/tree/${tree.id}/people/${demoHandle('person-0')}`;
    if ((journal.setupVersion || 0) < 4 && tree.limitOverrides?.collaborators === 4)
      await payload.update({
        collection: 'family-trees',
        id: tree.id,
        overrideAccess: true,
        data: { limitOverrides: { ...tree.limitOverrides, collaborators: 6 } },
      });
    let backups = await grampsRequest<Array<{ id: string }>>('/api/backups/', token);
    if (!backups.length && !journal.backupTask) {
      const backup = await grampsRequest<{ task?: { id: string } }>('/api/backups/', token, {
        method: 'POST',
      });
      if (backup.task?.id) {
        journal.backupTask = backup.task.id;
        await saveJournal();
      }
    }
    if (journal.backupTask && !backups.length) {
      for (let attempt = 0; attempt < 45; attempt++) {
        const task = await grampsRequest<{ state?: string; status?: string }>(
          `/api/tasks/${journal.backupTask}`,
          token,
        );
        if (task.state === 'SUCCESS') break;
        if (
          ['FAILURE', 'REVOKED'].includes(task.state || '') ||
          ['failed', 'lost'].includes(task.status || '')
        )
          throw new Error('Demo backup creation failed; inspect the native task before retrying.');
        await new Promise((done) => setTimeout(done, 2000));
      }
      backups = await grampsRequest<Array<{ id: string }>>('/api/backups/', token);
    }
    treeReport.backups = backups.length;
    for (const [index, state] of [
      'pending',
      'accepted',
      'rejected',
      'canceled',
      'pending',
    ].entries()) {
      const invitationEmail = `${index === 0 ? 'empty' : `invite-${index}`}@demo.genealogy.invalid`;
      const existing = await context.adapter.findOne({
        model: 'invitation',
        where: [
          { field: 'organizationId', value: organization.id },
          { field: 'email', value: invitationEmail },
        ],
      });
      if (!existing)
        await context.adapter.create({
          model: 'invitation',
          data: {
            organizationId: organization.id,
            email: invitationEmail,
            role: ['viewer', 'editor', 'contributor', 'admin', 'viewer'][index],
            status: state,
            inviterId: journal.users.owner,
            expiresAt: new Date(Date.now() + (index === 4 ? -1 : 7) * 86_400_000),
            createdAt: new Date(),
          },
        });
    }
  }
  console.log('Seeding CMS, CRM and subscription-request states...');
  for (const collection of [
    'leads',
    'contacts',
    'enquiries',
    'support-records',
    'feedback',
    'subscribers',
  ] as const) {
    for (const [index, status] of [
      'new',
      'open',
      'qualified',
      'active',
      'waiting',
      'resolved',
      'closed',
    ].entries()) {
      const title = `[DEMO] ${collection} - ${status}`;
      await ensure(
        collection,
        { title: { equals: title } },
        {
          title,
          email: `sample-${index}@demo.genealogy.invalid`,
          status,
          source: 'fictional-demo',
          tags: [{ tag: 'demo' }, { tag: status }],
          internalNotes: 'Fictional demo record. No outbound messages or real customer details.',
          followUpAt: new Date(Date.now() + (index - 2) * 86_400_000).toISOString(),
          ...(collection === 'enquiries'
            ? {
                contactName: `Demo Contact ${index + 1}`,
                message:
                  'I would like to explore family collaboration and importing an existing tree.',
              }
            : {}),
        },
      );
    }
  }
  const plans = await payload.find({ collection: 'plans', limit: 20, overrideAccess: true });
  for (const [index, state] of ['pending', 'processed', 'declined'].entries())
    await ensure(
      'subscription-requests',
      {
        and: [
          { userId: { equals: journal.users[['empty', 'canceling', 'canceled'][index]] } },
          { status: { equals: state } },
        ],
      },
      {
        userId: journal.users[['empty', 'canceling', 'canceled'][index]],
        action: index === 1 ? 'cancel' : 'change-plan',
        requestedPlan: plans.docs[plans.docs.length - 1].id,
        billingPeriod: 'annual',
        status: state,
        internalNotes: 'Fictional demo request. No payment provider is contacted.',
      },
    );
  for (const enabled of [true, false])
    await ensure(
      'feature-flags',
      { key: { equals: `demo-${enabled ? 'enabled' : 'disabled'}` } },
      {
        key: `demo-${enabled ? 'enabled' : 'disabled'}`,
        enabled,
        description: 'Fictional feature-flag demonstration.',
      },
    );
  const cmsMedia: Array<{ id: number | string }> = [];
  for (const key of ['portrait-1', 'register', 'letter', 'reunion']) {
    const asset = assets.find((item) => item.key === key)!;
    const alt = `[DEMO] ${asset.description}`;
    const existing = await payload.find({
      collection: 'media',
      where: { alt: { equals: alt } },
      limit: 1,
      overrideAccess: true,
    });
    if (existing.docs[0] && process.env.DEMO_REFRESH_ASSETS === '1')
      await payload.update({
        collection: 'media',
        id: existing.docs[0].id,
        overrideAccess: true,
        data: { alt, visibility: 'public' },
        filePath: asset.path,
      });
    cmsMedia.push(
      existing.docs[0] ||
        (await payload.create({
          collection: 'media',
          overrideAccess: true,
          data: { alt, visibility: 'public' },
          filePath: asset.path,
        })),
    );
  }
  for (const [index, slug] of [
    'begin-your-family-story',
    'preserve-an-old-photograph',
    'follow-a-family-migration',
  ].entries())
    await ensure(
      'blog-posts',
      { slug: { equals: `demo-${slug}` } },
      {
        title: [
          '[DEMO] Begin with a story, not a blank chart',
          '[DEMO] Give every old photograph a place',
          '[DEMO] Follow a family across borders',
        ][index],
        slug: `demo-${slug}`,
        excerpt: 'A fictional guide demonstrating the editorial content and imagery workflow.',
        featuredImage: cmsMedia[index + 1].id,
        body: richText(
          'This is fictional demo content.\nStart with what you know, preserve the source, and invite relatives to add their memories.\nUse the sample archive to explore names, places, photographs and evidence.',
        ),
        publishedAt: new Date().toISOString(),
        _status: 'published',
      },
    );
  await ensure(
    'blog-posts',
    { slug: { equals: 'demo-editorial-draft' } },
    {
      title: '[DEMO] Editorial draft awaiting review',
      slug: 'demo-editorial-draft',
      body: richText('Unpublished fictional content for the CMS draft state.'),
      _status: 'draft',
    },
  );
  for (const [index, question] of [
    'Who can see my tree?',
    'Can I bring an existing GEDCOM file?',
    'How do I invite family members?',
    'What happens when I archive a tree?',
    'Where do my photographs live?',
    'How do source citations work?',
  ].entries())
    await ensure(
      'faqs',
      { question: { equals: `[DEMO] ${question}` } },
      {
        question: `[DEMO] ${question}`,
        category: ['Privacy', 'Import', 'Collaboration', 'Account', 'Media', 'Research'][index],
        order: index,
        answer: richText(
          'This demonstration uses fictional records. Explore the labelled sample workspaces and role-specific accounts to see the implemented behavior. Your account role controls permitted records and actions.',
        ),
      },
    );
  for (const slug of [
    'privacy-policy',
    'terms-of-service',
    'cookie-policy',
    'data-deletion-policy',
    'acceptable-use-policy',
    'subscription-terms',
    'cancellation-refund-policy',
  ])
    await ensure(
      'legal-documents',
      { slug: { equals: slug } },
      {
        title: `[DEMO] ${slug} information`,
        slug,
        effectiveDate: new Date().toISOString(),
        body: richText(
          'Fictional demonstration content only. This is not approved legal wording.\nThis local demo contains invented names, family relationships, archive documents and illustrations.\nFinal policy text requires the platform legal-content review workflow before release.',
        ),
        _status: 'published',
      },
    );
  const home = await payload.find({
    collection: 'pages',
    where: { pageType: { equals: 'home' } },
    limit: 1,
    overrideAccess: true,
  });
  if (home.docs[0] && !home.docs[0].heroImage)
    await payload.update({
      collection: 'pages',
      id: home.docs[0].id,
      overrideAccess: true,
      data: {
        heroImage: cmsMedia[3].id,
        content: richText(
          'Explore a fictional family archive with portraits, records, generations and journeys. All demonstration material is clearly labelled.',
        ),
        _status: 'published',
      },
    });
  for (const [pageType, title, imageIndex, copy] of [
    [
      'about',
      'About Genealogy Platform',
      3,
      'Explore the fictional Rao and Sen archive: generations of people, memories and research preserved together.',
    ],
    [
      'features',
      'Genealogy features',
      1,
      'Follow family relationships, browse portraits and documents, connect events to sources, and collaborate through role-based workspaces. The sample archive includes empty, private and populated records.',
    ],
    [
      'contact',
      'Contact us',
      2,
      'This local demonstration includes sample enquiries, feedback and support records in the CMS. Names and contact details are fictional.',
    ],
  ] as const) {
    const page = await payload.find({
      collection: 'pages',
      where: { pageType: { equals: pageType } },
      limit: 1,
      overrideAccess: true,
    });
    const item = page.docs[0];
    // Fill only untouched starter pages; preserve editorial drafts and custom copy.
    if (item?.title === title && !item.heroImage && !item.content)
      await payload.update({
        collection: 'pages',
        id: item.id,
        overrideAccess: true,
        data: {
          heroImage: cmsMedia[imageIndex].id,
          content: richText(`[DEMO] ${copy}`),
          _status: 'published',
        },
      });
  }
  report.coverage = [
    'owner/admin/editor/contributor/viewer',
    'verified/unverified/suspended accounts',
    'active/trialing/canceling/canceled subscriptions',
    'populated/empty/archived/suspended/at-limit workspaces',
    'pending/accepted/rejected/canceled/expired invitations',
    `${regions.length} Indian state/UT regions, city hierarchy and international places`,
    'multigeneration/birth/adoptive/single-parent families',
    'living/deceased/private/unknown-sex/Unicode/duplicate people',
    'sources/citations/confidence 0-4/notes/tags/attributes/addresses/URLs',
    'PNG/JPEG/WebP/PDF/private media/primary portraits',
    'published/draft CMS, FAQs, legal-review placeholders, CRM status catalog',
    'Transient loading/network/validation errors are not fabricated as persistent records.',
  ];
  journal.setupVersion = 4;
  journal.report = report;
  await saveJournal();
  await writeFile(resolve(directory, 'coverage.json'), JSON.stringify(report, null, 2));
  await writeFile(
    resolve(directory, 'login-details.md'),
    [
      '# Local demo access',
      '',
      'All records and identities are fictional. No email or payment is sent.',
      '',
      `Initial demo password: ${journal.password}`,
      '',
      'Changed demo passwords are preserved on repeat runs.',
      '',
      'Product sign-in: http://localhost:3000/sign-in',
      ...accounts.map(([key, name]) => `- ${name}: ${key}@demo.genealogy.invalid`),
      '',
      'CMS administrator: http://localhost:3000/admin',
      '- admin@demo.genealogy.invalid',
      '- operator@demo.genealogy.invalid (restricted operator role)',
      '',
      'Coverage inventory: coverage.json',
    ].join('\n'),
    { mode: 0o600 },
  );
  console.log(
    'Demo seed completed. Credentials: .cache/demo/credentials.json; inventory: .cache/demo/coverage.json',
  );
} finally {
  await payload.destroy();
  await lock.query("SELECT pg_advisory_unlock(hashtext('genealogy-demo-seed-v1'))");
  lock.release();
  await authPool.end();
}
// Payload's configuration transpiler can leave its esbuild helper attached after
// all pools/crons are closed. This is a standalone seed CLI, never web runtime.
process.exit(0);
