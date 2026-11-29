(() => {
  'use strict';
  if (window.__cfOwnerInfo) return;
  window.__cfOwnerInfo = true;
  const originalName = 'Анненков Михаил Владимирович';
  const originalInn = '434501171692';
  // Keep the original template so later updates never rewrite the owner's text as HTML.
  const templates = new WeakMap();
  let owner;
  function apply(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    if (root.nodeType === Node.TEXT_NODE) nodes.push(root);
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (node.parentElement?.closest('script,style,textarea,input,[contenteditable],#comments,#comment-section,.comment,.composer')) continue;
      let template = templates.get(node);
      if (!template && (node.data.includes(originalName) || node.data.includes(originalInn))) {
        template = node.data;
        templates.set(node, template);
      }
      if (!template) continue;
      const value = template.split(originalName).join(owner.name).split(originalInn).join(owner.inn);
      if (value !== node.data) node.data = value;
    }
  }
  async function refresh() {
    try {
      const response = await fetch('/api/info', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      if (typeof data.name !== 'string' || !/^\d{10}(\d{2})?$/.test(data.inn)) return;
      owner = data;
      apply(document.body);
    } catch { /* Leave the existing legal details visible if the service is unavailable. */ }
  }
  function start() {
    new MutationObserver(records => {
      if (!owner) return;
      for (const record of records) {
        if (record.type === 'characterData') apply(record.target);
        else for (const node of record.addedNodes) apply(node);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
    refresh();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();
