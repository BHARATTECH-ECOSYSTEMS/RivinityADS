/**
 * create_website_wizard.test.mjs
 *
 * Interactive DOM & contract tests for the Google Business Profile-Style
 * 8-Step Split-Screen "Create Website" Onboarding Wizard, Ready-to-Share Handoff,
 * and Editor Business Profile Hydration.
 */

import test, { describe, after } from "node:test";
import assert from "node:assert/strict";
import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const origError = console.error;
console.error = (...args) => {
  if (
    typeof args[0] === "string" &&
    (args[0].includes("useLayoutEffect does nothing on the server") ||
      args[0].includes("React does not recognize"))
  ) {
    return;
  }
  origError.apply(console, args);
};

function createMiniDom() {
  const windowListeners = new Map();

  class MiniEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.key = init.key || "";
      this.button = init.button ?? 0;
      this.bubbles = init.bubbles ?? true;
      this.cancelable = init.cancelable ?? true;
      this.defaultPrevented = false;
      this.target = init.target || null;
      this.currentTarget = null;
      this._stopped = false;
    }
    preventDefault() {
      this.defaultPrevented = true;
    }
    stopPropagation() {
      this._stopped = true;
    }
  }

  class MiniNode {
    constructor(nodeType, nodeName) {
      this.nodeType = nodeType;
      this.nodeName = nodeName;
      this.parentNode = null;
      this.childNodes = [];
      this.ownerDocument = null;
      this._listeners = new Map();
    }
    get firstChild() {
      return this.childNodes[0] || null;
    }
    get nextSibling() {
      if (!this.parentNode) return null;
      const idx = this.parentNode.childNodes.indexOf(this);
      return idx >= 0 ? this.parentNode.childNodes[idx + 1] || null : null;
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      child.ownerDocument = this.ownerDocument;
      this.childNodes.push(child);
      return child;
    }
    insertBefore(newNode, refNode) {
      if (!refNode) return this.appendChild(newNode);
      if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
      const idx = this.childNodes.indexOf(refNode);
      newNode.parentNode = this;
      newNode.ownerDocument = this.ownerDocument;
      if (idx === -1) {
        this.childNodes.push(newNode);
      } else {
        this.childNodes.splice(idx, 0, newNode);
      }
      return newNode;
    }
    removeChild(child) {
      const idx = this.childNodes.indexOf(child);
      if (idx >= 0) {
        this.childNodes.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    dispatchEvent(event) {
      if (!event.target) event.target = this;
      let cur = this;
      while (cur) {
        event.currentTarget = cur;
        const set = cur._listeners.get(event.type);
        if (set) {
          for (const fn of [...set]) fn.call(cur, event);
        }
        if (event._stopped || !event.bubbles) break;
        cur = cur.parentNode;
      }
      return !event.defaultPrevented;
    }
  }

  class MiniComment extends MiniNode {
    constructor(text, doc) {
      super(8, "#comment");
      this.data = String(text || "");
      this.nodeValue = this.data;
      this.ownerDocument = doc;
    }
  }

  class MiniText extends MiniNode {
    constructor(text, doc) {
      super(3, "#text");
      this.data = String(text);
      this.ownerDocument = doc;
    }
    set nodeValue(v) {
      this.data = String(v ?? "");
    }
    get nodeValue() {
      return this.data;
    }
    set textContent(v) {
      this.data = String(v ?? "");
    }
    get textContent() {
      return this.data;
    }
  }

  class MiniElement extends MiniNode {
    constructor(tagName, doc) {
      super(1, tagName.toUpperCase());
      this.tagName = tagName.toUpperCase();
      this.ownerDocument = doc;
      this.attributes = new Map();
      this.style = {};
      this.namespaceURI = "http://www.w3.org/1999/xhtml";
      this._value = "";
      this._checked = false;
      this.files = null;
      this.focused = false;
    }
    get className() {
      return this.attributes.get("class") || "";
    }
    contains(other) {
      let cur = other;
      while (cur) {
        if (cur === this) return true;
        cur = cur.parentNode;
      }
      return false;
    }
    getBoundingClientRect() {
      return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
    }
    set className(val) {
      this.attributes.set("class", String(val));
    }
    get id() {
      return this.attributes.get("id") || "";
    }
    set id(val) {
      this.attributes.set("id", String(val));
    }
    get type() {
      return this.attributes.get("type") || (this.tagName === "BUTTON" ? "submit" : "text");
    }
    set type(val) {
      this.attributes.set("type", String(val));
    }
    get value() {
      return this._value;
    }
    set value(v) {
      this._value = String(v ?? "");
      this.attributes.set("value", this._value);
    }
    get checked() {
      return Boolean(this._checked);
    }
    set checked(v) {
      this._checked = Boolean(v);
      if (this._checked) {
        this.attributes.set("checked", "");
      } else {
        this.attributes.delete("checked");
      }
    }
    get options() {
      return this.querySelectorAll("option");
    }
    setAttribute(name, val) {
      const k = String(name);
      const s = String(val);
      this.attributes.set(k, s);
      if (k === "value") this._value = s;
      if (k === "checked") this._checked = true;
    }
    getAttribute(name) {
      return this.attributes.has(String(name)) ? this.attributes.get(String(name)) : null;
    }
    hasAttribute(name) {
      return this.attributes.has(String(name));
    }
    removeAttribute(name) {
      const k = String(name);
      this.attributes.delete(k);
      if (k === "checked") this._checked = false;
    }
    set textContent(v) {
      this.childNodes = [];
      if (v !== "" && v != null) {
        this.appendChild(new MiniText(v, this.ownerDocument));
      }
    }
    get textContent() {
      return this.childNodes.map((c) => c.textContent).join("");
    }
    set innerHTML(v) {
      this.childNodes = [];
      if (v) this.appendChild(new MiniText(v, this.ownerDocument));
    }
    get innerHTML() {
      return this.textContent;
    }
    focus() {
      this.focused = true;
      this.ownerDocument.activeElement = this;
    }
    blur() {
      this.focused = false;
    }
    click() {
      if (this.getAttribute("type") === "checkbox" || this.getAttribute("type") === "radio") {
        this.checked = !this.checked;
      }
      this.dispatchEvent(new MiniEvent("click", { bubbles: true, cancelable: true, target: this }));
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] || null;
    }
    querySelectorAll(selector) {
      const results = [];
      const walk = (node) => {
        for (const c of node.childNodes) {
          if (c.nodeType === 1) {
            if (matchesSelector(c, selector)) results.push(c);
            walk(c);
          }
        }
      };
      walk(this);
      return results;
    }
  }

  function matchesSelector(el, selector) {
    if (selector.startsWith("#")) return el.id === selector.slice(1);
    if (selector.startsWith(".")) return el.className.split(/\s+/).includes(selector.slice(1));
    const attrMatch = selector.match(/^\[([^=\]]+)="([^"]+)"\]$/);
    if (attrMatch) return el.getAttribute(attrMatch[1]) === attrMatch[2];
    return el.tagName.toLowerCase() === selector.toLowerCase();
  }

  const doc = new MiniNode(9, "#document");
  doc.ownerDocument = doc;
  doc.oninput = null;
  doc.onchange = null;
  doc.onclick = null;
  doc.onkeydown = null;
  doc.onkeyup = null;
  doc.onfocusin = null;
  doc.onfocusout = null;
  doc.onsubmit = null;
  doc.documentElement = new MiniElement("html", doc);
  doc.head = new MiniElement("head", doc);
  doc.body = new MiniElement("body", doc);
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  doc.createElement = (tag) => new MiniElement(tag, doc);
  doc.createElementNS = (_ns, tag) => new MiniElement(tag, doc);
  doc.createTextNode = (text) => new MiniText(text, doc);
  doc.createComment = (text) => new MiniComment(text, doc);
  doc.createDocumentFragment = () => new MiniNode(11, "#document-fragment");
  doc.activeElement = doc.body;
  doc.getElementById = (id) => doc.body.querySelector(`#${id}`);
  doc.querySelector = (sel) => doc.body.querySelector(sel);
  doc.querySelectorAll = (sel) => doc.body.querySelectorAll(sel);
  doc.addEventListener = (t, fn) => MiniNode.prototype.addEventListener.call(doc, t, fn);
  doc.removeEventListener = (t, fn) => MiniNode.prototype.removeEventListener.call(doc, t, fn);

  const win = {
    document: doc,
    location: {
      pathname: "/publisher/websites",
      search: "",
      hash: "",
      origin: "http://localhost:5173",
      href: "http://localhost:5173/publisher/websites",
    },
    history: { replaceState: () => {}, pushState: () => {} },
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      windowListeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      const set = windowListeners.get(event.type);
      if (set) {
        for (const fn of [...set]) fn(event);
      }
      return true;
    },
    scrollTo: () => {},
    HTMLElement: MiniElement,
    HTMLIFrameElement: class HTMLIFrameElement extends MiniElement {},
    HTMLInputElement: class HTMLInputElement extends MiniElement {},
    HTMLTextAreaElement: class HTMLTextAreaElement extends MiniElement {},
    HTMLSelectElement: class HTMLSelectElement extends MiniElement {},
    HTMLButtonElement: class HTMLButtonElement extends MiniElement {},
    Node: MiniNode,
    Element: MiniElement,
    KeyboardEvent: MiniEvent,
    Event: MiniEvent,
    CustomEvent: MiniEvent,
  };
  doc.defaultView = win;

  return { doc, win, MiniEvent };
}

const cleanupFiles = [];

function compileBundle() {
  const bundlePath = path.resolve("./tests/.compiled_create_website_wizard_bundle.mjs");
  const entryPath = path.resolve("./tests/.temp_create_website_wizard_entry.tsx");
  cleanupFiles.push(bundlePath, entryPath);

  const wrapper = `
import React from 'react';
export { React };
export { act } from 'react';
export { createRoot } from 'react-dom/client';
export { MemoryRouter, Routes, Route } from 'react-router-dom';
export { WebsiteList } from '../src/pages/website/WebsiteList';
export { CreateWebsiteWizardModal } from '../src/components/website/CreateWebsiteWizardModal';
export { BusinessQuestionnaireModal } from '../src/components/website/BusinessQuestionnaireModal';
`;

  fs.writeFileSync(entryPath, wrapper, "utf8");
  esbuild.buildSync({
    entryPoints: [entryPath],
    outfile: bundlePath,
    bundle: true,
    format: "esm",
    platform: "node",
    target: "node18",
    jsx: "automatic",
    external: ["react", "react-dom", "react-dom/client", "react-dom/server", "react-router-dom"],
  });

  return pathToFileURL(bundlePath).href;
}

const { doc: globalDoc, win: globalWin, MiniEvent } = createMiniDom();
const prevWindow = globalThis.window;
const prevDocument = globalThis.document;
const prevFetch = globalThis.fetch;
const prevActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT;

globalThis.window = globalWin;
globalThis.document = globalDoc;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

after(() => {
  globalThis.window = prevWindow;
  globalThis.document = prevDocument;
  globalThis.fetch = prevFetch;
  globalThis.IS_REACT_ACT_ENVIRONMENT = prevActEnv;
  for (const f of cleanupFiles) {
    try {
      if (fs.existsSync(f)) fs.unlinkSync(f);
    } catch {}
  }
});

const bundleUrl = compileBundle();
const mod = await import(bundleUrl);
const {
  React,
  act,
  createRoot,
  MemoryRouter,
  WebsiteList,
  CreateWebsiteWizardModal,
  BusinessQuestionnaireModal,
} = mod;

function setNativeValue(el, value) {
  const desc = Object.getOwnPropertyDescriptor(globalWin.HTMLElement.prototype, "value");
  if (desc && typeof desc.set === "function") {
    desc.set.call(el, value);
  } else {
    el.value = value;
  }
}

function setInputValue(el, value) {
  setNativeValue(el, value);
  el.dispatchEvent(new MiniEvent("input", { bubbles: true, target: el }));
  el.dispatchEvent(new MiniEvent("change", { bubbles: true, target: el }));
}

function setSelectValue(el, value) {
  setNativeValue(el, value);
  for (const opt of el.options || []) {
    opt.selected = opt.value === String(value);
  }
  el.dispatchEvent(new MiniEvent("change", { bubbles: true, target: el }));
}

function setFiles(el, files) {
  el.files = files;
  el.dispatchEvent(new MiniEvent("change", { bubbles: true, target: el }));
}

const sampleTemplates = [
  {
    id: "local-business-spotlight",
    name: "Local Business Spotlight",
    description: "Balanced neighborhood profile",
    category: "Business Profile & Local",
    default_theme_config: {},
    is_active: true,
    order_index: 17,
  },
  {
    id: "service-booking-pro",
    name: "Service & Booking Pro",
    description: "Appointment-driven local layout",
    category: "Business Profile & Local",
    default_theme_config: {},
    is_active: true,
    order_index: 18,
  },
  {
    id: "modern-storefront-gallery",
    name: "Modern Storefront & Gallery",
    description: "Photo-forward storefront showcase",
    category: "Business Profile & Local",
    default_theme_config: {},
    is_active: true,
    order_index: 19,
  },
  {
    id: "clean-minimal-profile",
    name: "Clean Minimal Profile",
    description: "Clean minimalist card",
    category: "Business Profile & Local",
    default_theme_config: {},
    is_active: true,
    order_index: 20,
  },
];

describe("Google Business Profile-Style 8-Step Split-Screen Onboarding Wizard", () => {
  test("1. Clicking + Create Website opens Step 1 of 8 with live preview card without auto-triggering geolocation", async () => {
    let geoCalled = 0;
    const prevGeo = globalThis.navigator?.geolocation;
    const origNav = globalThis.navigator;
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: {
        ...(origNav || {}),
        geolocation: {
          getCurrentPosition: () => {
            geoCalled += 1;
          },
        },
      },
    });

    globalThis.fetch = async (url) => {
      if (String(url).includes("/api/v1/website/projects")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      if (String(url).includes("/api/v1/website/templates")) {
        return { ok: true, status: 200, json: async () => sampleTemplates };
      }
      return { ok: true, status: 200, json: async () => ({}) };
    };

    const container = globalDoc.createElement("div");
    globalDoc.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          React.createElement(
            MemoryRouter,
            { initialEntries: ["/publisher/websites"] },
            React.createElement(WebsiteList)
          )
        );
      });

      assert.strictEqual(container.querySelector('[data-testid="create-website-modal"]'), null);
      const openBtn = container.querySelector('[data-testid="create-website-btn"]');
      assert.ok(openBtn, "Create Website button should render");

      await act(async () => {
        openBtn.click();
      });

      assert.ok(container.querySelector('[data-testid="create-website-modal"]'), "Wizard should open on click");
      assert.ok(container.querySelector('[data-testid="wizard-step-1"]'), "Wizard opens on Step 1");
      assert.strictEqual(
        container.querySelector('[data-testid="wizard-step-counter"]').textContent.trim(),
        "Step 1 of 8"
      );
      assert.ok(
        container.querySelector('[data-testid="wizard-live-preview-card"]'),
        "Left live preview card should render"
      );
      // Should NOT show giant single-form Step 2 inputs on Step 1
      assert.strictEqual(container.querySelector('[data-testid="wizard-phone-input"]'), null);
      assert.strictEqual(geoCalled, 0, "Geolocation must NEVER be called automatically on mount or open");
    } finally {
      globalThis.fetch = prevFetch;
      await act(async () => root.unmount());
      if (container.parentNode) container.parentNode.removeChild(container);
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: origNav });
      if (prevGeo !== undefined && origNav) {
        try {
          origNav.geolocation = prevGeo;
        } catch {}
      }
    }
  });

  test("2. Step 1 & Step 3 validation blocks empty advance, updates live preview card, and Back works", async () => {
    const container = globalDoc.createElement("div");
    globalDoc.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          React.createElement(CreateWebsiteWizardModal, {
            isOpen: true,
            templates: sampleTemplates,
            isLoadingTemplates: false,
            selectedTemplate: "local-business-spotlight",
            onSelectTemplate: () => {},
            onPreviewTemplate: () => {},
            onClose: () => {},
            onCreated: () => {},
            checkSlugFn: async (s) => ({ slug: s, available: true, reason: null }),
          })
        );
      });

      // Step 1 empty -> blocked
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });
      assert.ok(container.querySelector('[data-testid="wizard-step-1"]'));
      assert.ok(container.textContent.includes("Official business name is required"));
      assert.ok(container.textContent.includes("Please select a primary business category"));

      // Fill Step 1 -> verify live preview updates immediately
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="create-site-name-input"]'), "Meera Florist");
        setSelectValue(container.querySelector('[data-testid="wizard-category-select"]'), "retail_store");
      });
      assert.strictEqual(
        container.querySelector('[data-testid="live-preview-business-name"]').textContent.trim(),
        "Meera Florist"
      );
      assert.strictEqual(
        container.querySelector('[data-testid="live-preview-category"]').textContent.trim(),
        "Retail Store"
      );

      // Advance to Step 2
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });
      assert.ok(container.querySelector('[data-testid="wizard-step-2"]'));
      assert.strictEqual(
        container.querySelector('[data-testid="wizard-step-counter"]').textContent.trim(),
        "Step 2 of 8"
      );

      // Fill Step 2 address -> advance to Step 3
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="wizard-street-input"]'), "14 Floral Lane");
        setInputValue(container.querySelector('[data-testid="wizard-city-input"]'), "Jaipur");
      });
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });
      assert.ok(container.querySelector('[data-testid="wizard-step-3"]'));

      // Step 3 empty phone -> blocked
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });
      assert.ok(container.querySelector('[data-testid="wizard-step-3"]'));
      assert.ok(container.textContent.includes("direct business phone number is required"));

      // Enter valid phone -> updates live preview & Back returns to Step 2
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="wizard-phone-input"]'), "+91 98290 55443");
      });
      assert.strictEqual(
        container.querySelector('[data-testid="live-preview-phone"]').textContent.trim(),
        "+91 98290 55443"
      );

      await act(async () => {
        container.querySelector('[data-testid="wizard-back-btn"]').click();
      });
      assert.ok(container.querySelector('[data-testid="wizard-step-2"]'));
    } finally {
      await act(async () => root.unmount());
      if (container.parentNode) container.parentNode.removeChild(container);
    }
  });

  test("3. Step 2 Physical vs Service Area toggle, manual entry without geolocation, granted & PERMISSION_DENIED", async () => {
    let geoCallCount = 0;
    let shouldDeny = false;
    const mockGeo = {
      getCurrentPosition: (success, error) => {
        geoCallCount += 1;
        if (shouldDeny) {
          error({ code: 1, message: "User denied Geolocation" });
        } else {
          success({ coords: { latitude: 12.9716, longitude: 77.5946, accuracy: 20 } });
        }
      },
    };

    const container = globalDoc.createElement("div");
    globalDoc.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          React.createElement(CreateWebsiteWizardModal, {
            isOpen: true,
            templates: sampleTemplates,
            isLoadingTemplates: false,
            selectedTemplate: "local-business-spotlight",
            onSelectTemplate: () => {},
            onPreviewTemplate: () => {},
            onClose: () => {},
            onCreated: () => {},
            geolocationApi: mockGeo,
            reverseGeocodeFn: async (lat, lon) => ({
              resolved: true,
              latitude: lat,
              longitude: lon,
              street_address: "42 MG Road",
              city: "Bengaluru",
              state_region: "Karnataka",
              postal_code: "560001",
              country: "IN",
            }),
            checkSlugFn: async (s) => ({ slug: s, available: true, reason: null }),
          })
        );
      });

      // Step 1 -> Step 2
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="create-site-name-input"]'), "Kaveri Spices");
        setSelectValue(container.querySelector('[data-testid="wizard-category-select"]'), "retail_store");
      });
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Manual entry first
      await act(async () => {
        container.querySelector('[data-testid="location-manual-btn"]').click();
        setInputValue(container.querySelector('[data-testid="wizard-street-input"]'), "100 Church Street");
      });
      assert.strictEqual(geoCallCount, 0);

      // Explicit click Use My Current Location (granted)
      await act(async () => {
        container.querySelector('[data-testid="detect-location-btn"]').click();
      });
      assert.strictEqual(geoCallCount, 1);
      assert.ok(
        container.querySelector('[data-testid="geo-coordinates-preview"]').textContent.includes("12.97160, 77.59460")
      );
      assert.strictEqual(container.querySelector('[data-testid="wizard-city-input"]').value, "Bengaluru");
      assert.strictEqual(container.querySelector('[data-testid="wizard-street-input"]').value, "100 Church Street");

      // Switch to Service Area mode cleanly
      await act(async () => {
        container.querySelector('[data-testid="location-type-service-btn"]').click();
      });
      assert.ok(container.querySelector('[data-testid="service-area-fields"]'));

      // PERMISSION_DENIED error fallback
      shouldDeny = true;
      await act(async () => {
        container.querySelector('[data-testid="detect-location-btn"]').click();
      });
      assert.strictEqual(geoCallCount, 2);
      assert.ok(
        container.querySelector('[data-testid="geolocation-feedback"]').textContent.includes("Location permission was denied")
      );
    } finally {
      await act(async () => root.unmount());
      if (container.parentNode) container.parentNode.removeChild(container);
    }
  });

  test("4. Steps 4-8 support Skip for now, 750-char cap, verification privacy, template selection & Ready-to-Share screen", async () => {
    const submittedPayloads = [];
    const uploadedAssets = [];
    let publishedCalls = 0;

    const container = globalDoc.createElement("div");
    globalDoc.body.appendChild(container);
    const root = createRoot(container);

    try {
      await act(async () => {
        root.render(
          React.createElement(CreateWebsiteWizardModal, {
            isOpen: true,
            templates: sampleTemplates,
            isLoadingTemplates: false,
            selectedTemplate: "local-business-spotlight",
            onSelectTemplate: () => {},
            onPreviewTemplate: () => {},
            onClose: () => {},
            onCreated: () => {},
            checkSlugFn: async (s) => ({ slug: s, available: true, reason: null }),
            createProjectFn: async (payload) => {
              submittedPayloads.push(payload);
              return { id: 301, status: 0, ...payload };
            },
            uploadAssetFn: async (projectId, assetPayload) => {
              uploadedAssets.push({ projectId, assetPayload });
              return {
                project_id: projectId,
                asset: {
                  path: assetPayload.kind === "logo" ? "business/logo/logo.png" : "_private/verification/v.mp4",
                  size_bytes: 12,
                  content_type: assetPayload.kind === "logo" ? "image/png" : "video/mp4",
                  is_private: assetPayload.kind === "verification_video",
                },
                business_profile: {},
              };
            },
            publishProjectFn: async (id) => {
              publishedCalls += 1;
              return { id, version_number: 1 };
            },
            getPreviewTokenFn: async () => ({
              preview_token: "tok_abc",
              preview_url: "/preview/tok_abc",
              expires_in: 900,
            }),
          })
        );
      });

      // Step 1
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="create-site-name-input"]'), "Sunrise Bakery");
        setSelectValue(container.querySelector('[data-testid="wizard-category-select"]'), "cafe");
      });
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Step 2
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="wizard-street-input"]'), "12 Park Avenue");
        setInputValue(container.querySelector('[data-testid="wizard-city-input"]'), "Pune");
      });
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Step 3
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="wizard-phone-input"]'), "+91 98220 11223");
        setInputValue(container.querySelector('[data-testid="wizard-website-url-input"]'), "https://sunrisebakery.in");
      });
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Step 4: Copy Monday to Mon-Fri, then advance
      assert.ok(container.querySelector('[data-testid="wizard-step-4"]'));
      await act(async () => {
        setInputValue(container.querySelector('[data-testid="hours-opens-monday"]'), "08:30");
        setInputValue(container.querySelector('[data-testid="hours-closes-monday"]'), "21:00");
      });
      await act(async () => {
        container.querySelector('[data-testid="copy-monday-weekdays-btn"]').click();
      });
      assert.strictEqual(container.querySelector('[data-testid="hours-opens-wednesday"]').value, "08:30");
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Step 5: Enforce strict 750-char limit & live counter
      assert.ok(container.querySelector('[data-testid="wizard-step-5"]'));
      const descEl = container.querySelector('[data-testid="wizard-description-input"]');
      await act(async () => {
        setInputValue(descEl, "A".repeat(820));
      });
      assert.strictEqual(descEl.value.length, 750);
      assert.strictEqual(
        container.querySelector('[data-testid="business-description-counter"]').textContent.trim(),
        "750 / 750 characters"
      );
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Step 6: Logo upload
      assert.ok(container.querySelector('[data-testid="wizard-step-6"]'));
      const logoBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const fakeLogo = new File([logoBytes], "sunrise-logo.png", { type: "image/png" });
      await act(async () => {
        setFiles(container.querySelector('[data-testid="wizard-logo-input"]'), [fakeLogo]);
      });
      await act(async () => {
        container.querySelector('[data-testid="wizard-next-step-btn"]').click();
      });

      // Step 7: Privacy badge + Skip for now works cleanly
      assert.ok(container.querySelector('[data-testid="wizard-step-7"]'));
      assert.ok(
        container
          .querySelector('[data-testid="verification-privacy-badge"]')
          .textContent.includes("never displayed on your public landing page")
      );
      assert.ok(container.querySelector('[data-testid="wizard-skip-step-btn"]'));
      await act(async () => {
        container.querySelector('[data-testid="wizard-skip-step-btn"]').click();
      });

      // Step 8: 4 Landing templates visible and hydrated dynamically with business name
      assert.ok(container.querySelector('[data-testid="wizard-step-8"]'));
      const cardSpotlight = container.querySelector('[data-testid="template-card-local-business-spotlight"]');
      const cardBooking = container.querySelector('[data-testid="template-card-service-booking-pro"]');
      const cardGallery = container.querySelector('[data-testid="template-card-modern-storefront-gallery"]');
      const cardMinimal = container.querySelector('[data-testid="template-card-clean-minimal-profile"]');
      assert.ok(cardSpotlight && cardBooking && cardGallery && cardMinimal, "All 4 GBP templates must render");
      assert.ok(cardBooking.textContent.includes("Sunrise Bakery"), "Template card shows user business name");

      await act(async () => {
        cardBooking.click();
      });
      await act(async () => {
        container.querySelector('[data-testid="submit-create-website-btn"]').click();
      });

      assert.strictEqual(submittedPayloads.length, 1);
      const p = submittedPayloads[0];
      assert.strictEqual(p.template_id, "service-booking-pro");
      assert.strictEqual(p.business_profile.business_name, "Sunrise Bakery");
      assert.strictEqual(p.business_profile.business_description.length, 750);
      assert.strictEqual(p.business_profile.verification_status, "unverified");
      assert.strictEqual(uploadedAssets.length, 1);
      assert.strictEqual(publishedCalls, 1);

      // Ready-to-Share screen with preview iframe + shareable URL + customize CTA
      const readyScreen = container.querySelector('[data-testid="wizard-ready-screen"]');
      assert.ok(readyScreen, "Ready-to-Share screen should appear immediately after creation");
      assert.ok(readyScreen.textContent.includes("Your Landing Page is Ready!"));
      assert.ok(
        container.querySelector('[data-testid="ready-shareable-url"]').textContent.includes("/sites/sunrise-bakery")
      );
      const iframe = container.querySelector('[data-testid="ready-preview-iframe"]');
      assert.ok(iframe, "Live Preview iframe should render");
      assert.strictEqual(
        iframe.getAttribute("sandbox"),
        "allow-scripts allow-forms",
        "Must preserve opaque-origin iframe sandboxing"
      );
      assert.ok(container.querySelector('[data-testid="ready-copy-share-link-btn"]'));
      assert.ok(container.querySelector('[data-testid="ready-open-editor-btn"]'));
    } finally {
      await act(async () => root.unmount());
      if (container.parentNode) container.parentNode.removeChild(container);
    }
  });

  test("5. BusinessQuestionnaireModal hydrates persisted Business Profile fields in Website Editor", async () => {
    const container = globalDoc.createElement("div");
    globalDoc.body.appendChild(container);
    const root = createRoot(container);

    const persistedProfile = {
      business_name: "Vertex Dental Care",
      category: "health_clinic",
      business_category: "health_clinic",
      description: "Comprehensive family dental clinic in Indiranagar.",
      business_description: "Comprehensive family dental clinic in Indiranagar.",
      location_type: "physical_address",
      location_source: "auto_detected",
      phone: "+91 80 4111 2233",
      website_url: "https://vertexdental.in",
      geo_coordinates: { latitude: 12.9784, longitude: 77.6408 },
      nap: {
        phone: "+91 80 4111 2233",
        street_address: "100 Feet Road",
        city: "Bengaluru",
        state_region: "Karnataka",
        postal_code: "560038",
        country: "IN",
      },
      logo_asset: {
        path: "business/logo/logo_ab12.png",
        filename: "logo.png",
        size_bytes: 1200,
        content_type: "image/png",
      },
      verification_method: "video",
      verification_status: "pending_review",
    };

    try {
      await act(async () => {
        root.render(
          React.createElement(BusinessQuestionnaireModal, {
            isOpen: true,
            projectId: 55,
            projectName: "Vertex Dental Care",
            initialProfile: persistedProfile,
            onClose: () => {},
            onComplete: () => {},
          })
        );
      });

      const inputValues = container.querySelectorAll("input").map((el) => el.value);
      const textareaValues = container.querySelectorAll("textarea").map((el) => el.value);
      assert.ok(inputValues.includes("Vertex Dental Care"));
      assert.ok(textareaValues.includes("Comprehensive family dental clinic in Indiranagar."));
      assert.ok(container.textContent.includes("pending_review") || container.textContent.includes("PENDING_REVIEW"));
      assert.ok(container.textContent.includes("logo.png"));
      assert.ok(container.textContent.includes("50 / 750 characters"));
    } finally {
      globalThis.fetch = prevFetch;
      await act(async () => root.unmount());
      if (container.parentNode) container.parentNode.removeChild(container);
    }
  });
});
