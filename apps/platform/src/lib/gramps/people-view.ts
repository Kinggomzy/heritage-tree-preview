import { personName, type KinPerson } from '../kinship';

const MAX_PAGE_SIZE = 100;

/**
 * Narrows a list of already privacy-filtered people for the client.
 * `view=compact` keeps only what lists and trees need; `page` and `q` paginate and search.
 */
export function listPeopleView(records: Array<Record<string, unknown>>, params: URLSearchParams) {
  const query = (params.get('q') ?? '').trim().toLocaleLowerCase();
  const matches = query
    ? records.filter((record) =>
        personName(record as unknown as KinPerson)
          .toLocaleLowerCase()
          .includes(query),
      )
    : records;
  const page = Number(params.get('page'));
  const paged = Number.isInteger(page) && page > 0;
  const size = Math.min(MAX_PAGE_SIZE, Math.max(1, Number(params.get('pageSize')) || 24));
  const pageCount = Math.max(1, Math.ceil(matches.length / size));
  const current = paged ? Math.min(page, pageCount) : 1;
  const slice = paged ? matches.slice((current - 1) * size, current * size) : matches;
  const items =
    paged || params.get('view') === 'compact'
      ? slice.map(({ handle, gender, primary_name, private: hidden, born, died }) => ({
          handle,
          gender,
          primary_name,
          private: hidden,
          born,
          died,
        }))
      : slice;
  return paged ? { items, total: matches.length, page: current, pageCount } : { items };
}
