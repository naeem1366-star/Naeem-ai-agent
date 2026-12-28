import { studio } from './_studio44/src/studio/panel.js';
import { catalog } from './_studio44/shared/wardrobe.js';
import { T } from './_studio44/src/core.js';
import { portrait } from './_studio44/src/studio/portrait.js';

let portraitRenderer;

const allItems = catalog.map((item) => item.id);

export function mount(host, profile, saveProfile, close, toast) {
  let current = { ...profile };
  const link = {
    perm: { build: true },
    atlas: { locked: false },
    async call(name, payload) {
      if (name !== 'studio' || payload?.action !== 'state') throw new Error('درخواست شخصیت‌ساز پشتیبانی نمی‌شود.');
      return {
        studio: {
          rev: 1,
          character: current.character || null,
          owned: allItems,
          pocket: 0,
        },
      };
    },
    async change(name, payload) {
      if (name !== 'studio' || payload?.action !== 'save') throw new Error('عملیات خرید و کیف پول در شخصیت‌ساز غیرفعال است.');
      current = { ...current, character: payload.character || null };
      await saveProfile(current);
      return {
        studio: {
          rev: 2,
          character: current.character,
          owned: allItems,
          pocket: 0,
          cloud: 'synced',
        },
      };
    },
  };
  return studio(host, link, {
    open: () => mount(host, current, saveProfile, close, toast),
    close,
    toast,
  });
}

export function renderPortrait(img, character) {
  if (!character) return false;
  if (!portraitRenderer) {
    portraitRenderer = new T.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    portraitRenderer.setSize(128, 128, false);
  }
  portrait(img, character, portraitRenderer);
  return true;
}
