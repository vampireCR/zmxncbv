/* Mounts the reusable virtual list into the legacy feed and direct-message views. */
(() => {
  'use strict';
  let chatList = null, feedList = null, blogList = null, lastRender = 0;
  const destroy = list => { if (list) { try { list.destroy(); } catch (_) {} } };
  function asNode(html, className) {
    const template = document.createElement('template');
    template.innerHTML = String(html || '');
    const wrapper = document.createElement('div'); wrapper.className = className;
    wrapper.append(template.content);
    return wrapper;
  }
  function mount() {
    if (!window.ABVirtualList || typeof ResizeObserver === 'undefined') {
      const feedFallback = document.getElementById('ab-feed-virtual');
      if (feedFallback && Array.isArray(window.__AB_FEED_DATA) && typeof window.__AB_FEED_RENDER === 'function') feedFallback.innerHTML = window.__AB_FEED_DATA.map(window.__AB_FEED_RENDER).join('');
      const mbFallback = document.getElementById('mb');
      if (mbFallback && Array.isArray(window.__AB_CHAT_VIRTUAL_ROWS) && window.__AB_CHAT_VIRTUAL_ROWS.length) mbFallback.innerHTML = window.__AB_CHAT_VIRTUAL_ROWS.map(row => row.html).join('');
      return;
    }
    const feed = document.getElementById('ab-feed-virtual');
    if (feed && Array.isArray(window.__AB_FEED_DATA) && typeof window.__AB_FEED_RENDER === 'function') {
      if (feedList && feedList.el === feed) { feedList.setItems(window.__AB_FEED_DATA); }
      else { destroy(feedList); feedList = new window.ABVirtualList({
        container: feed, items: window.__AB_FEED_DATA, estimate: 360, overscan: 4, windowScroll: true,
        key: item => item.id,
        renderItem: item => asNode(window.__AB_FEED_RENDER(item), 'ab-virtual-row')
      }); }
    } else { destroy(feedList); feedList = null; }

    const blogHost = document.getElementById('tg-bl-virtual');
    const blogRows = window.__AB_BLOG_DATA;
    if (blogHost && Array.isArray(blogRows) && blogRows.length && typeof window.__AB_BLOG_RENDER === 'function') {
      if (blogList && blogList.el === blogHost) blogList.setItems(blogRows);
      else {
        destroy(blogList);
        blogList = new window.ABVirtualList({
          container: blogHost, items: blogRows, estimate: 220, overscan: 4, windowScroll: true,
          key: item => String(item.a?.id || '') + ':' + String(item.e?.id || ''),
          renderItem: item => {
            const node = asNode(window.__AB_BLOG_RENDER(item), 'ab-virtual-row');
            const card = node.querySelector('.bcard');
            if (card) card.addEventListener('click', () => window.__AB_BLOG_OPEN?.(card.dataset.blogId));
            return node;
          }
        });
      }
    } else { destroy(blogList); blogList = null; }

    const mb = document.getElementById('mb');
    const chat = document.getElementById('ab-chat-virtual');
    const rows = window.__AB_CHAT_VIRTUAL_ROWS;
    if (mb && chat && Array.isArray(rows) && rows.length && rows.length <= 300) {
      destroy(chatList); chatList = null;
      if (!chat.querySelector('.bm')) chat.innerHTML = rows.map(row => row.html).join('');
    } else if (mb && chat && Array.isArray(rows) && rows.length) {
      if (chatList && chatList.el === mb) { chatList.setItems(window.__AB_CHAT_VIRTUAL_ROWS); }
      else { destroy(chatList); chatList = new window.ABVirtualList({
        container: mb, items: window.__AB_CHAT_VIRTUAL_ROWS, estimate: 76, overscan: 12, initialScroll: 'none',
        key: item => item.id,
        renderItem: item => asNode(item.html, 'ab-virtual-row')
      }); }
    } else { destroy(chatList); chatList = null; }
    lastRender = Date.now();
  }
  const original = window.render;
  if (typeof original === 'function') {
    window.render = function () {
      const result = original.apply(this, arguments);
      mount();
      return result;
    };
  }
  window.addEventListener('load', () => requestAnimationFrame(mount), { once: true });
  window.addEventListener('pagehide', () => { destroy(chatList); destroy(feedList); destroy(blogList); chatList = feedList = blogList = null; }, { once: true });
  window.ABVirtualViews = Object.freeze({ refresh: mount, refreshBlogs: mount, get lastRenderAt() { return lastRender; } });
})();
