// Hash router: #/library #/wizard #/wizard/:id #/queue #/queue/:jobId #/studio/:id #/hooks #/reports #/reports/:tab #/settings (+ #/dev/components)
export const SCREENS = ['library', 'wizard', 'queue', 'studio', 'hooks', 'reports', 'settings'];
const WITH_ID = ['studio', 'wizard', 'queue', 'reports'];
export const DEFAULT_ROUTE = { name: 'library', params: {} };

export function parseHash(hash) {
  const parts = (hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [first, second] = parts;
  if (!first) return DEFAULT_ROUTE;
  if (first === 'dev' && second === 'components') return { name: 'dev-components', params: {} };
  // studio, wizard, queue nhận thêm một id: #/studio/2026-11-03_GD_b03, #/wizard/gd, #/queue/2026-11-03_GD_b04
  if (WITH_ID.includes(first) && parts.length <= 2) return { name: first, params: second ? { id: second } : {} };
  if (SCREENS.includes(first) && parts.length === 1) return { name: first, params: {} };
  return { name: 'not-found', params: { path: parts.join('/') } };
}

export function toHash(name, params = {}) {
  if (name === 'dev-components') return '#/dev/components';
  if (WITH_ID.includes(name) && params.id) return `#/${name}/${encodeURIComponent(params.id)}`;
  return `#/${name}`;
}

export function startRouter(onChange) {
  const emit = () => onChange(parseHash(location.hash));
  addEventListener('hashchange', emit);
  if (!location.hash) history.replaceState(null, '', toHash(DEFAULT_ROUTE.name));
  emit();
}

export const navigate = (name, params) => {
  location.hash = toHash(name, params);
};
