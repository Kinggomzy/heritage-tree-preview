import config from '../../../../../../payload.config';
import { getPayload } from 'payload';
import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth/server';
import { canInviteCollaborator } from '@/lib/subscriptions/limits';
import { resolveSubscriptionLimits } from '@/lib/subscriptions/entitlements';
import { recordProductActivity } from '@/lib/activity/record';
import { resolveTreeAccess } from '@/lib/auth/tree-access';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { memberRole, grantsPrivateAccess } from '@/lib/auth/member-roles';
import { withOrganizationLock } from '@/lib/auth/organization-lock';

type RouteContext = { params: Promise<{ treeId: string }> };

async function resolveManager(treeId: string) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) throw new Error('AUTH_REQUIRED');
  const payload = await getPayload({ config });
  const tree = await payload.findByID({
    collection: 'family-trees',
    id: treeId,
    overrideAccess: true,
  });
  const access = await resolveTreeAccess(treeId);
  assertTreeCapability(access.role, 'manageMembers');
  return { requestHeaders, tree };
}

function failure(error: unknown) {
  if (error instanceof Error && error.message === 'MEMBERSHIP_BUSY')
    return NextResponse.json(
      { error: 'Another membership change is finishing. Please try again.' },
      { status: 409 },
    );
  if (error instanceof Error && error.message === 'AUTH_REQUIRED')
    return NextResponse.json({ error: 'Sign in to manage members.' }, { status: 401 });
  if (
    error instanceof Error &&
    (['TREE_ACCESS_DENIED', 'ACCOUNT_SUSPENDED'].includes(error.message) ||
      error.message.includes('role cannot'))
  )
    return NextResponse.json(
      { error: 'Your role or account cannot manage this tree members.' },
      { status: 403 },
    );
  console.error('Member management failed', error);
  return NextResponse.json({ error: 'Unable to manage members.' }, { status: 502 });
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { requestHeaders, tree } = await resolveManager((await context.params).treeId);
    const members = await auth.api.listMembers({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
    const invitations = await auth.api.listInvitations({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
    return NextResponse.json(
      { members: members.members, invitations, ownerUserId: tree.ownerUserId },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  } catch (error) {
    return failure(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { tree } = await resolveManager((await context.params).treeId);
    return await withOrganizationLock(tree.organizationId, () =>
      createInvitation(request, context),
    );
  } catch (error) {
    return failure(error);
  }
}

async function createInvitation(request: Request, context: RouteContext) {
  try {
    const { requestHeaders, tree } = await resolveManager((await context.params).treeId);
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      role?: unknown;
      resend?: unknown;
      privateAccessAcknowledged?: unknown;
    } | null;
    const email = typeof body?.email === 'string' ? body.email.trim() : '';
    const role = memberRole(body?.role);
    if (!role)
      return NextResponse.json({ error: 'Choose a valid collaborator role.' }, { status: 422 });
    if (grantsPrivateAccess(role) && body?.privateAccessAcknowledged !== true)
      return NextResponse.json(
        { error: 'Confirm that this role can access private records before continuing.' },
        { status: 422 },
      );
    if (!email || !/^\S+@\S+\.\S+$/.test(email))
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 422 });
    const payload = await getPayload({ config });
    let limits;
    try {
      limits = await resolveSubscriptionLimits(payload, tree.ownerUserId);
    } catch (error) {
      if (error instanceof Error && error.message === 'SUBSCRIPTION_PLAN_UNAVAILABLE')
        return NextResponse.json(
          { error: 'Invitations are unavailable until a plan is configured.' },
          { status: 503 },
        );
      throw error;
    }
    if (!limits)
      return NextResponse.json(
        { error: 'Invitations are unavailable until a plan is configured.' },
        { status: 503 },
      );
    const members = await auth.api.listMembers({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
    const currentCollaborators = members.members.filter(
      (member) => member.userId !== tree.ownerUserId,
    ).length;
    const overriddenLimit = tree.limitOverrides?.collaborators;
    const collaboratorLimit =
      typeof overriddenLimit === 'number' ? overriddenLimit : limits.collaboratorLimit;
    const invitations = await auth.api.listInvitations({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
    const pendingEmails = new Set(
      invitations
        .filter(
          (invitation) =>
            invitation.status === 'pending' &&
            new Date(invitation.expiresAt).getTime() > Date.now(),
        )
        .map((invitation) => invitation.email.toLowerCase()),
    );
    if (
      !pendingEmails.has(email.toLowerCase()) &&
      !canInviteCollaborator(
        { treeLimit: limits.treeLimit, collaboratorLimit },
        currentCollaborators + pendingEmails.size,
      )
    )
      return NextResponse.json(
        { error: `This tree has reached its ${collaboratorLimit}-collaborator limit.` },
        { status: 403 },
      );
    const invitation = await auth.api.createInvitation({
      headers: requestHeaders,
      body: { email, role, organizationId: tree.organizationId, resend: body?.resend === true },
    });
    const session = await auth.api.getSession({ headers: requestHeaders });
    if (session)
      recordProductActivity({
        action: body?.resend === true ? 'tree.invitation.resent' : 'tree.invitation.created',
        targetType: 'invitation',
        targetId: invitation.id,
        actorUserId: session.user.id,
        treeId: String(tree.id),
        metadata: { email, role },
      });
    return NextResponse.json({ invitation }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { requestHeaders, tree } = await resolveManager((await context.params).treeId);
    const body = (await request.json().catch(() => null)) as {
      memberId?: unknown;
      role?: unknown;
      privateAccessAcknowledged?: unknown;
    } | null;
    const memberId = typeof body?.memberId === 'string' ? body.memberId : '';
    const role = memberRole(body?.role);
    if (!role)
      return NextResponse.json({ error: 'Choose a valid collaborator role.' }, { status: 422 });
    if (grantsPrivateAccess(role) && body?.privateAccessAcknowledged !== true)
      return NextResponse.json(
        { error: 'Confirm that this role can access private records before continuing.' },
        { status: 422 },
      );
    if (!memberId) return NextResponse.json({ error: 'A member is required.' }, { status: 422 });
    const members = await auth.api.listMembers({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
    const member = members.members.find((candidate) => candidate.id === memberId);
    if (!member) return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
    if (member.userId === tree.ownerUserId)
      return NextResponse.json(
        { error: 'Transfer ownership before changing the owner role.' },
        { status: 422 },
      );
    await auth.api.updateMemberRole({
      headers: requestHeaders,
      body: { memberId, role, organizationId: tree.organizationId },
    });
    return NextResponse.json({ updated: true });
  } catch (error) {
    return failure(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { requestHeaders, tree } = await resolveManager((await context.params).treeId);
    const body = (await request.json().catch(() => null)) as {
      memberId?: unknown;
      invitationId?: unknown;
    } | null;
    const invitationId = typeof body?.invitationId === 'string' ? body.invitationId : '';
    if (invitationId) {
      const invitations = await auth.api.listInvitations({
        headers: requestHeaders,
        query: { organizationId: tree.organizationId },
      });
      if (!invitations.some((invitation) => invitation.id === invitationId))
        return NextResponse.json({ error: 'Invitation not found in this tree.' }, { status: 404 });
      await auth.api.cancelInvitation({ headers: requestHeaders, body: { invitationId } });
      return NextResponse.json({ cancelled: true });
    }
    const memberId = typeof body?.memberId === 'string' ? body.memberId : '';
    if (!memberId) return NextResponse.json({ error: 'A member is required.' }, { status: 422 });
    const members = await auth.api.listMembers({
      headers: requestHeaders,
      query: { organizationId: tree.organizationId },
    });
    const member = members.members.find((candidate) => candidate.id === memberId);
    if (!member) return NextResponse.json({ error: 'Member not found.' }, { status: 404 });
    if (member.userId === tree.ownerUserId)
      return NextResponse.json(
        { error: 'Transfer ownership before removing the owner.' },
        { status: 422 },
      );
    await auth.api.removeMember({
      headers: requestHeaders,
      body: { memberIdOrEmail: memberId, organizationId: tree.organizationId },
    });
    return NextResponse.json({ removed: true });
  } catch (error) {
    return failure(error);
  }
}
