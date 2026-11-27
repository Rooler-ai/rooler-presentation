/**
 * The detail page of one connection: `<list>/<provider_key>?connection=<uuid>`.
 * `listPath` is app-relative (`/settings/integrations`) — `<ScopedLink>`
 * adds the organization and `?company=`. A query already on `listPath` (an
 * already-scoped `?company=a,b`) is kept and `connection` joins it, so the
 * href never carries a second `?` (that would 404 the detail page only when
 * a selection is set). Provider keys are slugs (`quickbooks-sandbox`), so the
 * segment needs no encoding.
 */
export const integrationDetailHref = (
  listPath: string,
  connection: { provider_key: string; uuid: string },
): string => {
  const hashAt = listPath.indexOf("#");
  const beforeHash = hashAt === -1 ? listPath : listPath.slice(0, hashAt);
  const queryAt = beforeHash.indexOf("?");
  const pathname = (queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt)).replace(/\/+$/, "");
  const query = queryAt === -1 ? "" : beforeHash.slice(queryAt + 1);
  const connectionParam = `connection=${encodeURIComponent(connection.uuid)}`;
  // String concat, not URLSearchParams: that would turn the `company` comma into `%2C`.
  const search = query ? `${connectionParam}&${query}` : connectionParam;
  return `${pathname}/${connection.provider_key}?${search}`;
};
