const preferenceKey = 'iphone-duo-review-language';
const picker = document.querySelector('.language-picker');
const trigger = picker.querySelector('.language-trigger');
const menu = picker.querySelector('.language-menu');
const choices = [...menu.querySelectorAll('[data-language]')];
const localizedLinks = document.querySelectorAll('[data-language-link]');
const languageCopy = [trigger.querySelector('.language-flag'), ...document.body.querySelectorAll('[data-en], [data-language-fade]')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let pendingLanguageChange = null;
const fields = [
  ['[data-en]', 'en', null],
  ['[data-en-label]', 'enLabel', 'aria-label'],
  ['[data-en-title]', 'enTitle', 'title'],
  ['[data-en-content]', 'enContent', 'content'],
].flatMap(([selector, key, attribute]) => [...document.querySelectorAll(selector)].map(element => ({
  element,
  attribute,
  vi: attribute ? element.getAttribute(attribute) : element.textContent,
  en: element.dataset[key],
})));

function regionalLanguage() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  if (timeZone === 'Asia/Ho_Chi_Minh' || timeZone === 'Asia/Saigon') return 'vi';
  const tag = navigator.language || 'en';
  try {
    const locale = new Intl.Locale(tag);
    return (locale.region ?? locale.maximize().region) === 'VN' ? 'vi' : 'en';
  } catch {
    return /^vi(?:-|$)/i.test(tag) ? 'vi' : 'en';
  }
}

function preferredLanguage() {
  const requested = new URLSearchParams(location.search).get('lang');
  if (requested === 'vi' || requested === 'en') return requested;
  try {
    const saved = localStorage.getItem(preferenceKey);
    if (saved === 'vi' || saved === 'en') return saved;
  } catch {
    // A regional default also works when storage is unavailable.
  }
  return regionalLanguage();
}

export let language = preferredLanguage();

export function localize(vi, en) {
  return language === 'en' ? en : vi;
}

function applyLanguage(next) {
  const { scrollX: left, scrollY: top } = window;
  language = next;
  document.documentElement.lang = next;
  for (const { element, attribute, vi, en } of fields) {
    const value = localize(vi, en);
    if (attribute) element.setAttribute(attribute, value);
    else element.textContent = value;
  }
  for (const link of localizedLinks) {
    const url = new URL(link.href);
    url.searchParams.set('lang', language);
    link.href = url.href;
  }
  const pickerLabel = localize('Ngôn ngữ', 'Language');
  trigger.setAttribute('aria-label', pickerLabel);
  menu.setAttribute('aria-label', pickerLabel);
  for (const choice of choices) {
    choice.setAttribute('aria-checked', String(choice.dataset.language === next));
  }
  document.dispatchEvent(new Event('reviewlanguagechange'));
  if (window.scrollX !== left || window.scrollY !== top) {
    window.scrollTo({ left, top, behavior: 'instant' });
  }
}

function setMenuOpen(open, restoreFocus = false) {
  if (open && pendingLanguageChange) return;
  menu.inert = !open;
  trigger.setAttribute('aria-expanded', String(open));
  if (open) choices.find(choice => choice.dataset.language === language).focus({ preventScroll: true });
  else if (restoreFocus) trigger.focus({ preventScroll: true });
}

function waitForAnimations(animations) {
  return Promise.allSettled(animations.map(animation => animation.finished));
}

function fadeLanguageCopy(elements, revealing) {
  const opacity = revealing ? [0.32, 1] : [1, 0.32];
  const timing = revealing
    ? { duration: 150, easing: 'ease-out' }
    : { duration: 85, easing: 'ease-in', fill: 'forwards' };
  return elements.map(element => element.animate({ opacity }, timing));
}

async function chooseLanguage(next) {
  setMenuOpen(false, true);
  if (next === language) return;
  const closing = waitForAnimations(menu.getAnimations());
  pendingLanguageChange = closing;
  await closing;
  if (pendingLanguageChange !== closing) return;

  const visibleCopy = reducedMotion.matches ? [] : languageCopy.filter(element => {
    const { top, bottom, left, right, width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0 && bottom > 0 && right > 0 && top < innerHeight && left < innerWidth;
  });
  const fadeOut = fadeLanguageCopy(visibleCopy, false);
  await waitForAnimations(fadeOut);
  if (pendingLanguageChange !== closing) {
    fadeOut.forEach(animation => animation.cancel());
    return;
  }

  const url = new URL(location.href);
  url.searchParams.set('lang', next);
  history.replaceState(history.state, '', url);
  try {
    localStorage.setItem(preferenceKey, next);
  } catch {
    // The URL keeps the language when storage is unavailable.
  }
  applyLanguage(next);
  const fadeIn = fadeLanguageCopy(visibleCopy, true);
  fadeOut.forEach(animation => animation.cancel());
  await waitForAnimations(fadeIn);
  if (pendingLanguageChange === closing) pendingLanguageChange = null;
}

trigger.addEventListener('click', () => setMenuOpen(menu.inert, true));
for (const choice of choices) {
  choice.addEventListener('click', () => chooseLanguage(choice.dataset.language));
}

picker.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.inert) {
    event.preventDefault();
    setMenuOpen(false, true);
    return;
  }

  const current = choices.indexOf(document.activeElement);
  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && current === -1) {
    event.preventDefault();
    setMenuOpen(true);
    return;
  }
  if (current === -1) return;

  const next = {
    ArrowDown: (current + 1) % choices.length,
    ArrowUp: (current + choices.length - 1) % choices.length,
    Home: 0,
    End: choices.length - 1,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  choices[next].focus({ preventScroll: true });
});

picker.addEventListener('focusout', event => {
  if (!picker.contains(event.relatedTarget)) setMenuOpen(false);
});
document.addEventListener('pointerdown', event => {
  if (!menu.inert && !picker.contains(event.target)) setMenuOpen(false);
});

window.addEventListener('popstate', () => {
  pendingLanguageChange = null;
  const next = preferredLanguage();
  if (next !== language) applyLanguage(next);
});

applyLanguage(language);
picker.hidden = false;
