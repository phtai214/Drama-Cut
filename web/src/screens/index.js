import { renderPlaceholder, renderNotFound } from './placeholder.js';
import { renderSettings } from './settings/index.js';

// route → node. Trang dev nạp lười để không vào bundle chính của người dùng.
export async function renderScreen(route, ctx) {
  if (route.name === 'dev-components') {
    const { renderComponentsPage } = await import('./dev/components.js');
    return renderComponentsPage();
  }
  if (route.name === 'not-found') return renderNotFound(route.params.path);
  if (route.name === 'settings') return renderSettings(ctx);
  return renderPlaceholder(route.name);
}
