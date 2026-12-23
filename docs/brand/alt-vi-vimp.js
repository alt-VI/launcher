/*
 * alt:VI NUI rebrand injection for the VI:MP frontend.
 *
 * Works inside any WebView2/NUI page served by the VI:MP client: it injects
 * alt-vi-vimp.css and retitles the document. Loaded automatically when the
 * launcher deploys the alt:VI connection mod.
 */
(function () {
  'use strict';
  if (window.__ALT_VI_BRAND__) return;
  window.__ALT_VI_BRAND__ = true;

  function inject() {
    if (!document.getElementById('alt-vi-theme')) {
      var link = document.createElement('link');
      link.id = 'alt-vi-theme';
      link.rel = 'stylesheet';
      link.href = 'alt-vi-vimp.css';
      (document.head || document.documentElement).appendChild(link);
    }
    if (document.title && !/alt:VI/.test(document.title)) {
      document.title = document.title.replace(/VI:MP|vimp/gi, 'alt:VI');
    }
    document.documentElement.setAttribute('data-alt-vi', 'true');
  }

  function rebrandText(root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentElement;
      if (!parent || parent.closest('script, style, textarea, input, code, pre, [contenteditable]')) continue;
      if (/VI:MP/i.test(node.nodeValue)) node.nodeValue = node.nodeValue.replace(/VI:MP/gi, 'alt:VI');
    }
  }

  function start() {
    inject();
    rebrandText(document.body);
    new MutationObserver(function (records) {
      records.forEach(function (record) {
        if (record.type === 'characterData' && record.target.parentElement) rebrandText(record.target.parentElement);
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) rebrandText(node);
          else if (node.nodeType === 3 && node.parentElement) rebrandText(node.parentElement);
        });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
