// Node 25+ has its own `localStorage` global, which is undefined without --localstorage-file and hides the one of jsdom.
if (!globalThis.localStorage) {
  const { jsdom } = globalThis as unknown as { jsdom: { window: Window } };
  Object.defineProperty(globalThis, 'localStorage', {
    value: jsdom.window.localStorage,
    configurable: true
  });
}
