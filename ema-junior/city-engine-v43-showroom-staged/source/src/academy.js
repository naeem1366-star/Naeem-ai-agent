import { phone } from './phone.js';
export function academy(root, link, { toast, travel }) {
  let cleanup = () => {};
  return {
    open(tab = 'daily') {
      cleanup(); root.replaceChildren();
      const context = {
        root, link, toast, travel,
        profile: { interest: 0 }, v: { list: [] },
        dispose(fn) { cleanup = fn; },
      };
      phone(context, tab, () => {});
    },
    leave() { cleanup(); cleanup = () => {}; root.replaceChildren(); },
  };
}
