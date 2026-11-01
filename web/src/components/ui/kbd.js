import { h } from '../../lib/dom.js';

// kbd(['⌘', 'K']) → các phím rời, đọc liền bởi trình đọc màn hình
export const kbd = (keys) => h('span.kbd-group', {}, [].concat(keys).map((k) => h('kbd.kbd', {}, k)));
