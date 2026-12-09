export function parsePagination(query = {}, allowedSortFields = ['id'], defaultSort = 'id:desc') {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10) || 20;
  const limit = Math.min(100, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;

  const sortParam = typeof query.sort === 'string' && query.sort.includes(':') ? query.sort : defaultSort;
  const [rawField, rawDir] = sortParam.split(':');
  const sortField = allowedSortFields.includes(rawField) ? rawField : allowedSortFields[0];
  const sortDir = rawDir === 'asc' ? 'asc' : 'desc';

  return {
    page,
    limit,
    skip,
    orderBy: { [sortField]: sortDir },
  };
}

export function buildMeta(page, limit, total) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
