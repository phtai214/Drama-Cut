// Lệnh palette ⌘K của Studio (nhóm "Màn này"): đăng ký khi mở màn, tự gỡ khi rời màn.
import { t } from '../../lib/i18n.js';
import { registerCommands } from '../../lib/commands.js';
import { toast } from '../../components/ui/toast.js';
import { openRenderCheck } from './render-check.js';

export function registerStudioCommands({ el, target, scenario, openExport, canExport, events }) {
  const off = registerCommands('screen', () => {
    if (!el.isConnected) {
      off();
      return [];
    }
    const tg = target();
    if (!tg) return [];
    const cmds = [{ id: 'studio-render', group: 'context', label: t('palette.cmd.renderCheck', { name: tg.name }), keywords: ['render', 'preview', 'ban kiem'], icon: 'Film', run: () => openRenderCheck({ ...tg, events }) }];
    const scen = scenario();
    if (scen) {
      cmds.push({ id: 'studio-copy', group: 'context', label: t('palette.cmd.copyScenario', { name: tg.name }), sub: scen, keywords: ['copy', 'scenario'], icon: 'Copy', run: () => navigator.clipboard.writeText(scen).then(() => toast({ messageKey: 'palette.copied', tone: 'ok' }), () => toast({ messageKey: 'hooklab.copyFailed', tone: 'err' })) });
    }
    if (canExport()) cmds.push({ id: 'studio-export', group: 'context', label: t('studio.export.button'), icon: 'FolderOutput', run: openExport });
    return cmds;
  });
  return off;
}
