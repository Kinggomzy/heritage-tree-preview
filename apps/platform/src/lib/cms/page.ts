import { getPayload } from 'payload';
import config from '../../../payload.config';

/** The published CMS page of a type, if an editor has written one. */
export async function getCmsPage(pageType: 'home' | 'features' | 'about') {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: 'pages',
    where: { and: [{ pageType: { equals: pageType } }, { _status: { equals: 'published' } }] },
    limit: 1,
  });
  return result.docs[0];
}
