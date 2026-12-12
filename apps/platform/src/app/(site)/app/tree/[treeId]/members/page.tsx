'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import {
  assignableMemberRoles,
  grantsPrivateAccess,
  memberRoleLabel,
  type AssignableMemberRole,
} from '@/lib/auth/member-roles';

type Member = {
  id: string;
  userId: string;
  role: string;
  user?: { email?: string; name?: string };
};
type Invitation = { id: string; email: string; role: string; status: string };
type Review =
  | { kind: 'role'; member: Member; role: AssignableMemberRole }
  | { kind: 'remove'; member: Member }
  | { kind: 'resend'; invitation: Invitation }
  | { kind: 'cancel'; invitation: Invitation };
const roleDescription: Record<AssignableMemberRole, string> = {
  viewer: 'Read shared records. Private information remains hidden.',
  contributor:
    'Add and edit records and media, including private information. Cannot delete records, transfer files or administer the tree.',
  editor:
    'Add, edit and delete records and media, including private information. Cannot transfer files or administer the tree.',
  admin:
    'Manage records, private information, members, imports, exports and backups. Ownership remains with the owner.',
};
export default function MembersPage() {
  const { treeId } = useParams<{ treeId: string }>();
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [ownerId, setOwnerId] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AssignableMemberRole>('viewer');
  const [acknowledged, setAcknowledged] = useState(false);
  const [draftRoles, setDraftRoles] = useState<Record<string, AssignableMemberRole>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const endpoint = `/api/trees/${encodeURIComponent(treeId)}/members`;
  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? 'Unable to load collaborators.');
        if (!controller.signal.aborted) {
          setMembers(data.members);
          setInvitations(data.invitations);
          setOwnerId(data.ownerUserId);
          setLoadError('');
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setLoadError(error instanceof Error ? error.message : 'Unable to load collaborators.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, revision]);
  async function mutate(method: string, body: object, success: string, clearEmail = false) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setFailed(false);
    setMessage('');
    try {
      const response = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'The change could not be saved.');
      if (clearEmail) {
        setEmail('');
        setAcknowledged(false);
      }
      setReview(null);
      setMessage(success);
      setRevision((value) => value + 1);
    } catch (error) {
      setFailed(true);
      setMessage(
        error instanceof Error
          ? error.message
          : 'Connection lost. Reload collaborators before trying again.',
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  function openReview(value: Review) {
    setMessage('');
    setFailed(false);
    setReview(value);
  }
  function confirm() {
    if (!review) return;
    if (review.kind === 'role')
      void mutate(
        'PATCH',
        { memberId: review.member.id, role: review.role, privateAccessAcknowledged: true },
        'Member role updated.',
      );
    else if (review.kind === 'remove')
      void mutate(
        'DELETE',
        { memberId: review.member.id },
        'Member removed. Their access has ended.',
      );
    else if (review.kind === 'resend')
      void mutate(
        'POST',
        {
          email: review.invitation.email,
          role: review.invitation.role,
          resend: true,
          privateAccessAcknowledged: true,
        },
        'Invitation resent.',
      );
    else void mutate('DELETE', { invitationId: review.invitation.id }, 'Invitation cancelled.');
  }
  const reviewRole =
    review?.kind === 'role'
      ? review.role
      : review?.kind === 'resend'
        ? review.invitation.role
        : undefined;
  const reviewName =
    review && 'member' in review
      ? review.member.user?.name || review.member.user?.email || 'This member'
      : review && 'invitation' in review
        ? review.invitation.email
        : '';
  const description =
    review?.kind === 'remove'
      ? `${reviewName} will lose access to this tree. Their genealogy contributions remain.`
      : review?.kind === 'cancel'
        ? `The invitation for ${reviewName} will no longer be usable.`
        : `${reviewName} will ${review?.kind === 'resend' ? 'receive another invitation as' : 'become'} ${memberRoleLabel(reviewRole || 'viewer')}. ${reviewRole && grantsPrivateAccess(reviewRole) ? 'This grants access to private records and living-person details.' : 'Private records remain hidden.'}`;
  return (
    <main className="workspace archive-workspace">
      <nav className="archive-breadcrumb" aria-label="Breadcrumb">
        <Link href={`/app/tree/${encodeURIComponent(treeId)}/tree`}>Family workspace</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">Collaborators</span>
      </nav>
      <h1 className="workspace__title">
        Shared stories.
        <br />
        <em>Thoughtful permissions.</em>
      </h1>
      <p className="workspace__lede">
        Invite people you trust and choose how they can care for this tree.
      </p>
      {loading && <p role="status">Loading collaborators...</p>}
      {loadError && (
        <section className="archive-empty" data-glow>
          <h2>Collaborators unavailable</h2>
          <p role="alert">{loadError}</p>
          <button
            onClick={() => {
              setLoading(true);
              setLoadError('');
              setRevision((value) => value + 1);
            }}
          >
            Try again
          </button>
        </section>
      )}
      {!loading && !loadError && (
        <div className="archive-settings-stack">
          <section className="archive-profile">
            <h2>Invite someone</h2>
            <form
              noValidate
              aria-busy={busy}
              onSubmit={(event) => {
                event.preventDefault();
                if (event.currentTarget.reportValidity())
                  void mutate(
                    'POST',
                    { email: email.trim(), role, privateAccessAcknowledged: acknowledged },
                    'Invitation sent.',
                    true,
                  );
              }}
            >
              <div className="auth-field">
                <label htmlFor="invite-email">Email address</label>
                <input
                  id="invite-email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={busy}
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
              <div className="auth-field">
                <label htmlFor="invite-role">Their role</label>
                <select
                  id="invite-role"
                  aria-describedby="invite-role-help"
                  disabled={busy}
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value as AssignableMemberRole);
                    setAcknowledged(false);
                  }}
                >
                  {assignableMemberRoles.map((value) => (
                    <option key={value} value={value}>
                      {memberRoleLabel(value)}
                    </option>
                  ))}
                </select>
                <p id="invite-role-help">{roleDescription[role]}</p>
              </div>
              {grantsPrivateAccess(role) && (
                <label className="archive-checkbox">
                  <input
                    type="checkbox"
                    required
                    disabled={busy}
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                  />
                  <span>
                    I understand this person can see private records and living-person details.
                  </span>
                </label>
              )}
              <button type="submit" disabled={busy}>
                {busy && !review ? 'Saving...' : 'Send invitation'}
              </button>
            </form>
          </section>
          <section className="archive-profile">
            <h2>People in this tree</h2>
            <p>
              Role changes apply to the next request. Removed members keep their own account and
              other trees.
            </p>
            <ul className="archive-collaborator-list">
              {members.map((member) => {
                const draft =
                  draftRoles[member.id] ||
                  ((member.role === 'member' ? 'viewer' : member.role) as AssignableMemberRole);
                return (
                  <li key={member.id}>
                    <h3>{member.user?.name || member.user?.email || 'Workspace member'}</h3>
                    {member.user?.email && <p>{member.user.email}</p>}
                    <p>{memberRoleLabel(member.role)}</p>
                    {member.userId === ownerId ? (
                      <p>Ownership is managed in tree settings.</p>
                    ) : (
                      <>
                        <div className="auth-field">
                          <label htmlFor={`role-${member.id}`}>
                            Role for {member.user?.name || member.user?.email || 'member'}
                          </label>
                          <select
                            id={`role-${member.id}`}
                            disabled={busy}
                            value={draft}
                            onChange={(event) =>
                              setDraftRoles((current) => ({
                                ...current,
                                [member.id]: event.target.value as AssignableMemberRole,
                              }))
                            }
                          >
                            {assignableMemberRoles.map((value) => (
                              <option key={value} value={value}>
                                {memberRoleLabel(value)}
                              </option>
                            ))}
                          </select>
                          <p>{roleDescription[draft]}</p>
                        </div>
                        <div className="archive-collaborator-actions">
                          <button
                            type="button"
                            disabled={
                              busy || draft === (member.role === 'member' ? 'viewer' : member.role)
                            }
                            onClick={() => openReview({ kind: 'role', member, role: draft })}
                          >
                            Review role change
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openReview({ kind: 'remove', member })}
                          >
                            Remove member
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
          <section className="archive-profile">
            <h2>Pending invitations</h2>
            <p>
              Pending invitations reserve collaborator places until accepted, cancelled or expired.
            </p>
            {invitations.some((invitation) => invitation.status === 'pending') ? (
              <ul className="archive-collaborator-list">
                {invitations
                  .filter((invitation) => invitation.status === 'pending')
                  .map((invitation) => (
                    <li key={invitation.id}>
                      <h3>{invitation.email}</h3>
                      <p>{memberRoleLabel(invitation.role)}</p>
                      <div className="archive-collaborator-actions">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openReview({ kind: 'resend', invitation })}
                        >
                          Resend invitation
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openReview({ kind: 'cancel', invitation })}
                        >
                          Cancel invitation
                        </button>
                      </div>
                    </li>
                  ))}
              </ul>
            ) : (
              <p>No invitations are waiting.</p>
            )}
          </section>
        </div>
      )}
      {!review && message && (
        <p className="archive-form-status" role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
      <ConfirmDialog
        open={Boolean(review)}
        title={
          review?.kind === 'remove'
            ? 'Remove this member?'
            : review?.kind === 'role'
              ? 'Change this role?'
              : review?.kind === 'resend'
                ? 'Resend this invitation?'
                : 'Cancel this invitation?'
        }
        description={description}
        confirmLabel={
          review?.kind === 'remove'
            ? 'Remove member'
            : review?.kind === 'role'
              ? 'Apply role'
              : review?.kind === 'resend'
                ? 'Resend invitation'
                : 'Cancel invitation'
        }
        busyLabel="Saving..."
        busy={busy}
        error={failed ? message : ''}
        onCancel={() => {
          if (!busy) {
            setReview(null);
            setMessage('');
          }
        }}
        onConfirm={confirm}
      />
    </main>
  );
}
