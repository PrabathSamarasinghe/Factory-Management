export function renderServiceUrl(service) {
  const details = service?.serviceDetails || {};
  const detailsUrl = details.url ? String(details.url).replace(/\/$/, '') : null;

  if (detailsUrl) {
    if (/^https?:\/\//i.test(detailsUrl)) return detailsUrl;
    const protocol = service.type === 'private_service' ? 'http' : 'https';
    return `${protocol}://${detailsUrl}`;
  }

  if (service?.type === 'private_service') return `http://${service.name}:10000`;
  const host = service?.slug || service?.name;
  return `https://${host}.onrender.com`;
}
