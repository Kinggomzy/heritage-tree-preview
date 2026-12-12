// ESM is required for the awaited seed lifecycle when invoked through Payload's CLI.
import config from '../payload.config.ts';
import { getPayload } from 'payload';

const payload = await getPayload({ config });

const currentBrand = await payload.findGlobal({ slug: 'brand-settings', overrideAccess: true });
if (!currentBrand.companyName)
  await payload.updateGlobal({
    slug: 'brand-settings',
    overrideAccess: true,
    data: {
      companyName: 'Genealogy Platform',
      colours: { primary: '#166534', secondary: '#1c1917', accent: '#d97706' },
    },
  });

const currentNavigation = await payload.findGlobal({ slug: 'navigation', overrideAccess: true });
if (!currentNavigation.headerLinks?.length && !currentNavigation.footerColumns?.length)
  await payload.updateGlobal({
    slug: 'navigation',
    overrideAccess: true,
    data: {
      headerLinks: [
        { label: 'Features', href: '/features' },
        { label: 'Pricing', href: '/pricing' },
        { label: 'About', href: '/about' },
      ],
      headerCtaLabel: 'Start your tree',
      headerCtaHref: '/register',
      footerColumns: [
        {
          heading: 'Product',
          links: [
            { label: 'Features', href: '/features' },
            { label: 'Pricing', href: '/pricing' },
          ],
        },
        {
          heading: 'Company',
          links: [
            { label: 'About', href: '/about' },
            { label: 'Contact', href: '/contact' },
          ],
        },
      ],
      copyright: '© Genealogy Platform',
    },
  });

const pages = [
  [
    'home',
    'Build your family story together',
    'A private, collaborative home for your family history.',
  ],
  ['about', 'About Genealogy Platform', 'A calmer way to preserve and share family history.'],
  [
    'features',
    'Genealogy features',
    'Everything needed to record, connect, and share your family story.',
  ],
  [
    'pricing',
    'Simple plans for every family',
    'Choose a plan that grows with your family archive.',
  ],
  ['contact', 'Contact us', 'Get in touch with the Genealogy Platform team.'],
] as const;

for (const [pageType, title, description] of pages) {
  const found = await payload.find({
    collection: 'pages',
    where: { pageType: { equals: pageType } },
    limit: 1,
    overrideAccess: true,
  });
  if (found.totalDocs === 0) {
    await payload.create({
      collection: 'pages',
      overrideAccess: true,
      data: {
        pageType,
        title,
        heroHeading: title,
        heroBody: description,
        seo: { title, description },
      },
    });
  }
}

const templates = [
  ['verification', 'Verify your email', '<p>Use {{url}} to verify your email address.</p>'],
  ['password-reset', 'Reset your password', '<p>Use {{url}} to reset your password.</p>'],
  [
    'tree-invitation',
    'You are invited to a family tree',
    '<p>{{inviterName}} invited you to {{treeName}}. <a href="{{url}}">Accept invitation</a>.</p>',
  ],
  [
    'welcome',
    'Welcome to Genealogy Platform',
    '<p>Welcome, {{name}}. Start your first family tree whenever you are ready.</p>',
  ],
  [
    'account-security',
    'A security update for your account',
    '<p>We recorded this account-security event: {{event}}.</p>',
  ],
  [
    'subscription-update',
    'Your subscription was updated',
    '<p>Your subscription is now {{status}}.</p>',
  ],
  [
    'gedcom-import-complete',
    'Your GEDCOM import is complete',
    '<p>Your GEDCOM import for {{treeName}} has completed. <a href="{{url}}">Open the tree</a>.</p>',
  ],
] as const;

for (const [key, subject, html] of templates) {
  const found = await payload.find({
    collection: 'email-templates',
    where: { key: { equals: key } },
    limit: 1,
    overrideAccess: true,
  });
  if (found.totalDocs === 0)
    await payload.create({
      collection: 'email-templates',
      overrideAccess: true,
      data: { key, subject, html },
    });
}

const plans = [
  ['roots', 'Roots', 199, 1990, 1, 5, false],
  ['family', 'Family', 499, 4990, 3, 25, true],
  ['heritage', 'Heritage', 999, 9990, 20, 100, false],
] as const;

for (const [displayOrder, planDefaults] of plans.entries()) {
  const [slug, name, monthlyPrice, annualPrice, treeLimit, collaboratorLimit, recommended] =
    planDefaults;
  const found = await payload.find({
    collection: 'plans',
    where: { slug: { equals: slug } },
    limit: 1,
    overrideAccess: true,
  });
  if (found.totalDocs === 0)
    await payload.create({
      collection: 'plans',
      overrideAccess: true,
      data: {
        slug,
        name,
        monthlyPrice,
        annualPrice,
        currency: 'INR',
        treeLimit,
        collaboratorLimit,
        recommended,
        displayOrder,
        active: true,
      },
    });
  else if (found.docs[0].displayOrder == null)
    await payload.update({
      collection: 'plans',
      id: found.docs[0].id,
      overrideAccess: true,
      data: { displayOrder },
    });
}

console.log('CMS placeholder content seeded.');
process.exit(0);
