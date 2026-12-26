/* Apple Book variable-height virtual list. Supports element scrolling and document/window scrolling. */
(() => {
  'use strict';
  class ABVirtualList {
    constructor({ container, items = [], estimate = 80, overscan = 8, renderItem, key = (_, i) => i, windowScroll = false, initialScroll = 'bottom' }) {
      if (!container || typeof renderItem !== 'function') throw new TypeError('container and renderItem are required');
      if (typeof ResizeObserver === 'undefined') throw new Error('ResizeObserver is required for virtual lists.');
      this.el = container; this.items = items || []; this.estimate = Math.max(24, estimate); this.overscan = Math.max(2, overscan);
      this.renderItem = renderItem; this.key = key; this.windowScroll = !!windowScroll; this.initialScroll = initialScroll;
      this.heights = new Map(); this.prefix = [0]; this.frame = 0; this.destroyed = false; this.firstRender = true; this.dirty = true; this.lastStart = -1; this.lastEnd = -1; this.pendingBottom = false; this.pendingAnchor = null;
      this.top = document.createElement('div'); this.bottom = document.createElement('div');
      this.top.setAttribute('aria-hidden', 'true'); this.bottom.setAttribute('aria-hidden', 'true');
      this.content = document.createElement('div'); this.content.className = 'ab-virtual-window';
      this.el.replaceChildren(this.top, this.content, this.bottom);
      this.onScroll = () => this.schedule();
      if (this.windowScroll) { window.addEventListener('scroll', this.onScroll, { passive: true }); window.addEventListener('resize', this.onScroll, { passive: true }); }
      else this.el.addEventListener('scroll', this.onScroll, { passive: true });
      this.resize = new ResizeObserver(entries => {
        let changed = false;
        const wasAtBottom = !this.windowScroll && this.el.scrollHeight - this.el.scrollTop - this.el.clientHeight < 96;
        const anchor = this.captureAnchor();
        for (const entry of entries) {
          const key = entry.target.dataset.abVirtualKey;
          if (key != null && this.indexByKey.has(key)) {
            const measured = entry.borderBoxSize?.[0]?.blockSize || entry.contentRect.height;
            const next = Math.max(24, Math.ceil(measured * 100) / 100);
            if (Math.abs((this.heights.get(key) || this.estimate) - next) > 0.75) { this.heights.set(key, next); changed = true; }
          }
        }
        if (changed) {
          this.rebuildPrefix(); this.dirty = true;
          if (wasAtBottom) { this.pendingBottom = true; this.pendingAnchor = null; }
          else { this.pendingAnchor = anchor; this.pendingBottom = false; }
          this.schedule();
        }
      });
      this.indexByKey = new Map();
      this.rebuildPrefix(); this.render();
    }
    height(i) { return this.heights.get(String(this.key(this.items[i], i))) || this.estimate; }
    rebuildPrefix() {
      const p = new Array(this.items.length + 1); p[0] = 0;
      this.indexByKey = new Map();
      for (let i = 0; i < this.items.length; i++) { const key = String(this.key(this.items[i], i)); this.indexByKey.set(key, i); p[i + 1] = p[i] + this.height(i); }
      this.prefix = p;
    }
    offset(i) { return this.prefix[Math.max(0, Math.min(this.items.length, i))] || 0; }
    lowerBound(value) {
      let lo = 0, hi = this.items.length;
      while (lo < hi) { const mid = (lo + hi) >>> 1; if (this.prefix[mid + 1] <= value) lo = mid + 1; else hi = mid; }
      return lo;
    }
    viewport() {
      if (!this.windowScroll) return { y: this.el.scrollTop, h: this.el.clientHeight };
      const rect = this.el.getBoundingClientRect(), top = Math.max(0, rect.top), bottom = Math.min(window.innerHeight, rect.bottom);
      return { y: Math.max(0, top - rect.top), h: Math.max(1, bottom - top) };
    }
    captureAnchor() {
      if (!this.items.length) return null;
      const { y } = this.viewport();
      const index = Math.max(0, Math.min(this.items.length - 1, this.lowerBound(y)));
      const itemStart = this.offset(index);
      const rect = this.el.getBoundingClientRect();
      const viewportOffset = this.windowScroll ? rect.top + itemStart : itemStart - this.el.scrollTop;
      return { key: String(this.key(this.items[index], index)), index, viewportOffset };
    }
    restoreAnchor(anchor) {
      if (!anchor || !this.items.length) return;
      let index = this.indexByKey.get(anchor.key);
      if (index == null) index = Math.max(0, Math.min(this.items.length - 1, anchor.index || 0));
      const itemStart = this.offset(index);
      if (this.windowScroll) {
        const currentOffset = this.el.getBoundingClientRect().top + itemStart;
        const delta = currentOffset - anchor.viewportOffset;
        if (Math.abs(delta) > 0.5 && Number.isFinite(delta)) window.scrollBy(0, delta);
      } else {
        const nextTop = Math.max(0, itemStart - anchor.viewportOffset);
        if (Number.isFinite(nextTop) && Math.abs(this.el.scrollTop - nextTop) > 0.5) this.el.scrollTop = nextTop;
      }
    }
    schedule() { if (this.frame || this.destroyed) return; this.frame = requestAnimationFrame(() => { this.frame = 0; this.render(); }); }
    setItems(items) {
      const nearBottom = !this.windowScroll && this.el.scrollHeight - this.el.scrollTop - this.el.clientHeight < 96;
      const anchor = this.captureAnchor();
      const next = items || [], keep = new Set(next.map((item, i) => String(this.key(item, i))));
      for (const key of this.heights.keys()) if (!keep.has(key)) this.heights.delete(key);
      this.items = next; this.rebuildPrefix(); this.dirty = true;
      this.pendingBottom = nearBottom; this.pendingAnchor = nearBottom ? null : anchor;
      this.schedule();
    }
    render() {
      if (this.destroyed) return;
      const { y, h } = this.viewport(), total = this.offset(this.items.length);
      const start = Math.max(0, this.lowerBound(Math.max(0, y - this.overscan * this.estimate)) - this.overscan);
      const end = Math.min(this.items.length, this.lowerBound(y + h + this.overscan * this.estimate) + this.overscan + 1);
      this.top.style.height = this.offset(start) + 'px';
      this.bottom.style.height = Math.max(0, total - this.offset(end)) + 'px';
      if (this.dirty || start !== this.lastStart || end !== this.lastEnd) {
        this.resize.disconnect();
        const fragment = document.createDocumentFragment();
        for (let i = start; i < end; i++) {
          const node = this.renderItem(this.items[i], i);
          if (!(node instanceof HTMLElement)) continue;
          node.dataset.abVirtualIndex = String(i); node.dataset.abVirtualKey = String(this.key(this.items[i], i));
          fragment.append(node); this.resize.observe(node);
        }
        this.content.replaceChildren(fragment);
        this.lastStart = start; this.lastEnd = end; this.dirty = false;
      }
      if (this.firstRender && !this.windowScroll && this.initialScroll === 'bottom') this.pendingBottom = true;
      if (!this.windowScroll && this.pendingBottom) {
        this.el.scrollTop = this.el.scrollHeight;
        this.pendingBottom = false;
        this.pendingAnchor = null;
      } else if (this.pendingAnchor) {
        const anchor = this.pendingAnchor;
        this.pendingAnchor = null;
        this.restoreAnchor(anchor);
      }
      this.firstRender = false;
    }
    destroy() {
      if (this.destroyed) return; this.destroyed = true; cancelAnimationFrame(this.frame); this.resize.disconnect();
      if (this.windowScroll) { window.removeEventListener('scroll', this.onScroll); window.removeEventListener('resize', this.onScroll); }
      else this.el.removeEventListener('scroll', this.onScroll);
    }
  }
  window.ABVirtualList = ABVirtualList;
})();
