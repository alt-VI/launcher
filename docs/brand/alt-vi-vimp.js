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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', inject);
  } else {
    inject();
  }
})();
