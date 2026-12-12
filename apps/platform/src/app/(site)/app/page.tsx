'use client';

import { authClient } from '@/lib/auth/client';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuthSubmission } from '@/components/useAuthSubmission';
import { Icon } from '@/components/icons';

export default function AccountPage() {
  const router = useRouter();
  const profile = useAuthSubmission();
  const logout = useAuthSubmission();
  const saving = profile.isSubmitting || logout.isSubmitting;
  const { data, isPending } = authClient.useSession();
  const { data: organizations, isPending: organizationsPending } =
    authClient.useListOrganizations();
  if (isPending)
    return (
      <main className="workspace" aria-busy="true">
        <h1 className="workspace__title">Opening your workspace…</h1>
      </main>
    );
  if (!data)
    return (
      <main className="workspace archive-workspace">
        <h1 className="workspace__title">
          Your family stories
          <br />
          belong here.
        </h1>
        <Link className="archive-action" href="/sign-in">
          Sign in <Icon name="arrow" size={16} />
        </Link>
      </main>
    );
  return (
    <main className="workspace archive-workspace">
      <header className="archive-page-heading">
        <div>
          <h1 className="workspace__title">
            Welcome back,
            <br />
            <em>{data.user.name?.split(' ')[0] || 'family historian'}.</em>
          </h1>
        </div>
        <Link className="archive-action archive-action--outline" href="/app/trees">
          Create a tree <span aria-hidden="true">+</span>
        </Link>
      </header>
      {!organizationsPending && organizations?.length === 0 && (
        <section className="archive-start" data-glow aria-labelledby="first-tree-heading">
          <h2 id="first-tree-heading">Create your first private tree</h2>
          <p className="archive-start__hint">Only the people you invite can see it.</p>
          <Link className="archive-action" href="/app/trees">
            Create your first tree
          </Link>
        </section>
      )}
      {!organizationsPending && organizations && organizations.length > 0 && (
        <section className="archive-tool-section">
          <div className="archive-section-heading">
            <h2>Your family workspaces</h2>
          </div>
          <div className="archive-tool-grid">
            {organizations.map((organization) => (
              <Link className="archive-tool" data-glow key={organization.id} href="/app/workspaces">
                <span className="archive-tool__symbol" aria-hidden="true">
                  <Icon name="tree" size={26} />
                </span>
                <div>
                  <h3>{organization.name}</h3>
                </div>
                <span className="archive-tool__arrow" aria-hidden="true">
                  <Icon name="arrow" size={18} />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
      <section className="archive-tool-section archive-profile" id="profile">
        <div className="archive-section-heading">
          <h2>Your profile</h2>
          <p>{data.user.email}</p>
        </div>
        <form
          noValidate
          aria-busy={profile.isSubmitting}
          onSubmit={(event) =>
            void profile.submit(
              event,
              (form) => {
                const name = String(form.get('name') || '').trim();
                return name
                  ? authClient.updateUser({ name })
                  : Promise.resolve({ error: { message: 'Enter your name before saving.' } });
              },
              'Your profile has been saved.',
            )
          }
        >
          <label htmlFor="name">Name</label>
          <input
            id="name"
            name="name"
            defaultValue={data.user.name}
            maxLength={200}
            disabled={saving}
            required
          />
          <button disabled={saving}>{profile.isSubmitting ? 'Saving…' : 'Save profile'}</button>
        </form>
        <p role={profile.failed ? 'alert' : 'status'} aria-live="polite">
          {profile.message}
        </p>
        <p>
          <Link href="/app/account">Account, security and session settings</Link>
        </p>
        <form
          noValidate
          aria-busy={logout.isSubmitting}
          onSubmit={(event) =>
            void logout.submit(
              event,
              () => authClient.signOut(),
              'Signed out.',
              () => {
                router.replace('/sign-in');
                router.refresh();
              },
            )
          }
        >
          <button disabled={saving} type="submit">
            {logout.isSubmitting ? 'Signing out…' : 'Sign out'}
          </button>
        </form>
        {logout.message && <p role={logout.failed ? 'alert' : 'status'}>{logout.message}</p>}
      </section>
    </main>
  );
}
