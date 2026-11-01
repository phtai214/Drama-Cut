// Chữ giao diện luôn đi qua i18n: span có data-i18n để đổi ngôn ngữ không cần dựng lại
import { h } from '../../lib/dom.js';
import { t } from '../../lib/i18n.js';

export function i18nText(key, tag = 'span', props = {}, vars) {
  const dataset = { ...props.dataset, i18n: key };
  if (vars) dataset.i18nVars = JSON.stringify(vars);
  return h(tag, { ...props, dataset }, t(key, vars));
}

// Nhận { labelKey } (chuỗi giao diện) hoặc { label } (dữ liệu như tên file), không nhận cả hai
export const labelNode = ({ labelKey, label }, tag = 'span', props = {}) =>
  labelKey ? i18nText(labelKey, tag, props) : h(tag, props, label ?? '');
