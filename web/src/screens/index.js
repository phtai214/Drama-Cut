import { renderPlaceholder, renderNotFound } from './placeholder.js';
import { renderSettings } from './settings/index.js';
import { renderLibrary } from './library/index.js';
import { renderWizard } from './wizard/index.js';
import { renderQueue } from './queue/index.js';
import { renderStudio } from './studio/index.js';
import { renderHookLab } from './hook-lab/index.js';
import { renderReports } from './reports/index.js';

// route → node. Trang dev nạp lười để không vào bundle chính của người dùng.
export async function renderScreen(route, ctx) {
  if (route.name === 'dev-components') {
    const { renderComponentsPage } = await import('./dev/components.js');
    return renderComponentsPage();
  }
  if (route.name === 'not-found') return renderNotFound(route.params.path);
  if (route.name === 'settings') return renderSettings(ctx);
  if (route.name === 'library') return renderLibrary(ctx);
  if (route.name === 'wizard') return renderWizard(ctx, route.params);
  if (route.name === 'queue') return renderQueue(ctx, route.params);
  if (route.name === 'studio') return renderStudio(ctx, route.params);
  if (route.name === 'hooks') return renderHookLab(ctx);
  if (route.name === 'reports') return renderReports(ctx, route.params);
  return renderPlaceholder(route.name);
}
