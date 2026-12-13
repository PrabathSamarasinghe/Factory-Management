export function renderApiResourcePath(resourcePath, cursor) {
  const url = new URL(resourcePath, 'https://api.render.com');
  if (cursor) url.searchParams.set('cursor', cursor);
  return `${url.pathname}${url.search}`;
}
