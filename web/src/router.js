// Hash router: #/library #/wizard #/queue #/studio/:id #/hooks #/reports #/settings (+ #/dev/components)
export const SCREENS = ['library', 'wizard', 'queue', 'studio', 'hooks', 'reports', 'settings'];
export const DEFAULT_ROUTE = { name: 'library', params: {} };

export function parseHash(hash) {
  const parts = (hash || '').replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const [first, second] = parts;
  if (!first) return DEFAULT_ROUTE;
  if (first === 'dev' && second === 'components') return { name: 'dev-components', params: {} };
  if (first === 'studio') return { name: 'studio', params: second ? { id: second } : {} };
  if (SCREENS.includes(first) && parts.length === 1) return { name: first, params: {} };
  return { name: 'not-found', params: { path: parts.join('/') } };
}

export function toHash(name, params = {}) {
  if (name === 'dev-components') return '#/dev/components';
  if (name === 'studio' && params.id) return `#/studio/${encodeURIComponent(params.id)}`;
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
