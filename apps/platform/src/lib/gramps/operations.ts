import type { GrampsBroker, TreeAccess } from './broker';
import { assertTreeCapability } from '@/lib/auth/capabilities';
import { canReadRecord } from './privacy';
import {
  historyPath,
  type GrampsTransaction,
  type GrampsObjectChange,
  type HistoryOptions,
} from './history';
import {
  exportPath,
  safeExtension,
  type ExportResult,
  type GedcomExportOptions,
  type ImportResult,
} from './transfer';
import { restorePath, type GrampsBackup, type RestoreOptions } from './backups';
import {
  queryBody,
  searchPath,
  type GrampsSearchOptions,
  type GrampsSearchResult,
  type SearchableObjectType,
  type StructuredQuery,
} from './search';
import {
  entityEndpoint,
  genealogyEndpoints,
  grampsRequest,
  type GrampsFamily,
  type GrampsPerson,
  type GrampsRecord,
  type RelationshipType,
} from './client';

export class GenealogyOperations {
  constructor(private readonly broker: GrampsBroker) {}

  listPeople(access: TreeAccess) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsPerson[]>(genealogyEndpoints.people, token),
    );
  }

  getPerson(access: TreeAccess, handle: string) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsPerson>(entityEndpoint(genealogyEndpoints.people, handle), token),
    );
  }

  listFamilies(access: TreeAccess) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsFamily[]>(genealogyEndpoints.families, token),
    );
  }

  getFamily(access: TreeAccess, handle: string) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsFamily>(entityEndpoint(genealogyEndpoints.families, handle), token),
    );
  }

  createPerson(access: TreeAccess, person: Record<string, unknown>) {
    assertTreeCapability(access.role, 'edit');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsPerson>(genealogyEndpoints.people, token, {
        method: 'POST',
        body: JSON.stringify({ ...person, private: person.private ?? true }),
      }),
    );
  }

  /** Adds many linked records in one transaction, each with a handle chosen by the caller. */
  addObjects(access: TreeAccess, objects: Array<Record<string, unknown>>) {
    assertTreeCapability(access.role, 'administer');
    if (!objects.length) return Promise.resolve();
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<unknown>('/api/objects/', token, {
        method: 'POST',
        body: JSON.stringify(objects),
      }),
    );
  }

  createFamily(access: TreeAccess, family: Record<string, unknown>) {
    assertTreeCapability(access.role, 'edit');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsFamily>(genealogyEndpoints.families, token, {
        method: 'POST',
        body: JSON.stringify(family),
      }),
    );
  }

  updatePerson(access: TreeAccess, handle: string, person: Record<string, unknown>) {
    assertTreeCapability(access.role, 'edit');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsPerson>(entityEndpoint(genealogyEndpoints.people, handle), token, {
        method: 'PUT',
        body: JSON.stringify(person),
      }),
    );
  }

  deletePerson(access: TreeAccess, handle: string) {
    assertTreeCapability(access.role, 'delete');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<void>(entityEndpoint(genealogyEndpoints.people, handle), token, {
        method: 'DELETE',
      }),
    );
  }

  updateFamily(access: TreeAccess, handle: string, family: Record<string, unknown>) {
    assertTreeCapability(access.role, 'edit');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsFamily>(entityEndpoint(genealogyEndpoints.families, handle), token, {
        method: 'PUT',
        body: JSON.stringify(family),
      }),
    );
  }

  deleteFamily(access: TreeAccess, handle: string) {
    assertTreeCapability(access.role, 'delete');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<void>(entityEndpoint(genealogyEndpoints.families, handle), token, {
        method: 'DELETE',
      }),
    );
  }

  relationshipTypes(access: TreeAccess) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<RelationshipType[]>(genealogyEndpoints.relationshipTypes, token),
    );
  }

  listEvents(access: TreeAccess) {
    return this.listRecords(access, genealogyEndpoints.events);
  }

  getEvent(access: TreeAccess, handle: string) {
    return this.getRecord(access, genealogyEndpoints.events, handle);
  }

  createEvent(access: TreeAccess, event: Record<string, unknown>) {
    return this.createRecord(access, genealogyEndpoints.events, event);
  }

  updateEvent(access: TreeAccess, handle: string, event: Record<string, unknown>) {
    return this.updateRecord(access, genealogyEndpoints.events, handle, event);
  }

  listPlaces(access: TreeAccess) {
    return this.listRecords(access, genealogyEndpoints.places);
  }

  getPlace(access: TreeAccess, handle: string) {
    return this.getRecord(access, genealogyEndpoints.places, handle);
  }

  createPlace(access: TreeAccess, place: Record<string, unknown>) {
    return this.createRecord(access, genealogyEndpoints.places, place);
  }

  updatePlace(access: TreeAccess, handle: string, place: Record<string, unknown>) {
    return this.updateRecord(access, genealogyEndpoints.places, handle, place);
  }

  listSources(access: TreeAccess) {
    return this.listRecords(access, genealogyEndpoints.sources);
  }

  getSource(access: TreeAccess, handle: string) {
    return this.getRecord(access, genealogyEndpoints.sources, handle);
  }

  createSource(access: TreeAccess, source: Record<string, unknown>) {
    return this.createRecord(access, genealogyEndpoints.sources, source);
  }

  updateSource(access: TreeAccess, handle: string, source: Record<string, unknown>) {
    return this.updateRecord(access, genealogyEndpoints.sources, handle, source);
  }

  listCitations(access: TreeAccess) {
    return this.listRecords(access, genealogyEndpoints.citations);
  }

  getCitation(access: TreeAccess, handle: string) {
    return this.getRecord(access, genealogyEndpoints.citations, handle);
  }

  createCitation(access: TreeAccess, citation: Record<string, unknown>) {
    return this.createRecord(access, genealogyEndpoints.citations, citation);
  }

  updateCitation(access: TreeAccess, handle: string, citation: Record<string, unknown>) {
    return this.updateRecord(access, genealogyEndpoints.citations, handle, citation);
  }

  /** Gramps creates both the media object and its original file from a raw upload body. */
  listMedia(access: TreeAccess) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord[]>(genealogyEndpoints.media, token),
    );
  }

  getMedia(access: TreeAccess, handle: string) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(entityEndpoint(genealogyEndpoints.media, handle), token),
    );
  }

  createMedia(access: TreeAccess, file: Blob, mimeType: string) {
    assertTreeCapability(access.role, 'media');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(genealogyEndpoints.media, token, {
        method: 'POST',
        body: file,
        headers: { 'Content-Type': mimeType },
      }),
    );
  }

  updateMediaFile(access: TreeAccess, handle: string, file: Blob, mimeType: string) {
    assertTreeCapability(access.role, 'media');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(
        `${entityEndpoint(genealogyEndpoints.media, handle)}file`,
        token,
        {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': mimeType },
        },
      ),
    );
  }

  deleteMedia(access: TreeAccess, handle: string) {
    assertTreeCapability(access.role, 'media');
    assertTreeCapability(access.role, 'delete');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<void>(entityEndpoint(genealogyEndpoints.media, handle), token, {
        method: 'DELETE',
      }),
    );
  }

  search(access: TreeAccess, query: string, options?: GrampsSearchOptions) {
    assertTreeCapability(access.role, 'read');
    const trimmed = query.trim();
    if (!trimmed) throw new Error('Search query cannot be empty.');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsSearchResult[]>(searchPath(trimmed, options), token),
    );
  }

  queryRecords(access: TreeAccess, type: SearchableObjectType, query: StructuredQuery) {
    assertTreeCapability(access.role, 'read');
    const collection =
      type === 'person'
        ? genealogyEndpoints.people
        : type === 'family'
          ? genealogyEndpoints.families
          : type === 'place'
            ? genealogyEndpoints.places
            : type === 'source'
              ? genealogyEndpoints.sources
              : type === 'citation'
                ? genealogyEndpoints.citations
                : genealogyEndpoints.events;
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord[]>(`${collection}query/`, token, {
        method: 'POST',
        body: JSON.stringify(queryBody(query)),
      }),
    );
  }

  /** Merge requires a product candidate-review UI; this only performs an already-authorized resolution. */
  mergeRecords(
    access: TreeAccess,
    type: SearchableObjectType,
    primaryHandle: string,
    duplicateHandle: string,
  ) {
    assertTreeCapability(access.role, 'delete');
    if (primaryHandle === duplicateHandle) throw new Error('Cannot merge a record into itself.');
    const collection =
      type === 'person'
        ? genealogyEndpoints.people
        : type === 'family'
          ? genealogyEndpoints.families
          : type === 'place'
            ? genealogyEndpoints.places
            : type === 'source'
              ? genealogyEndpoints.sources
              : type === 'citation'
                ? genealogyEndpoints.citations
                : genealogyEndpoints.events;
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(
        `${collection}${encodeURIComponent(primaryHandle)}/merge/${encodeURIComponent(duplicateHandle)}`,
        token,
        { method: 'POST', body: JSON.stringify(type === 'person' ? { family_merger: true } : {}) },
      ),
    );
  }

  listHistory(access: TreeAccess, options?: HistoryOptions) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsTransaction[]>(historyPath(options), token),
    );
  }

  getTransaction(access: TreeAccess, transactionId: number, snapshots = false) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsTransaction>(
        `/api/transactions/history/${transactionId}${snapshots ? '?old=true&new=true' : ''}`,
        token,
      ),
    );
  }

  objectHistory(
    access: TreeAccess,
    objectClass: string,
    objectHandle: string,
    options: HistoryOptions = {},
  ) {
    assertTreeCapability(access.role, 'read');
    const query = historyPath(options).split('?')[1];
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsObjectChange[]>(
        `/api/transactions/history/objects/${encodeURIComponent(objectClass)}/${encodeURIComponent(objectHandle)}${query ? `?${query}` : ''}`,
        token,
      ),
    );
  }

  previewUndo(access: TreeAccess, transactionId: number) {
    assertTreeCapability(access.role, 'administer');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<Record<string, unknown>>(
        `/api/transactions/history/${transactionId}/undo`,
        token,
      ),
    );
  }

  undoTransaction(access: TreeAccess, transactionId: number, message?: string) {
    assertTreeCapability(access.role, 'administer');
    const params = new URLSearchParams();
    if (message) params.set('message', message);
    const suffix = params.toString();
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<Record<string, unknown>>(
        `/api/transactions/history/${transactionId}/undo?force=false${suffix ? `&${suffix}` : ''}`,
        token,
        { method: 'POST', signal: AbortSignal.timeout(60_000) },
      ),
    );
  }

  importFile(access: TreeAccess, extension: string, file: Blob, mimeType: string, dryRun = false) {
    assertTreeCapability(access.role, 'import');
    const suffix = dryRun ? '?dry_run=true' : '';
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<ImportResult>(
        `/api/importers/${safeExtension(extension)}/file${suffix}`,
        token,
        {
          method: 'POST',
          body: file,
          headers: { 'Content-Type': mimeType },
        },
      ),
    );
  }

  createExport(access: TreeAccess, extension: string, options?: GedcomExportOptions) {
    assertTreeCapability(access.role, 'export');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<ExportResult>(exportPath(extension, options), token, { method: 'POST' }),
    );
  }

  getTask(access: TreeAccess, taskId: string) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<Record<string, unknown>>(`/api/tasks/${encodeURIComponent(taskId)}`, token),
    );
  }

  listBackups(access: TreeAccess) {
    assertTreeCapability(access.role, 'administer');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsBackup[]>('/api/backups/', token),
    );
  }

  createBackup(access: TreeAccess) {
    assertTreeCapability(access.role, 'administer');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsBackup>('/api/backups/', token, { method: 'POST' }),
    );
  }

  restoreBackup(access: TreeAccess, backupId: string, options?: RestoreOptions) {
    assertTreeCapability(access.role, 'administer');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<Record<string, unknown>>(restorePath(backupId, options), token, {
        method: 'POST',
      }),
    );
  }

  /** A Gramps family owns parental and child references; preserve other fields from the caller. */
  linkParents(
    access: TreeAccess,
    family: GrampsFamily,
    fatherHandle?: string,
    motherHandle?: string,
  ) {
    return this.updateFamily(access, family.handle, {
      ...family,
      ...(fatherHandle === undefined ? {} : { father_handle: fatherHandle }),
      ...(motherHandle === undefined ? {} : { mother_handle: motherHandle }),
    });
  }

  linkChild(access: TreeAccess, family: GrampsFamily, childHandle: string) {
    const children = family.child_ref_list ?? [];
    if (children.some((child) => child.ref === childHandle)) return Promise.resolve(family);
    return this.updateFamily(access, family.handle, {
      ...family,
      child_ref_list: [...children, { ref: childHandle }],
    });
  }

  listRecordsByType(access: TreeAccess, type: 'event' | 'place' | 'source' | 'citation') {
    return this.listRecords(access, this.endpointFor(type));
  }

  createRecordByType(
    access: TreeAccess,
    type: 'event' | 'place' | 'source' | 'citation',
    record: Record<string, unknown>,
  ) {
    return this.createRecord(access, this.endpointFor(type), record);
  }

  getRecordByType(
    access: TreeAccess,
    type: 'event' | 'place' | 'source' | 'citation',
    handle: string,
  ) {
    return this.getRecord(access, this.endpointFor(type), handle);
  }

  updateRecordByType(
    access: TreeAccess,
    type: 'event' | 'place' | 'source' | 'citation',
    handle: string,
    record: Record<string, unknown>,
  ) {
    return this.updateRecord(access, this.endpointFor(type), handle, record);
  }

  /** Attach an existing media object without discarding the record's other references. */
  async attachMedia(
    access: TreeAccess,
    type: 'person' | 'family' | 'event' | 'place' | 'source' | 'citation',
    recordHandle: string,
    mediaHandle: string,
  ) {
    assertTreeCapability(access.role, 'media');
    const endpoint = this.endpointFor(type);
    const record = await this.getRecord(access, endpoint, recordHandle);
    const media = await this.getMedia(access, mediaHandle);
    if (!canReadRecord(access.role, record) || !canReadRecord(access.role, media))
      throw new Error('TREE_ACCESS_DENIED');
    const mediaList = Array.isArray(record.media_list) ? record.media_list : [];
    if (
      mediaList.some(
        (reference) =>
          reference &&
          typeof reference === 'object' &&
          (reference as { ref?: unknown }).ref === mediaHandle,
      )
    )
      return record;
    return this.updateRecord(access, endpoint, recordHandle, {
      ...record,
      media_list: [...mediaList, { ref: mediaHandle }],
    });
  }

  private endpointFor(type: 'person' | 'family' | 'event' | 'place' | 'source' | 'citation') {
    if (type === 'person') return genealogyEndpoints.people;
    if (type === 'family') return genealogyEndpoints.families;
    if (type === 'event') return genealogyEndpoints.events;
    if (type === 'place') return genealogyEndpoints.places;
    if (type === 'source') return genealogyEndpoints.sources;
    return genealogyEndpoints.citations;
  }

  private listRecords(access: TreeAccess, endpoint: string) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord[]>(endpoint, token),
    );
  }

  private getRecord(access: TreeAccess, endpoint: string, handle: string) {
    assertTreeCapability(access.role, 'read');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(entityEndpoint(endpoint, handle), token),
    );
  }

  private createRecord(access: TreeAccess, endpoint: string, record: Record<string, unknown>) {
    assertTreeCapability(access.role, 'edit');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(endpoint, token, {
        method: 'POST',
        body: JSON.stringify(record),
      }),
    );
  }

  private updateRecord(
    access: TreeAccess,
    endpoint: string,
    handle: string,
    record: Record<string, unknown>,
  ) {
    assertTreeCapability(access.role, 'edit');
    return this.broker.withTreeSession(access, (token) =>
      grampsRequest<GrampsRecord>(entityEndpoint(endpoint, handle), token, {
        method: 'PUT',
        body: JSON.stringify(record),
      }),
    );
  }
}
