import config from '../../../../payload.config';
import { getPayload } from 'payload';
import { CmsRichText } from '@/components/CmsRichText';
import { Icon } from '@/components/icons';

export const dynamic = 'force-dynamic';

export default async function FaqPage() {
  const payload = await getPayload({ config });
  const { docs } = await payload.find({ collection: 'faqs', sort: 'order' });
  return (
    <main className="workspace faq-page">
      <h1 className="workspace__title">Questions</h1>
      <div className="faq-list">
        {docs.map((faq) => (
          <details key={faq.id} className="faq-item glow-card" data-glow>
            <summary>
              <span>{faq.question}</span>
              <Icon name="plus" size={20} className="faq-item__plus" />
            </summary>
            <div className="faq-item__answer">
              <CmsRichText data={faq.answer} />
            </div>
          </details>
        ))}
      </div>
    </main>
  );
}
