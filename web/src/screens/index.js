import { renderPlaceholder, renderNotFound } from './placeholder.js';

// route → node. Trang dev nạp lười để không vào bundle chính của người dùng.
export async function renderScreen(route) {
  if (route.name === 'dev-components') {
    const { renderComponentsPage } = await import('./dev/components.js');
    return renderComponentsPage();
  }
  if (route.name === 'not-found') return renderNotFound(route.params.path);
  return renderPlaceholder(route.name);
}
