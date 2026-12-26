/* Apple Book runtime HTML sink guard.
 * Sanitizes legacy HTML-string templates at the DOM boundary while preserving the app's
 * narrowly-scoped delegated/inline action API. This is defense-in-depth, not a substitute
 * for migrating templates to createElement/textContent or for a CSP/Trusted Types rollout.
 */
(() => {
  'use strict';
  const nativeHTML = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  const nativeOuter = Object.getOwnPropertyDescriptor(Element.prototype, 'outerHTML');
  const nativeAdjacent = Element.prototype.insertAdjacentHTML;
  if (!nativeHTML?.set || window.__AB_XSS_GUARD__) return;
  window.__AB_XSS_GUARD__ = true;

  const dangerousTags = new Set(['SCRIPT','TEMPLATE','FRAME','FRAMESET','OBJECT','EMBED','APPLET','BASE','META','LINK','STYLE','FOREIGNOBJECT','ANIMATE','ANIMATEMOTION','ANIMATETRANSFORM','SET']);
  const TG_ACTIONS = new Set(['back','bl','blocked','blogNew','blogPrompt','data','edit','fc','fk','km','layouts','my','passcode','power','privacy','saved','tab','two','usage']);
  // The legacy dispatcher has a finite action surface. Do not allow arbitrary A('anything')
  // calls from user-controlled markup, even though A itself is not JavaScript eval.
  const APP_ACTIONS = new Set(['acc','addf','appr','at','ban','banner','bcast','block','cm','dec','dele','delg','delme','delp','deluser','ev','exp','ft','fwdto','go','imp','jg','like','login','mcancel','mclear','mdelall','mdelme','medit','mfwd','mke','mkg','modr','mrep','mrx','msel','mute','nall','nclear','ndel','ndelread','nf','nopen','nread','nstar','out','pf','poke','post','pw','rdone','reg','regtog','rep','rmpic','rpw','saveset','send','setrank','susp','theme','unban','unf','ver','wipe','words']);
  const ARG = String.raw`(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|-?(?:\d+(?:\.\d+)?)|true|false|null|this\.value)`;
  const A_CALL = new RegExp(String.raw`^A\s*\(\s*(['"])([A-Za-z0-9_-]+)\1(?:\s*,\s*${ARG}(?:\s*,\s*${ARG})*)?\s*\)$`);
  const TG_CALL = new RegExp(String.raw`^TG\.(?:${Array.from(TG_ACTIONS).join('|')})\s*\(\s*(?:${ARG}(?:\s*,\s*${ARG})*)?\s*\)$`);
  const safeCall = value => {
    const v = String(value || '').trim();
    const app = A_CALL.exec(v);
    if (app) return APP_ACTIONS.has(app[2]);
    return TG_CALL.test(v) || /^ABLoadOlder\s*\(\s*\)$/.test(v);
  };
  const safeAction = value => {
    const v = String(value || '').trim();
    if (safeCall(v) || v === 'picUp(this)' || v === 'TG.fc(this.value)' || v === 'TG.fk(this.value)') return true;
    for (const prefix of ['event.preventDefault();','event.stopPropagation();']) {
      if (v.startsWith(prefix) && safeCall(v.slice(prefix.length))) return true;
    }
    let match = /^if\(event\.key===['"]Enter['"]\)(A\s*\([\s\S]*\)|TG\.[\s\S]*)$/.exec(v);
    if (match && safeCall(match[1])) return true;
    match = /^if\(event\.key===['"]Enter['"]&&!event\.shiftKey\)\{event\.preventDefault\(\);(A\s*\([\s\S]*\)|TG\.[\s\S]*)\}$/.exec(v);
    if (match && safeCall(match[1])) return true;
    // These exact legacy handlers update local search/status views; arbitrary assignments stay blocked.
    if (/^AQ=this\.value;\$\(['"]#(?:st|status)['"]\)\.innerHTML=stRows\(\)$/.test(v)) return true;
    if (/^AQ=this\.value;\$\(['"]#ut['"]\)\.innerHTML=utab\(\)$/.test(v)) return true;
    return false;
  };
  const safeURL = (value, attr) => {
    const raw = String(value || '').trim().replace(/[\u0000-\u0020]+/g, '');
    if (!raw) return true;
    if (raw[0] === '#') return true;
    if (attr === 'src' && (/^data:image\/(?:png|jpeg|gif|webp|avif);base64,[a-z0-9+/=]+$/i.test(raw) || /^data:audio\/(?:webm|ogg|mp4|aac|mpeg|wav);base64,[a-z0-9+/=]+$/i.test(raw))) return true;
    if (/^(?:blob:)/i.test(raw)) return attr === 'src';
    if (/^(?:https?:|mailto:|tel:)/i.test(raw)) return true;
    if (/^(?:javascript:|vbscript:|data:|file:|filesystem:)/i.test(raw)) return false;
    try { const u = new URL(raw, document.baseURI); return u.origin === location.origin && !/^javascript:/i.test(u.protocol); }
    catch (_) { return false; }
  };
  let parserPolicy = null, outputPolicy = null;
  if (window.trustedTypes) {
    try {
      parserPolicy = window.trustedTypes.createPolicy('applebook-parser', { createHTML: input => input });
      outputPolicy = window.trustedTypes.createPolicy('applebook-sanitized', { createHTML: input => input });
    } catch (error) { console.warn('AppleBook Trusted Types policies could not be created:', error); }
  }
  const parserHTML = value => parserPolicy ? parserPolicy.createHTML(value) : value;
  const outputHTML = value => outputPolicy ? outputPolicy.createHTML(value) : value;

  function clean(markup) {
    const source = String(markup ?? '');
    if (!/[<>]/.test(source)) return source;
    const parsed = new DOMParser().parseFromString(parserHTML('<!doctype html><body>' + source), 'text/html');
    const body = parsed.body;
    for (const el of Array.from(body.querySelectorAll('*'))) {
      if (dangerousTags.has(String(el.tagName).toUpperCase()) || String(el.tagName).toUpperCase() === 'SVG' && el.querySelector('script,foreignObject')) { el.remove(); continue; }
      // The profile music player is the only permitted frame. Reconstruct its URL and
      // attributes rather than trusting any caller-supplied iframe markup.
      if (el.tagName === 'IFRAME') {
        let embed = null;
        try {
          const candidate = new URL(el.getAttribute('src') || '', document.baseURI);
          const match = candidate.pathname.match(/^\/embed\/([A-Za-z0-9_-]{11})$/);
          if (candidate.protocol === 'https:' && candidate.hostname === 'www.youtube-nocookie.com' && !candidate.port && !candidate.username && !candidate.password && match) {
            const id = match[1];
            embed = 'https://www.youtube-nocookie.com/embed/' + id + '?enablejsapi=1&playsinline=1&controls=0&modestbranding=1&rel=0&loop=1&playlist=' + id;
          }
        } catch (_) {}
        if (!embed) { el.remove(); continue; }
        for (const attr of Array.from(el.attributes)) el.removeAttribute(attr.name);
        el.setAttribute('class', 'profile-player');
        el.setAttribute('title', 'Music player');
        el.setAttribute('loading', 'lazy');
        el.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
        el.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
        el.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
        el.setAttribute('src', embed);
        continue;
      }
      for (const attr of Array.from(el.attributes)) {
        const name = attr.name.toLowerCase(), value = attr.value;
        if (name.startsWith('on')) { if (!safeAction(value)) el.removeAttribute(attr.name); continue; }
        if (['src','href','xlink:href','action','formaction','poster'].includes(name)) {
          if (!safeURL(value, name === 'src' || name === 'poster' ? 'src' : 'href')) el.removeAttribute(attr.name);
          continue;
        }
        if (name === 'srcset' || name === 'srcdoc' || name === 'nonce' || name === 'integrity') { el.removeAttribute(attr.name); continue; }
        if (name === 'style') {
          if (/(?:expression\s*\(|@import|javascript\s*:|behavior\s*:|-moz-binding)/i.test(value)) { el.removeAttribute(attr.name); continue; }
          const probe = parsed.createElement('div'); probe.style.cssText = value;
          for (const prop of Array.from(probe.style)) {
            const cssValue = probe.style.getPropertyValue(prop);
            const urls = [...cssValue.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/ig)];
            if (urls.some(match => !safeURL(match[2], 'src'))) probe.style.removeProperty(prop);
          }
          if (probe.style.cssText) el.setAttribute('style', probe.style.cssText); else el.removeAttribute('style');
        }
      }
      if (el.tagName === 'A' && el.getAttribute('target') === '_blank') {
        const rel = new Set((el.getAttribute('rel') || '').split(/\s+/).filter(Boolean)); rel.add('noopener'); rel.add('noreferrer'); el.setAttribute('rel', [...rel].join(' '));
      }
    }
    return body.innerHTML;
  }

  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: nativeHTML.configurable,
    enumerable: nativeHTML.enumerable,
    get: nativeHTML.get,
    set(value) { nativeHTML.set.call(this, outputHTML(clean(value))); }
  });
  if (nativeOuter?.set) Object.defineProperty(Element.prototype, 'outerHTML', {
    configurable: nativeOuter.configurable, enumerable: nativeOuter.enumerable, get: nativeOuter.get,
    set(value) { nativeOuter.set.call(this, outputHTML(clean(value))); }
  });
  Element.prototype.insertAdjacentHTML = function(position, text) { return nativeAdjacent.call(this, position, outputHTML(clean(text))); };

  const nativeSetAttribute = Element.prototype.setAttribute;
  const nativeSetAttributeNS = Element.prototype.setAttributeNS;
  function allowedAttribute(name, value) {
    const attr = String(name || '').toLowerCase();
    if (attr.startsWith('on')) return safeAction(value);
    if (['src','href','xlink:href','action','formaction','poster'].includes(attr)) {
      if (!safeURL(value, attr === 'src' || attr === 'poster' ? 'src' : 'href')) return false;
      if (['action','formaction'].includes(attr)) { try { if (new URL(String(value), document.baseURI).origin !== location.origin) return false; } catch (_) { return false; } }
    }
    return !['srcdoc','srcset','nonce','integrity'].includes(attr);
  }
  Element.prototype.setAttribute = function(name, value) {
    if (!allowedAttribute(name, value)) return;
    return nativeSetAttribute.call(this, name, value);
  };
  if (nativeSetAttributeNS) Element.prototype.setAttributeNS = function(namespace, name, value) {
    const local = String(name || '').split(':').pop();
    if (!allowedAttribute(local, value)) return;
    return nativeSetAttributeNS.call(this, namespace, name, value);
  };

  // srcdoc is a direct HTML parser sink; the application does not need it.
  const srcdocDescriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'srcdoc');
  if (srcdocDescriptor?.set) Object.defineProperty(HTMLIFrameElement.prototype, 'srcdoc', {
    configurable: srcdocDescriptor.configurable, enumerable: srcdocDescriptor.enumerable,
    get: srcdocDescriptor.get, set() { /* blocked: no iframe srcdoc use in Apple Book */ }
  });
  const frameSrcDescriptor = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, 'src');
  if (frameSrcDescriptor?.set) Object.defineProperty(HTMLIFrameElement.prototype, 'src', {
    configurable: frameSrcDescriptor.configurable, enumerable: frameSrcDescriptor.enumerable,
    get: frameSrcDescriptor.get,
    set(value) {
      try {
        const u = new URL(String(value || ''), document.baseURI);
        if (u.protocol === 'https:' && u.hostname === 'www.youtube-nocookie.com' && !u.port && !u.username && !u.password && /^\/embed\/[A-Za-z0-9_-]{11}$/.test(u.pathname)) {
          return frameSrcDescriptor.set.call(this, u.href);
        }
      } catch (_) {}
      return frameSrcDescriptor.set.call(this, 'about:blank');
    }
  });

  // Template elements have historically been used as a staging area for string templates.
  // Guard their setter explicitly where the browser exposes a distinct descriptor.
  const templateDescriptor = Object.getOwnPropertyDescriptor(HTMLTemplateElement.prototype, 'innerHTML');
  if (templateDescriptor?.set && templateDescriptor.set !== nativeHTML.set) {
    Object.defineProperty(HTMLTemplateElement.prototype, 'innerHTML', {
      configurable: templateDescriptor.configurable, enumerable: templateDescriptor.enumerable,
      get: templateDescriptor.get,
      set(value) { templateDescriptor.set.call(this, outputHTML(clean(value))); }
    });
  }

  // Range fragments are another HTML injection sink; sanitize before the browser parses them.
  const nativeFragment = Range.prototype.createContextualFragment;
  if (nativeFragment) Range.prototype.createContextualFragment = function(markup) {
    return nativeFragment.call(this, outputHTML(clean(markup)));
  };

  // Harden DOM APIs that can bypass setAttribute() by using reflected properties or Attr nodes.
  function guardProperty(proto, property, policy) {
    if (!proto) return;
    const descriptor = Object.getOwnPropertyDescriptor(proto, property);
    if (!descriptor?.set || !descriptor.configurable) return;
    Object.defineProperty(proto, property, {
      configurable: descriptor.configurable,
      enumerable: descriptor.enumerable,
      get: descriptor.get,
      set(value) {
        const raw = String(value ?? '');
        const decision = policy(raw);
        if (decision === false || decision == null) return;
        return descriptor.set.call(this, decision === true ? value : decision);
      }
    });
  }
  const sameOriginOrSafe = value => safeURL(value, 'href');
  const safeMediaSource = value => safeURL(value, 'src');
  const safeScriptSource = value => {
    try {
      const u = new URL(value, document.baseURI);
      return u.origin === location.origin || (u.protocol === 'https:' && u.hostname === 'cdn.jsdelivr.net' && !u.port && !u.username && !u.password);
    } catch (_) { return false; }
  };
  let scriptURLPolicy = null;
  if (window.trustedTypes) {
    try { scriptURLPolicy = window.trustedTypes.createPolicy('applebook-script-url', { createScriptURL: input => { if (!safeScriptSource(input)) throw new TypeError('Untrusted script URL'); return input; } }); }
    catch (error) { console.warn('AppleBook Trusted Script URL policy could not be created:', error); }
  }
  const trustedScriptSource = value => {
    if (!safeScriptSource(value)) return false;
    return scriptURLPolicy ? scriptURLPolicy.createScriptURL(value) : true;
  };
  guardProperty(HTMLAnchorElement.prototype, 'href', sameOriginOrSafe);
  guardProperty(HTMLAreaElement.prototype, 'href', sameOriginOrSafe);
  guardProperty(HTMLImageElement.prototype, 'src', safeMediaSource);
  guardProperty(HTMLAudioElement.prototype, 'src', safeMediaSource);
  guardProperty(HTMLVideoElement.prototype, 'src', safeMediaSource);
  guardProperty(HTMLVideoElement.prototype, 'poster', safeMediaSource);
  guardProperty(HTMLSourceElement.prototype, 'src', safeMediaSource);
  guardProperty(HTMLTrackElement.prototype, 'src', safeMediaSource);
  guardProperty(HTMLScriptElement.prototype, 'src', trustedScriptSource);
  guardProperty(HTMLLinkElement.prototype, 'href', sameOriginOrSafe);
  guardProperty(HTMLFormElement.prototype, 'action', value => {
    try { return new URL(value, document.baseURI).origin === location.origin; } catch (_) { return false; }
  });
  guardProperty(HTMLInputElement.prototype, 'formAction', value => {
    try { return new URL(value, document.baseURI).origin === location.origin; } catch (_) { return false; }
  });
  guardProperty(HTMLButtonElement.prototype, 'formAction', value => {
    try { return new URL(value, document.baseURI).origin === location.origin; } catch (_) { return false; }
  });
  guardProperty(HTMLObjectElement.prototype, 'data', () => false);
  guardProperty(HTMLBaseElement.prototype, 'href', () => false);

  const nativeSetAttributeNode = Element.prototype.setAttributeNode;
  if (nativeSetAttributeNode) Element.prototype.setAttributeNode = function(attr) {
    if (!attr || !allowedAttribute(attr.name, attr.value)) return null;
    return nativeSetAttributeNode.call(this, attr);
  };
  const nativeSetAttributeNodeNS = Element.prototype.setAttributeNodeNS;
  if (nativeSetAttributeNodeNS) Element.prototype.setAttributeNodeNS = function(attr) {
    if (!attr || !allowedAttribute(attr.name, attr.value)) return null;
    return nativeSetAttributeNodeNS.call(this, attr);
  };
  const namedMap = window.NamedNodeMap?.prototype;
  const nativeNamedSet = namedMap && namedMap.setNamedItem;
  if (nativeNamedSet) namedMap.setNamedItem = function(attr) {
    if (!attr || !allowedAttribute(attr.name, attr.value)) return null;
    return nativeNamedSet.call(this, attr);
  };
  const nativeNamedSetNS = namedMap && namedMap.setNamedItemNS;
  if (nativeNamedSetNS) namedMap.setNamedItemNS = function(attr) {
    if (!attr || !allowedAttribute(attr.name, attr.value)) return null;
    return nativeNamedSetNS.call(this, attr);
  };

  // Prevent legacy document.write parser entry points. Apple Book has no legitimate use for them.
  for (const method of ['write', 'writeln']) {
    try { Object.defineProperty(Document.prototype, method, { configurable: true, value() { throw new DOMException('document.write is disabled by Apple Book security policy.', 'SecurityError'); } }); } catch (_) {}
  }
  // ShadowRoot has its own HTML sink in current browsers; keep it behind the same sanitizer.
  const shadowHTML = window.ShadowRoot && Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'innerHTML');
  if (shadowHTML?.set && shadowHTML.configurable) Object.defineProperty(ShadowRoot.prototype, 'innerHTML', {
    configurable: shadowHTML.configurable, enumerable: shadowHTML.enumerable, get: shadowHTML.get,
    set(value) { shadowHTML.set.call(this, outputHTML(clean(value))); }
  });

  // Keep the exported API deliberately narrow. Sanitized markup is the only HTML string
  // accepted at runtime; text should still use textContent/createElement.
  window.ABSecurity = Object.freeze({ scriptURL: v => { const t = trustedScriptSource(v); return t === true ? v : t; }, sanitizeHTML: clean, safeURL, version: '2.6.0', trustedTypes: !!outputPolicy, trustedScriptURLs: !!scriptURLPolicy, sinksGuarded: ['innerHTML','outerHTML','insertAdjacentHTML','template.innerHTML','Range.createContextualFragment','ShadowRoot.innerHTML','setAttribute','setAttributeNode','NamedNodeMap','reflected URL properties','document.write'] });
})();
