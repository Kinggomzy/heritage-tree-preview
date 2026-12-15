import type { Metadata } from 'next';
import Link from 'next/link';
import { Band, Checks, CtaBand, PageHero, Points } from '@/components/Marketing';

const LEAD =
  'A family archive holds names, dates and photographs of people who are still living. This is how we protect them, and how you stay in control.';

export const metadata: Metadata = { title: 'Privacy and ownership', description: LEAD };

export default function SecurityPage() {
  return (
    <main className="mk">
      <PageHero title="Your family’s records, kept in your hands." lead={LEAD} />

      <Band title="Who can see what">
        <Points
          items={[
            {
              icon: 'lock',
              title: 'Private by default',
              text: 'A new tree is visible only to the people you invite. There is no public directory of trees.',
            },
            {
              icon: 'users',
              title: 'Roles with clear limits',
              text: 'Viewers read shared records. Contributors and editors add and change records. Administrators manage members and the tree itself.',
            },
            {
              icon: 'image',
              title: 'Photo by photo',
              text: 'Choose who can see each photograph: everyone in the tree, close family only, or just you.',
            },
          ]}
        />
      </Band>

      <Band title="Living people are protected">
        <Checks
          items={[
            'Viewers see only shared records; living people’s details need private access',
            'When you export a GEDCOM file, choose how living people appear: full details, name only, replaced or left out',
            'Before a role change or removal takes effect, you review exactly what it grants',
            'Removed members keep their own account and other trees',
          ]}
        />
      </Band>

      <Band title="Nothing disappears by accident">
        <Checks
          items={[
            'Every change is recorded in the history, with who made it and when',
            'The last change can be undone from the history page',
            'Take a backup before importing or merging, and restore it if needed',
            'Archiving a tree pauses it for everyone; deleting needs you to type the tree’s name',
          ]}
        />
      </Band>

      <Band title="Your account">
        <Checks
          items={[
            'Sign in with email and password, with email verification',
            'See every signed-in device and end any session, or change your password to sign the others out',
            'Passwords are never stored in readable form',
          ]}
        />
        <p className="mk-prose">
          Questions about how your data is handled? Read the{' '}
          <Link href="/legal/privacy-policy">privacy policy</Link> or{' '}
          <Link href="/contact">contact the team</Link>.
        </p>
      </Band>

      <CtaBand
        title="Share the story, not the risk."
        text="Create a private tree and decide, person by person, who sees what."
      />
    </main>
  );
}
