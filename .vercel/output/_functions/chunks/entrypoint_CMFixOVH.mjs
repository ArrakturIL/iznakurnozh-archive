import '@vercel/routing-utils';
import nodePath from 'node:path';
import colors from 'piccolore';
import { d as defineMiddleware, N as NOOP_MIDDLEWARE_HEADER, A as AstroError, E as EndpointDidNotReturnAResponse, R as REROUTABLE_STATUS_CODES, a as REROUTE_DIRECTIVE_HEADER, i as isPropagatingHint, g as getPropagationHint$1, M as MissingMediaQueryDirective, b as NoMatchingImport, e as escapeHTML, c as bufferPropagatedHead, f as isHeadAndContent, h as isRenderTemplateResult, O as OnlyResponseCanBeReturned, j as isPromise, p as promiseWithResolvers, k as encoder, l as ResponseSentError, m as chunkToByteArray, n as chunkToString, o as chunkToByteArrayOrString, t as toAttributeString, q as markHTMLString, r as renderSlotToString, u as maybeRenderHead, v as containsServerDirective, F as Fragment, w as renderChild, x as renderSlots, S as ServerIslandComponent, y as createAstroComponentInstance, z as Renderer, B as NoMatchingRenderer, C as formatList, D as NoClientOnlyHint, G as internalSpreadAttributes, H as voidElementNames, I as renderTemplate, J as createRenderInstruction, K as renderElement$1, L as SlotString, P as mergeSlotInstructions, Q as HTMLString, T as isHTMLString, U as isRenderInstruction, V as isAstroComponentInstance, W as isRenderInstance, X as renderCspContent, Y as isNode, Z as isDeno, _ as addAttribute, $ as decryptString, a0 as createSlotValueFromString, a1 as DEFAULT_404_COMPONENT, a2 as DEFAULT_404_ROUTE, a3 as default404Instance, a4 as removeTrailingForwardSlash, a5 as getParams, a6 as prependForwardSlash, a7 as decodeKey, a8 as UnableToLoadLogger, a9 as RouteCache, s as sequence, aa as ActionNotFoundError, ab as ReservedSlotName, ac as pipelineSymbol, ad as shouldAppendForwardSlash, ae as REDIRECT_STATUS_CODES, af as ActionsReturnedInvalidDataError, ag as ROUTE_TYPE_HEADER, ah as appendForwardSlash, ai as i18nNoLocaleFoundInPath, aj as MiddlewareNoDataOrNextCalled, ak as MiddlewareNotAResponse, al as CacheNotEnabled, am as ASTRO_ERROR_HEADER, an as REWRITE_DIRECTIVE_HEADER_KEY, ao as REWRITE_DIRECTIVE_HEADER_VALUE, ap as validateAndDecodePathname, aq as collapseDuplicateSlashes, ar as ForbiddenRewrite, as as copyRequest, at as setOriginPathname, au as isRoute404, av as isRoute500, aw as joinPaths, ax as collapseDuplicateLeadingSlashes, ay as originPathnameSymbol, az as generateCspDigest, aA as ASTRO_GENERATOR, aB as PrerenderClientAddressNotAvailable, aC as ClientAddressNotAvailable, aD as StaticClientAddressNotAvailable, aE as routeHasHtmlExtension, aF as getCustom404Route, aG as MultiLevelEncodingError, aH as appSymbol, aI as getProps, aJ as fetchStateSymbol, aK as AstroResponseHeadersReassigned, aL as responseSentSymbol$1, aM as getOriginPathname, aN as LocalsReassigned, aO as INTERNAL_RESPONSE_HEADERS, aP as isInternalPath, aQ as collapseDuplicateTrailingSlashes, aR as hasFileExtension, aS as removeLeadingForwardSlash, aT as getRouteGenerator, aU as SessionStorageInitError, aV as SessionStorageSaveError, aW as LocalsNotAnObject, aX as clientAddressSymbol, aY as fileExtension, aZ as slash, a_ as routeIsRedirect, a$ as routeIsFallback, b0 as getFallbackRoute, b1 as findRouteToRewrite } from './sequence_DKaz5dyz.mjs';
import { parse, stringify as stringify$1, unflatten as unflatten$1 } from 'devalue';
import { serialize, parse as parse$1 } from 'cookie';
import { clsx } from 'clsx';
import { escape } from 'html-escaper';
import { createStorage } from 'unstorage';

const NOOP_ACTIONS_MOD = {
  server: {}
};

const FORM_CONTENT_TYPES = [
  "application/x-www-form-urlencoded",
  "multipart/form-data",
  "text/plain"
];
const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];
function createOriginCheckMiddleware() {
  return defineMiddleware((context, next) => {
    const { request, url, isPrerendered } = context;
    if (isPrerendered) {
      return next();
    }
    if (SAFE_METHODS.includes(request.method)) {
      return next();
    }
    const isSameOrigin = request.headers.get("origin") === url.origin;
    const hasContentType = request.headers.has("content-type");
    if (hasContentType) {
      const formLikeHeader = hasFormLikeHeader(request.headers.get("content-type"));
      if (formLikeHeader && !isSameOrigin) {
        return new Response(`Cross-site ${request.method} form submissions are forbidden`, {
          status: 403
        });
      }
    } else {
      if (!isSameOrigin) {
        return new Response(`Cross-site ${request.method} form submissions are forbidden`, {
          status: 403
        });
      }
    }
    return next();
  });
}
function hasFormLikeHeader(contentType) {
  if (contentType) {
    for (const FORM_CONTENT_TYPE of FORM_CONTENT_TYPES) {
      if (contentType.toLowerCase().includes(FORM_CONTENT_TYPE)) {
        return true;
      }
    }
  }
  return false;
}

const NOOP_MIDDLEWARE_FN = async (_ctx, next) => {
  const response = await next();
  response.headers.set(NOOP_MIDDLEWARE_HEADER, "true");
  return response;
};

const RedirectComponentInstance = {
  default() {
    return new Response(null, {
      status: 301
    });
  }
};
const RedirectSinglePageBuiltModule = {
  page: () => Promise.resolve(RedirectComponentInstance),
  onRequest: (_, next) => next()
};

async function renderEndpoint(mod, context, isPrerendered, logger) {
  const { request, url } = context;
  const method = request.method.toUpperCase();
  let handler = mod[method] ?? mod["ALL"];
  if (!handler && method === "HEAD" && mod["GET"]) {
    handler = mod["GET"];
  }
  if (isPrerendered && !["GET", "HEAD"].includes(method)) {
    logger.warn(
      "router",
      `${url.pathname} ${colors.bold(
        method
      )} requests are not available in static endpoints. Mark this page as server-rendered (\`export const prerender = false;\`) or update your config to \`output: 'server'\` to make all your pages server-rendered by default.`
    );
  }
  if (handler === void 0) {
    logger.warn(
      "router",
      `No API Route handler exists for the method "${method}" for the route "${url.pathname}".
Found handlers: ${Object.keys(mod).map((exp) => JSON.stringify(exp)).join(", ")}
` + ("all" in mod ? `One of the exported handlers is "all" (lowercase), did you mean to export 'ALL'?
` : "")
    );
    return new Response(null, { status: 404 });
  }
  if (typeof handler !== "function") {
    logger.error(
      "router",
      `The route "${url.pathname}" exports a value for the method "${method}", but it is of the type ${typeof handler} instead of a function.`
    );
    return new Response(null, { status: 500 });
  }
  let response = await handler.call(mod, context);
  if (!response || response instanceof Response === false) {
    throw new AstroError(EndpointDidNotReturnAResponse);
  }
  if (REROUTABLE_STATUS_CODES.includes(response.status)) {
    try {
      response.headers.set(REROUTE_DIRECTIVE_HEADER, "no");
    } catch (err) {
      if (err.message?.includes("immutable")) {
        response = new Response(response.body, response);
        response.headers.set(REROUTE_DIRECTIVE_HEADER, "no");
      } else {
        throw err;
      }
    }
  }
  if (method === "HEAD") {
    return new Response(null, response);
  }
  return response;
}

const AstroJSX = "astro:jsx";
function isVNode(vnode) {
  return vnode && typeof vnode === "object" && vnode[AstroJSX];
}

function isAstroComponentFactory(obj) {
  return obj == null ? false : obj.isAstroComponentFactory === true;
}
function isAPropagatingComponent(result, factory) {
  return isPropagatingHint(getPropagationHint(result, factory));
}
function getPropagationHint(result, factory) {
  return getPropagationHint$1(result, factory);
}

const PROP_TYPE = {
  Value: 0,
  JSON: 1,
  // Actually means Array
  RegExp: 2,
  Date: 3,
  Map: 4,
  Set: 5,
  BigInt: 6,
  URL: 7,
  Uint8Array: 8,
  Uint16Array: 9,
  Uint32Array: 10,
  Infinity: 11
};
function serializeArray(value, metadata = {}, parents = /* @__PURE__ */ new WeakSet()) {
  if (parents.has(value)) {
    throw new Error(`Cyclic reference detected while serializing props for <${metadata.displayName} client:${metadata.hydrate}>!

Cyclic references cannot be safely serialized for client-side usage. Please remove the cyclic reference.`);
  }
  parents.add(value);
  const serialized = value.map((v) => {
    return convertToSerializedForm(v, metadata, parents);
  });
  parents.delete(value);
  return serialized;
}
function serializeObject(value, metadata = {}, parents = /* @__PURE__ */ new WeakSet()) {
  if (parents.has(value)) {
    throw new Error(`Cyclic reference detected while serializing props for <${metadata.displayName} client:${metadata.hydrate}>!

Cyclic references cannot be safely serialized for client-side usage. Please remove the cyclic reference.`);
  }
  parents.add(value);
  const serialized = Object.fromEntries(
    Object.entries(value).map(([k, v]) => {
      return [k, convertToSerializedForm(v, metadata, parents)];
    })
  );
  parents.delete(value);
  return serialized;
}
function convertToSerializedForm(value, metadata = {}, parents = /* @__PURE__ */ new WeakSet()) {
  const tag = Object.prototype.toString.call(value);
  switch (tag) {
    case "[object Date]": {
      return [PROP_TYPE.Date, value.toISOString()];
    }
    case "[object RegExp]": {
      return [PROP_TYPE.RegExp, value.source];
    }
    case "[object Map]": {
      return [PROP_TYPE.Map, serializeArray(Array.from(value), metadata, parents)];
    }
    case "[object Set]": {
      return [PROP_TYPE.Set, serializeArray(Array.from(value), metadata, parents)];
    }
    case "[object BigInt]": {
      return [PROP_TYPE.BigInt, value.toString()];
    }
    case "[object URL]": {
      return [PROP_TYPE.URL, value.toString()];
    }
    case "[object Array]": {
      return [PROP_TYPE.JSON, serializeArray(value, metadata, parents)];
    }
    case "[object Uint8Array]": {
      return [PROP_TYPE.Uint8Array, Array.from(value)];
    }
    case "[object Uint16Array]": {
      return [PROP_TYPE.Uint16Array, Array.from(value)];
    }
    case "[object Uint32Array]": {
      return [PROP_TYPE.Uint32Array, Array.from(value)];
    }
    default: {
      if (value !== null && typeof value === "object") {
        return [PROP_TYPE.Value, serializeObject(value, metadata, parents)];
      }
      if (value === Number.POSITIVE_INFINITY) {
        return [PROP_TYPE.Infinity, 1];
      }
      if (value === Number.NEGATIVE_INFINITY) {
        return [PROP_TYPE.Infinity, -1];
      }
      if (value === void 0) {
        return [PROP_TYPE.Value];
      }
      return [PROP_TYPE.Value, value];
    }
  }
}
function serializeProps(props, metadata) {
  const serialized = JSON.stringify(serializeObject(props, metadata));
  return serialized;
}

const transitionDirectivesToCopyOnIsland = Object.freeze([
  "data-astro-transition-scope",
  "data-astro-transition-persist",
  "data-astro-transition-persist-props"
]);
function extractDirectives(inputProps, clientDirectives) {
  let extracted = {
    isPage: false,
    hydration: null,
    props: {},
    propsWithoutTransitionAttributes: {}
  };
  for (const [key, value] of Object.entries(inputProps)) {
    if (key.startsWith("server:")) {
      if (key === "server:root") {
        extracted.isPage = true;
      }
    }
    if (key.startsWith("client:")) {
      if (!extracted.hydration) {
        extracted.hydration = {
          directive: "",
          value: "",
          componentUrl: "",
          componentExport: { value: "" }
        };
      }
      switch (key) {
        case "client:component-path": {
          extracted.hydration.componentUrl = value;
          break;
        }
        case "client:component-export": {
          extracted.hydration.componentExport.value = value;
          break;
        }
        // This is a special prop added to prove that the client hydration method
        // was added statically.
        case "client:component-hydration": {
          break;
        }
        case "client:display-name": {
          break;
        }
        default: {
          extracted.hydration.directive = key.split(":")[1];
          extracted.hydration.value = value;
          if (!clientDirectives.has(extracted.hydration.directive)) {
            const hydrationMethods = Array.from(clientDirectives.keys()).map((d) => `client:${d}`).join(", ");
            throw new Error(
              `Error: invalid hydration directive "${key}". Supported hydration methods: ${hydrationMethods}`
            );
          }
          if (extracted.hydration.directive === "media" && typeof extracted.hydration.value !== "string") {
            throw new AstroError(MissingMediaQueryDirective);
          }
          break;
        }
      }
    } else {
      extracted.props[key] = value;
      if (!transitionDirectivesToCopyOnIsland.includes(key)) {
        extracted.propsWithoutTransitionAttributes[key] = value;
      }
    }
  }
  for (const sym of Object.getOwnPropertySymbols(inputProps)) {
    extracted.props[sym] = inputProps[sym];
    extracted.propsWithoutTransitionAttributes[sym] = inputProps[sym];
  }
  return extracted;
}
async function generateHydrateScript(scriptOptions, metadata) {
  const { renderer, result, astroId, props, attrs } = scriptOptions;
  const { hydrate, componentUrl, componentExport } = metadata;
  if (!componentExport.value) {
    throw new AstroError({
      ...NoMatchingImport,
      message: NoMatchingImport.message(metadata.displayName)
    });
  }
  const island = {
    children: "",
    props: {
      // This is for HMR, probably can avoid it in prod
      uid: astroId
    }
  };
  if (attrs) {
    for (const [key, value] of Object.entries(attrs)) {
      island.props[key] = escapeHTML(value);
    }
  }
  island.props["component-url"] = await result.resolve(decodeURI(componentUrl));
  if (renderer.clientEntrypoint) {
    island.props["component-export"] = componentExport.value;
    island.props["renderer-url"] = await result.resolve(
      decodeURI(renderer.clientEntrypoint.toString())
    );
    island.props["props"] = escapeHTML(serializeProps(props, metadata));
  }
  island.props["ssr"] = "";
  island.props["client"] = hydrate;
  let beforeHydrationUrl = await result.resolve("astro:scripts/before-hydration.js");
  if (beforeHydrationUrl.length) {
    island.props["before-hydration-url"] = beforeHydrationUrl;
  }
  island.props["opts"] = escapeHTML(
    JSON.stringify({
      name: metadata.displayName,
      value: metadata.hydrateArgs || ""
    })
  );
  transitionDirectivesToCopyOnIsland.forEach((name) => {
    if (typeof props[name] !== "undefined") {
      island.props[name] = props[name];
    }
  });
  return island;
}

/**
 * shortdash - https://github.com/bibig/node-shorthash
 *
 * @license
 *
 * (The MIT License)
 *
 * Copyright (c) 2013 Bibig <bibig@me.com>
 *
 * Permission is hereby granted, free of charge, to any person
 * obtaining a copy of this software and associated documentation
 * files (the "Software"), to deal in the Software without
 * restriction, including without limitation the rights to use,
 * copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the
 * Software is furnished to do so, subject to the following
 * conditions:
 *
 * The above copyright notice and this permission notice shall be
 * included in all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES
 * OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
 * NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT
 * HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
 * WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
 * FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR
 * OTHER DEALINGS IN THE SOFTWARE.
 */
const dictionary = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXY";
const binary = dictionary.length;
function bitwise(str) {
  let hash = 0;
  if (str.length === 0) return hash;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    hash = (hash << 5) - hash + ch;
    hash = hash & hash;
  }
  return hash;
}
function shorthash(text) {
  let num;
  let result = "";
  let integer = bitwise(text);
  const sign = integer < 0 ? "Z" : "";
  integer = Math.abs(integer);
  while (integer >= binary) {
    num = integer % binary;
    integer = Math.floor(integer / binary);
    result = dictionary[num] + result;
  }
  if (integer > 0) {
    result = dictionary[integer] + result;
  }
  return sign + result;
}

const DOCTYPE_EXP = /<!doctype html/i;
async function renderToString(result, componentFactory, props, children, isPage = false, route) {
  const templateResult = await callComponentAsTemplateResultOrResponse(
    result,
    componentFactory,
    props,
    children,
    route
  );
  if (templateResult instanceof Response) return templateResult;
  let str = "";
  let renderedFirstPageChunk = false;
  if (isPage) {
    await bufferHeadContent(result);
  }
  const destination = {
    write(chunk) {
      if (isPage && !renderedFirstPageChunk) {
        renderedFirstPageChunk = true;
        if (!result.partial && !DOCTYPE_EXP.test(String(chunk))) {
          const doctype = result.compressHTML ? "<!DOCTYPE html>" : "<!DOCTYPE html>\n";
          str += doctype;
        }
      }
      if (chunk instanceof Response) return;
      str += chunkToString(result, chunk);
    }
  };
  await templateResult.render(destination);
  return str;
}
async function renderToReadableStream(result, componentFactory, props, children, isPage = false, route) {
  const templateResult = await callComponentAsTemplateResultOrResponse(
    result,
    componentFactory,
    props,
    children,
    route
  );
  if (templateResult instanceof Response) return templateResult;
  let renderedFirstPageChunk = false;
  if (isPage) {
    await bufferHeadContent(result);
  }
  return new ReadableStream({
    start(controller) {
      const destination = {
        write(chunk) {
          if (isPage && !renderedFirstPageChunk) {
            renderedFirstPageChunk = true;
            if (!result.partial && !DOCTYPE_EXP.test(String(chunk))) {
              const doctype = result.compressHTML ? "<!DOCTYPE html>" : "<!DOCTYPE html>\n";
              controller.enqueue(encoder.encode(doctype));
            }
          }
          if (chunk instanceof Response) {
            throw new AstroError({
              ...ResponseSentError
            });
          }
          const bytes = chunkToByteArray(result, chunk);
          controller.enqueue(bytes);
        }
      };
      (async () => {
        try {
          await templateResult.render(destination);
          controller.close();
        } catch (e) {
          if (AstroError.is(e) && !e.loc) {
            e.setLocation({
              file: route?.component
            });
          }
          setTimeout(() => controller.error(e), 0);
        }
      })();
    },
    cancel() {
      result.cancelled = true;
    }
  });
}
async function callComponentAsTemplateResultOrResponse(result, componentFactory, props, children, route) {
  const factoryResult = await componentFactory(result, props, children);
  if (factoryResult instanceof Response) {
    return factoryResult;
  } else if (isHeadAndContent(factoryResult)) {
    if (!isRenderTemplateResult(factoryResult.content)) {
      throw new AstroError({
        ...OnlyResponseCanBeReturned,
        message: OnlyResponseCanBeReturned.message(
          route?.route,
          typeof factoryResult
        ),
        location: {
          file: route?.component
        }
      });
    }
    return factoryResult.content;
  } else if (!isRenderTemplateResult(factoryResult)) {
    throw new AstroError({
      ...OnlyResponseCanBeReturned,
      message: OnlyResponseCanBeReturned.message(route?.route, typeof factoryResult),
      location: {
        file: route?.component
      }
    });
  }
  return factoryResult;
}
async function bufferHeadContent(result) {
  await bufferPropagatedHead(result);
}
async function renderToAsyncIterable(result, componentFactory, props, children, isPage = false, route) {
  const templateResult = await callComponentAsTemplateResultOrResponse(
    result,
    componentFactory,
    props,
    children,
    route
  );
  if (templateResult instanceof Response) return templateResult;
  let renderedFirstPageChunk = false;
  if (isPage) {
    await bufferHeadContent(result);
  }
  let error = null;
  let next = null;
  const buffer = [];
  let renderingComplete = false;
  const iterator = {
    async next() {
      if (result.cancelled) return { done: true, value: void 0 };
      if (next !== null) {
        await next.promise;
      } else if (!renderingComplete && !buffer.length) {
        next = promiseWithResolvers();
        await next.promise;
      }
      if (!renderingComplete) {
        next = promiseWithResolvers();
      }
      if (error) {
        throw error;
      }
      let length = 0;
      let stringToEncode = "";
      for (let i = 0, len = buffer.length; i < len; i++) {
        const bufferEntry = buffer[i];
        if (typeof bufferEntry === "string") {
          const nextIsString = i + 1 < len && typeof buffer[i + 1] === "string";
          stringToEncode += bufferEntry;
          if (!nextIsString) {
            const encoded = encoder.encode(stringToEncode);
            length += encoded.length;
            stringToEncode = "";
            buffer[i] = encoded;
          } else {
            buffer[i] = "";
          }
        } else {
          length += bufferEntry.length;
        }
      }
      let mergedArray = new Uint8Array(length);
      let offset = 0;
      for (let i = 0, len = buffer.length; i < len; i++) {
        const item = buffer[i];
        if (item === "") {
          continue;
        }
        mergedArray.set(item, offset);
        offset += item.length;
      }
      buffer.length = 0;
      const returnValue = {
        // The iterator is done when rendering has finished
        // and there are no more chunks to return.
        done: length === 0 && renderingComplete,
        value: mergedArray
      };
      return returnValue;
    },
    async return() {
      result.cancelled = true;
      return { done: true, value: void 0 };
    }
  };
  const destination = {
    write(chunk) {
      if (isPage && !renderedFirstPageChunk) {
        renderedFirstPageChunk = true;
        if (!result.partial && !DOCTYPE_EXP.test(String(chunk))) {
          const doctype = result.compressHTML ? "<!DOCTYPE html>" : "<!DOCTYPE html>\n";
          buffer.push(encoder.encode(doctype));
        }
      }
      if (chunk instanceof Response) {
        throw new AstroError(ResponseSentError);
      }
      const bytes = chunkToByteArrayOrString(result, chunk);
      if (bytes.length > 0) {
        buffer.push(bytes);
        next?.resolve();
      } else if (buffer.length > 0) {
        next?.resolve();
      }
    }
  };
  const renderResult = toPromise(() => templateResult.render(destination));
  renderResult.catch((err) => {
    error = err;
  }).finally(() => {
    renderingComplete = true;
    next?.resolve();
  });
  return {
    [Symbol.asyncIterator]() {
      return iterator;
    }
  };
}
function toPromise(fn) {
  try {
    const result = fn();
    return isPromise(result) ? result : Promise.resolve(result);
  } catch (err) {
    return Promise.reject(err);
  }
}

function componentIsHTMLElement(Component) {
  return typeof HTMLElement !== "undefined" && HTMLElement.isPrototypeOf(Component);
}
async function renderHTMLElement$1(result, constructor, props, slots) {
  const name = getHTMLElementName(constructor);
  let attrHTML = "";
  for (const attr in props) {
    attrHTML += ` ${attr}="${toAttributeString(await props[attr])}"`;
  }
  return markHTMLString(
    `<${name}${attrHTML}>${await renderSlotToString(result, slots?.default)}</${name}>`
  );
}
function getHTMLElementName(constructor) {
  const definedName = customElements.getName(constructor);
  if (definedName) return definedName;
  const assignedName = constructor.name.replace(/^HTML|Element$/g, "").replace(/[A-Z]/g, "-$&").toLowerCase().replace(/^-/, "html-");
  return assignedName;
}

const needsHeadRenderingSymbol = /* @__PURE__ */ Symbol.for("astro.needsHeadRendering");
const rendererAliases = /* @__PURE__ */ new Map([["solid", "solid-js"]]);
const clientOnlyValues = /* @__PURE__ */ new Set(["solid-js", "react", "preact", "vue", "svelte"]);
function guessRenderers(componentUrl) {
  const extname = componentUrl?.split(".").pop();
  switch (extname) {
    case "svelte":
      return ["@astrojs/svelte"];
    case "vue":
      return ["@astrojs/vue"];
    case "jsx":
    case "tsx":
      return ["@astrojs/react", "@astrojs/preact", "@astrojs/solid-js", "@astrojs/vue (jsx)"];
    case void 0:
    default:
      return [
        "@astrojs/react",
        "@astrojs/preact",
        "@astrojs/solid-js",
        "@astrojs/vue",
        "@astrojs/svelte"
      ];
  }
}
function isFragmentComponent(Component) {
  return Component === Fragment;
}
function isHTMLComponent(Component) {
  return Component && Component["astro:html"] === true;
}
const ASTRO_SLOT_EXP = /<\/?astro-slot\b[^>]*>/g;
const ASTRO_STATIC_SLOT_EXP = /<\/?astro-static-slot\b[^>]*>/g;
function removeStaticAstroSlot(html, supportsAstroStaticSlot = true) {
  const exp = supportsAstroStaticSlot ? ASTRO_STATIC_SLOT_EXP : ASTRO_SLOT_EXP;
  return html.replace(exp, "");
}
async function renderFrameworkComponent(result, displayName, Component, _props, slots = {}) {
  if (!Component && "client:only" in _props === false) {
    throw new Error(
      `Unable to render ${displayName} because it is ${Component}!
Did you forget to import the component or is it possible there is a typo?`
    );
  }
  const { renderers, clientDirectives } = result;
  const metadata = {
    astroStaticSlot: true,
    displayName
  };
  const { hydration, isPage, props, propsWithoutTransitionAttributes } = extractDirectives(
    _props,
    clientDirectives
  );
  let html = "";
  let attrs = void 0;
  if (hydration) {
    metadata.hydrate = hydration.directive;
    metadata.hydrateArgs = hydration.value;
    metadata.componentExport = hydration.componentExport;
    metadata.componentUrl = hydration.componentUrl;
  }
  const probableRendererNames = guessRenderers(metadata.componentUrl);
  const validRenderers = renderers.filter((r) => r.name !== "astro:jsx");
  const { children, slotInstructions } = await renderSlots(result, slots);
  let renderer;
  if (metadata.hydrate !== "only") {
    let isTagged = false;
    try {
      isTagged = Component && Component[Renderer];
    } catch {
    }
    if (isTagged) {
      const rendererName = Component[Renderer];
      renderer = renderers.find(({ name }) => name === rendererName);
    }
    if (!renderer) {
      let error;
      for (const r of renderers) {
        try {
          if (await r.ssr.check.call({ result }, Component, props, children, metadata)) {
            renderer = r;
            break;
          }
        } catch (e) {
          error ??= e;
        }
      }
      if (!renderer && error) {
        throw error;
      }
    }
    if (!renderer && typeof HTMLElement === "function" && componentIsHTMLElement(Component)) {
      const output = await renderHTMLElement$1(
        result,
        Component,
        _props,
        slots
      );
      return {
        render(destination) {
          destination.write(output);
        }
      };
    }
  } else {
    if (metadata.hydrateArgs) {
      const rendererName = rendererAliases.has(metadata.hydrateArgs) ? rendererAliases.get(metadata.hydrateArgs) : metadata.hydrateArgs;
      if (clientOnlyValues.has(rendererName)) {
        renderer = renderers.find(
          ({ name }) => name === `@astrojs/${rendererName}` || name === rendererName
        );
      }
    }
    if (!renderer && validRenderers.length === 1) {
      renderer = validRenderers[0];
    }
    if (!renderer) {
      const extname = metadata.componentUrl?.split(".").pop();
      renderer = renderers.find(({ name }) => name === `@astrojs/${extname}` || name === extname);
    }
    if (!renderer && metadata.hydrateArgs) {
      const rendererName = metadata.hydrateArgs;
      if (typeof rendererName === "string") {
        renderer = renderers.find(({ name }) => name === rendererName);
      }
    }
  }
  let componentServerRenderEndTime;
  if (!renderer) {
    if (metadata.hydrate === "only") {
      const rendererName = rendererAliases.has(metadata.hydrateArgs) ? rendererAliases.get(metadata.hydrateArgs) : metadata.hydrateArgs;
      if (clientOnlyValues.has(rendererName)) {
        const plural = validRenderers.length > 1;
        throw new AstroError({
          ...NoMatchingRenderer,
          message: NoMatchingRenderer.message(
            metadata.displayName,
            metadata?.componentUrl?.split(".").pop(),
            plural,
            validRenderers.length
          ),
          hint: NoMatchingRenderer.hint(
            formatList(probableRendererNames.map((r) => "`" + r + "`"))
          )
        });
      } else {
        throw new AstroError({
          ...NoClientOnlyHint,
          message: NoClientOnlyHint.message(metadata.displayName),
          hint: NoClientOnlyHint.hint(
            probableRendererNames.map((r) => r.replace("@astrojs/", "")).join("|")
          )
        });
      }
    } else if (typeof Component !== "string") {
      const matchingRenderers = validRenderers.filter(
        (r) => probableRendererNames.includes(r.name)
      );
      const plural = validRenderers.length > 1;
      if (matchingRenderers.length === 0) {
        throw new AstroError({
          ...NoMatchingRenderer,
          message: NoMatchingRenderer.message(
            metadata.displayName,
            metadata?.componentUrl?.split(".").pop(),
            plural,
            validRenderers.length
          ),
          hint: NoMatchingRenderer.hint(
            formatList(probableRendererNames.map((r) => "`" + r + "`"))
          )
        });
      } else if (matchingRenderers.length === 1) {
        renderer = matchingRenderers[0];
        ({ html, attrs } = await renderer.ssr.renderToStaticMarkup.call(
          { result },
          Component,
          propsWithoutTransitionAttributes,
          children,
          metadata
        ));
      } else {
        throw new Error(`Unable to render ${metadata.displayName}!

This component likely uses ${formatList(probableRendererNames)},
but Astro encountered an error during server-side rendering.

Please ensure that ${metadata.displayName}:
1. Does not unconditionally access browser-specific globals like \`window\` or \`document\`.
   If this is unavoidable, use the \`client:only\` hydration directive.
2. Does not conditionally return \`null\` or \`undefined\` when rendered on the server.
3. If using multiple JSX frameworks at the same time (e.g. React + Preact), pass the correct \`include\`/\`exclude\` options to integrations.

If you're still stuck, please open an issue on GitHub or join us at https://astro.build/chat.`);
      }
    }
  } else {
    if (metadata.hydrate === "only") {
      html = await renderSlotToString(result, slots?.fallback);
    } else {
      const componentRenderStartTime = performance.now();
      ({ html, attrs } = await renderer.ssr.renderToStaticMarkup.call(
        { result },
        Component,
        propsWithoutTransitionAttributes,
        children,
        metadata
      ));
      if (process.env.NODE_ENV === "development")
        componentServerRenderEndTime = performance.now() - componentRenderStartTime;
    }
  }
  if (!html && typeof Component === "string") {
    const Tag = sanitizeElementName(Component);
    const childSlots = Object.values(children).join("");
    const renderTemplateResult = renderTemplate`<${Tag}${internalSpreadAttributes(
      props,
      true,
      Tag
    )}${markHTMLString(
      childSlots === "" && voidElementNames.test(Tag) ? `/>` : `>${childSlots}</${Tag}>`
    )}`;
    html = "";
    const destination = {
      write(chunk) {
        if (chunk instanceof Response) return;
        html += chunkToString(result, chunk);
      }
    };
    await renderTemplateResult.render(destination);
  }
  if (!hydration) {
    return {
      render(destination) {
        if (slotInstructions) {
          for (const instruction of slotInstructions) {
            destination.write(instruction);
          }
        }
        if (isPage || renderer?.name === "astro:jsx") {
          destination.write(html);
        } else if (html && html.length > 0) {
          destination.write(
            markHTMLString(removeStaticAstroSlot(html, renderer?.ssr?.supportsAstroStaticSlot))
          );
        }
      }
    };
  }
  const astroId = shorthash(
    `<!--${metadata.componentExport.value}:${metadata.componentUrl}-->
${html}
${serializeProps(
      props,
      metadata
    )}`
  );
  const island = await generateHydrateScript(
    { renderer, result, astroId, props, attrs },
    metadata
  );
  if (componentServerRenderEndTime && process.env.NODE_ENV === "development")
    island.props["server-render-time"] = componentServerRenderEndTime;
  let unrenderedSlots = [];
  if (html) {
    if (Object.keys(children).length > 0) {
      for (const key of Object.keys(children)) {
        let tagName = renderer?.ssr?.supportsAstroStaticSlot ? !!metadata.hydrate ? "astro-slot" : "astro-static-slot" : "astro-slot";
        let expectedHTML = key === "default" ? `<${tagName}>` : `<${tagName} name="${escapeHTML(key)}">`;
        if (!html.includes(expectedHTML)) {
          unrenderedSlots.push(key);
        }
      }
    }
  } else {
    unrenderedSlots = Object.keys(children);
  }
  const template = unrenderedSlots.length > 0 ? unrenderedSlots.map(
    (key) => `<template data-astro-template${key !== "default" ? `="${escapeHTML(key)}"` : ""}>${children[key]}</template>`
  ).join("") : "";
  island.children = `${html ?? ""}${template}`;
  if (island.children) {
    island.props["await-children"] = "";
    island.children += `<!--astro:end-->`;
  }
  return {
    render(destination) {
      if (slotInstructions) {
        for (const instruction of slotInstructions) {
          destination.write(instruction);
        }
      }
      destination.write(createRenderInstruction({ type: "directive", hydration }));
      if (hydration.directive !== "only" && renderer?.ssr.renderHydrationScript) {
        destination.write(
          createRenderInstruction({
            type: "renderer-hydration-script",
            rendererName: renderer.name,
            render: renderer.ssr.renderHydrationScript
          })
        );
      }
      const renderedElement = renderElement$1("astro-island", island, false);
      destination.write(markHTMLString(renderedElement));
    }
  };
}
function sanitizeElementName(tag) {
  const unsafe = /[&<>'"\s]+/;
  if (!unsafe.test(tag)) return tag;
  return tag.trim().split(unsafe)[0].trim();
}
function renderFragmentComponent(result, slots = {}) {
  const slot = slots?.default;
  const preRendered = slot?.(result);
  return {
    render(destination) {
      if (preRendered == null) return;
      return renderChild(destination, preRendered);
    }
  };
}
async function renderHTMLComponent(result, Component, _props, slots = {}) {
  const { slotInstructions, children } = await renderSlots(result, slots);
  const html = Component({ slots: children });
  const hydrationHtml = slotInstructions ? slotInstructions.map((instr) => chunkToString(result, instr)).join("") : "";
  return {
    render(destination) {
      destination.write(markHTMLString(hydrationHtml + html));
    }
  };
}
function renderAstroComponent(result, displayName, Component, props, slots = {}) {
  if (containsServerDirective(props)) {
    const serverIslandComponent = new ServerIslandComponent(result, props, slots, displayName);
    result._metadata.propagators.add(serverIslandComponent);
    return serverIslandComponent;
  }
  const instance = createAstroComponentInstance(result, displayName, Component, props, slots);
  return {
    render(destination) {
      return instance.render(destination);
    }
  };
}
function renderComponent(result, displayName, Component, props, slots = {}) {
  if (isPromise(Component)) {
    return Component.catch(handleCancellation).then((x) => {
      return renderComponent(result, displayName, x, props, slots);
    });
  }
  if (isFragmentComponent(Component)) {
    return renderFragmentComponent(result, slots);
  }
  props = normalizeProps(props);
  if (isHTMLComponent(Component)) {
    return renderHTMLComponent(result, Component, props, slots).catch(handleCancellation);
  }
  if (isAstroComponentFactory(Component)) {
    return renderAstroComponent(result, displayName, Component, props, slots);
  }
  return renderFrameworkComponent(result, displayName, Component, props, slots).catch(
    handleCancellation
  );
  function handleCancellation(e) {
    if (result.cancelled)
      return {
        render() {
        }
      };
    throw e;
  }
}
function normalizeProps(props) {
  if (props["class:list"] !== void 0) {
    const value = props["class:list"];
    delete props["class:list"];
    props["class"] = clsx(props["class"], value);
    if (props["class"] === "") {
      delete props["class"];
    }
  }
  return props;
}
async function renderComponentToString(result, displayName, Component, props, slots = {}, isPage = false, route) {
  let str = "";
  let renderedFirstPageChunk = false;
  let head = "";
  if (isPage && !result.partial && nonAstroPageNeedsHeadInjection(Component)) {
    head += chunkToString(result, maybeRenderHead());
  }
  try {
    const destination = {
      write(chunk) {
        if (isPage && !result.partial && !renderedFirstPageChunk) {
          renderedFirstPageChunk = true;
          if (!/<!doctype html/i.test(String(chunk))) {
            const doctype = result.compressHTML ? "<!DOCTYPE html>" : "<!DOCTYPE html>\n";
            str += doctype + head;
          }
        }
        if (chunk instanceof Response) return;
        str += chunkToString(result, chunk);
      }
    };
    const renderInstance = await renderComponent(result, displayName, Component, props, slots);
    if (containsServerDirective(props)) {
      await bufferHeadContent(result);
    }
    await renderInstance.render(destination);
  } catch (e) {
    if (AstroError.is(e) && !e.loc) {
      e.setLocation({
        file: route?.component
      });
    }
    throw e;
  }
  return str;
}
function nonAstroPageNeedsHeadInjection(pageComponent) {
  return !!pageComponent?.[needsHeadRenderingSymbol];
}

const ClientOnlyPlaceholder$1 = "astro-client-only";
const hasTriedRenderComponentSymbol = /* @__PURE__ */ Symbol("hasTriedRenderComponent");
async function renderJSX(result, vnode) {
  switch (true) {
    case vnode instanceof HTMLString:
      if (vnode.toString().trim() === "") {
        return "";
      }
      return vnode;
    case typeof vnode === "string":
      return markHTMLString(escapeHTML(vnode));
    case typeof vnode === "function":
      return vnode;
    case (!vnode && vnode !== 0):
      return "";
    case Array.isArray(vnode): {
      const renderedItems = await Promise.all(vnode.map((v) => renderJSX(result, v)));
      let instructions = null;
      let content = "";
      for (const item of renderedItems) {
        if (item instanceof SlotString) {
          content += item;
          instructions = mergeSlotInstructions(instructions, item);
        } else {
          content += item;
        }
      }
      if (instructions) {
        return markHTMLString(new SlotString(content, instructions));
      }
      return markHTMLString(content);
    }
  }
  return renderJSXVNode(result, vnode);
}
async function renderJSXVNode(result, vnode) {
  if (isVNode(vnode)) {
    switch (true) {
      case !vnode.type: {
        throw new Error(`Unable to render ${result.pathname} because it contains an undefined Component!
Did you forget to import the component or is it possible there is a typo?`);
      }
      case vnode.type === /* @__PURE__ */ Symbol.for("astro:fragment"):
        return renderJSX(result, vnode.props.children);
      case isAstroComponentFactory(vnode.type): {
        let props = {};
        let slots = {};
        for (const [key, value] of Object.entries(vnode.props ?? {})) {
          if (key === "children" || value && typeof value === "object" && value["$$slot"]) {
            slots[key === "children" ? "default" : key] = () => renderJSX(result, value);
          } else {
            props[key] = value;
          }
        }
        const str = await renderComponentToString(
          result,
          vnode.type.name,
          vnode.type,
          props,
          slots
        );
        const html = markHTMLString(str);
        return html;
      }
      case (!vnode.type && vnode.type !== 0):
        return "";
      case (typeof vnode.type === "string" && vnode.type !== ClientOnlyPlaceholder$1 && !vnode.type.includes("-")):
        return markHTMLString(await renderElement(result, vnode.type, vnode.props ?? {}));
    }
    if (vnode.type) {
      let extractSlots2 = function(child) {
        if (Array.isArray(child)) {
          return child.map((c) => extractSlots2(c));
        }
        if (!isVNode(child)) {
          _slots.default.push(child);
          return;
        }
        if ("slot" in child.props && !isCustomElement) {
          _slots[child.props.slot] = [..._slots[child.props.slot] ?? [], child];
          delete child.props.slot;
          return;
        }
        _slots.default.push(child);
      };
      if (typeof vnode.type === "function" && vnode.props["server:root"]) {
        const output2 = await vnode.type(vnode.props ?? {});
        return await renderJSX(result, output2);
      }
      if (typeof vnode.type === "function") {
        if (vnode.props[hasTriedRenderComponentSymbol]) {
          delete vnode.props[hasTriedRenderComponentSymbol];
          const output2 = await vnode.type(vnode.props ?? {});
          if (output2?.[AstroJSX] || !output2) {
            return await renderJSXVNode(result, output2);
          } else {
            return;
          }
        } else {
          vnode.props[hasTriedRenderComponentSymbol] = true;
        }
      }
      const { children = null, ...props } = vnode.props ?? {};
      const _slots = {
        default: []
      };
      const isCustomElement = typeof vnode.type === "string" && vnode.type.includes("-");
      extractSlots2(children);
      for (const [key, value] of Object.entries(props)) {
        if (value?.["$$slot"]) {
          _slots[key] = value;
          delete props[key];
        }
      }
      const slotPromises = [];
      const slots = {};
      for (const [key, value] of Object.entries(_slots)) {
        slotPromises.push(
          renderJSX(result, value).then((output2) => {
            if (output2.toString().trim().length === 0) return;
            slots[key] = () => output2;
          })
        );
      }
      await Promise.all(slotPromises);
      let output;
      if (vnode.type === ClientOnlyPlaceholder$1 && vnode.props["client:only"]) {
        output = await renderComponentToString(
          result,
          vnode.props["client:display-name"] ?? "",
          null,
          props,
          slots
        );
      } else {
        output = await renderComponentToString(
          result,
          typeof vnode.type === "function" ? vnode.type.name : vnode.type,
          vnode.type,
          props,
          slots
        );
      }
      return markHTMLString(output);
    }
  }
  return markHTMLString(`${vnode}`);
}
async function renderElement(result, tag, { children, ...props }) {
  return markHTMLString(
    `<${tag}${spreadAttributes(props)}${markHTMLString(
      (children == null || children === "") && voidElementNames.test(tag) ? `/>` : `>${children == null ? "" : await renderJSX(result, prerenderElementChildren$1(tag, children))}</${tag}>`
    )}`
  );
}
function prerenderElementChildren$1(tag, children) {
  if (typeof children === "string" && (tag === "style" || tag === "script")) {
    return markHTMLString(children);
  } else {
    return children;
  }
}

const ClientOnlyPlaceholder = "astro-client-only";
function renderJSXToQueue(vnode, result, queue, pool, stack, parent, metadata) {
  if (vnode instanceof HTMLString) {
    const html = vnode.toString();
    if (html.trim() === "") return;
    const node = pool.acquire("html-string", html);
    node.html = html;
    queue.nodes.push(node);
    return;
  }
  if (typeof vnode === "string") {
    const node = pool.acquire("text", vnode);
    node.content = vnode;
    queue.nodes.push(node);
    return;
  }
  if (typeof vnode === "number" || typeof vnode === "boolean") {
    const str = String(vnode);
    const node = pool.acquire("text", str);
    node.content = str;
    queue.nodes.push(node);
    return;
  }
  if (vnode == null || vnode === false) {
    return;
  }
  if (Array.isArray(vnode)) {
    for (let i = vnode.length - 1; i >= 0; i = i - 1) {
      stack.push({ node: vnode[i], parent, metadata });
    }
    return;
  }
  if (!isVNode(vnode)) {
    const str = String(vnode);
    const node = pool.acquire("text", str);
    node.content = str;
    queue.nodes.push(node);
    return;
  }
  handleVNode(vnode, result, queue, pool, stack, parent, metadata);
}
function handleVNode(vnode, result, queue, pool, stack, parent, metadata) {
  if (!vnode.type) {
    throw new Error(
      `Unable to render ${result.pathname} because it contains an undefined Component!
Did you forget to import the component or is it possible there is a typo?`
    );
  }
  if (vnode.type === /* @__PURE__ */ Symbol.for("astro:fragment")) {
    stack.push({ node: vnode.props?.children, parent, metadata });
    return;
  }
  if (isAstroComponentFactory(vnode.type)) {
    const factory = vnode.type;
    let props = {};
    let slots = {};
    for (const [key, value] of Object.entries(vnode.props ?? {})) {
      if (key === "children" || value && typeof value === "object" && value["$$slot"]) {
        slots[key === "children" ? "default" : key] = () => renderJSX(result, value);
      } else {
        props[key] = value;
      }
    }
    const displayName = metadata?.displayName || factory.name || "Anonymous";
    const instance = createAstroComponentInstance(result, displayName, factory, props, slots);
    const queueNode = pool.acquire("component");
    queueNode.instance = instance;
    queue.nodes.push(queueNode);
    return;
  }
  if (typeof vnode.type === "string" && vnode.type !== ClientOnlyPlaceholder) {
    renderHTMLElement(vnode, result, queue, pool, stack, parent, metadata);
    return;
  }
  if (typeof vnode.type === "function") {
    if (vnode.props?.["server:root"]) {
      const output3 = vnode.type(vnode.props ?? {});
      stack.push({ node: output3, parent, metadata });
      return;
    }
    const output2 = vnode.type(vnode.props ?? {});
    stack.push({ node: output2, parent, metadata });
    return;
  }
  const output = renderJSX(result, vnode);
  stack.push({ node: output, parent, metadata });
}
function renderHTMLElement(vnode, _result, queue, pool, stack, parent, metadata) {
  const tag = vnode.type;
  const { children, ...props } = vnode.props ?? {};
  const attrs = spreadAttributes(props);
  const isVoidElement = (children == null || children === "") && voidElementNames.test(tag);
  if (isVoidElement) {
    const html = `<${tag}${attrs}/>`;
    const node = pool.acquire("html-string", html);
    node.html = html;
    queue.nodes.push(node);
    return;
  }
  const openTag = `<${tag}${attrs}>`;
  const openTagHtml = queue.htmlStringCache ? queue.htmlStringCache.getOrCreate(openTag) : markHTMLString(openTag);
  stack.push({ node: openTagHtml, parent, metadata });
  if (children != null && children !== "") {
    const processedChildren = prerenderElementChildren(tag, children, queue.htmlStringCache);
    stack.push({ node: processedChildren, parent, metadata });
  }
  const closeTag = `</${tag}>`;
  const closeTagHtml = queue.htmlStringCache ? queue.htmlStringCache.getOrCreate(closeTag) : markHTMLString(closeTag);
  stack.push({ node: closeTagHtml, parent, metadata });
}
function prerenderElementChildren(tag, children, htmlStringCache) {
  if (typeof children === "string" && (tag === "style" || tag === "script")) {
    return htmlStringCache ? htmlStringCache.getOrCreate(children) : markHTMLString(children);
  }
  return children;
}

async function buildRenderQueue(root, result, pool) {
  const queue = {
    nodes: [],
    result,
    pool,
    htmlStringCache: result._experimentalQueuedRendering?.htmlStringCache
  };
  const stack = [{ node: root, parent: null }];
  while (stack.length > 0) {
    const item = stack.pop();
    if (!item) {
      continue;
    }
    let { node, parent } = item;
    if (isPromise(node)) {
      try {
        const resolved = await node;
        stack.push({ node: resolved, parent, metadata: item.metadata });
      } catch (error) {
        throw error;
      }
      continue;
    }
    if (node == null || node === false) {
      continue;
    }
    if (typeof node === "string") {
      const queueNode = pool.acquire("text", node);
      queueNode.content = node;
      queue.nodes.push(queueNode);
      continue;
    }
    if (typeof node === "number" || typeof node === "boolean") {
      const str = String(node);
      const queueNode = pool.acquire("text", str);
      queueNode.content = str;
      queue.nodes.push(queueNode);
      continue;
    }
    if (isHTMLString(node)) {
      const html = node.toString();
      const queueNode = pool.acquire("html-string", html);
      queueNode.html = html;
      queue.nodes.push(queueNode);
      continue;
    }
    if (node instanceof SlotString) {
      const html = node.toString();
      const queueNode = pool.acquire("html-string", html);
      queueNode.html = html;
      queue.nodes.push(queueNode);
      continue;
    }
    if (isVNode(node)) {
      renderJSXToQueue(node, result, queue, pool, stack, parent, item.metadata);
      continue;
    }
    if (Array.isArray(node)) {
      for (const n of node) {
        stack.push({ node: n, parent, metadata: item.metadata });
      }
      continue;
    }
    if (isRenderInstruction(node)) {
      const queueNode = pool.acquire("instruction");
      queueNode.instruction = node;
      queue.nodes.push(queueNode);
      continue;
    }
    if (isRenderTemplateResult(node)) {
      const htmlParts = node["htmlParts"];
      const expressions = node["expressions"];
      if (htmlParts[0]) {
        const htmlString = queue.htmlStringCache ? queue.htmlStringCache.getOrCreate(htmlParts[0]) : markHTMLString(htmlParts[0]);
        stack.push({
          node: htmlString,
          parent,
          metadata: item.metadata
        });
      }
      for (let i = 0; i < expressions.length; i = i + 1) {
        stack.push({ node: expressions[i], parent, metadata: item.metadata });
        if (htmlParts[i + 1]) {
          const htmlString = queue.htmlStringCache ? queue.htmlStringCache.getOrCreate(htmlParts[i + 1]) : markHTMLString(htmlParts[i + 1]);
          stack.push({
            node: htmlString,
            parent,
            metadata: item.metadata
          });
        }
      }
      continue;
    }
    if (isAstroComponentInstance(node)) {
      const queueNode = pool.acquire("component");
      queueNode.instance = node;
      queue.nodes.push(queueNode);
      continue;
    }
    if (isAstroComponentFactory(node)) {
      const factory = node;
      const props = item.metadata?.props || {};
      const slots = item.metadata?.slots || {};
      const displayName = item.metadata?.displayName || factory.name || "Anonymous";
      const instance = createAstroComponentInstance(result, displayName, factory, props, slots);
      const queueNode = pool.acquire("component");
      queueNode.instance = instance;
      if (isAPropagatingComponent(result, factory)) {
        try {
          const returnValue = await instance.init(result);
          if (isHeadAndContent(returnValue) && returnValue.head) {
            result._metadata.extraHead.push(returnValue.head);
          }
        } catch (error) {
          throw error;
        }
      }
      queue.nodes.push(queueNode);
      continue;
    }
    if (isRenderInstance(node)) {
      const queueNode = pool.acquire("component");
      queueNode.instance = node;
      queue.nodes.push(queueNode);
      continue;
    }
    if (typeof node === "object" && Symbol.iterator in node) {
      const items = Array.from(node);
      for (const iterItem of items) {
        stack.push({ node: iterItem, parent, metadata: item.metadata });
      }
      continue;
    }
    if (typeof node === "object" && Symbol.asyncIterator in node) {
      try {
        const items = [];
        for await (const asyncItem of node) {
          items.push(asyncItem);
        }
        for (const iterItem of items) {
          stack.push({ node: iterItem, parent, metadata: item.metadata });
        }
      } catch (error) {
        throw error;
      }
      continue;
    }
    if (node instanceof Response) {
      const queueNode = pool.acquire("html-string", "");
      queueNode.html = "";
      queue.nodes.push(queueNode);
      continue;
    }
    if (isHTMLString(node)) {
      const html = String(node);
      const queueNode = pool.acquire("html-string", html);
      queueNode.html = html;
      queue.nodes.push(queueNode);
    } else {
      const str = String(node);
      const queueNode = pool.acquire("text", str);
      queueNode.content = str;
      queue.nodes.push(queueNode);
    }
  }
  queue.nodes.reverse();
  return queue;
}

async function renderQueue(queue, destination) {
  const result = queue.result;
  const pool = queue.pool;
  const cache = queue.htmlStringCache;
  let batchBuffer = "";
  let i = 0;
  while (i < queue.nodes.length) {
    const node = queue.nodes[i];
    try {
      if (canBatch(node)) {
        const batchStart = i;
        while (i < queue.nodes.length && canBatch(queue.nodes[i])) {
          batchBuffer += renderNodeToString(queue.nodes[i]);
          i = i + 1;
        }
        if (batchBuffer) {
          const htmlString = cache ? cache.getOrCreate(batchBuffer) : markHTMLString(batchBuffer);
          destination.write(htmlString);
          batchBuffer = "";
        }
        if (pool) {
          for (let j = batchStart; j < i; j++) {
            pool.release(queue.nodes[j]);
          }
        }
      } else {
        await renderNode(node, destination, result);
        if (pool) {
          pool.release(node);
        }
        i = i + 1;
      }
    } catch (error) {
      throw error;
    }
  }
  if (batchBuffer) {
    const htmlString = cache ? cache.getOrCreate(batchBuffer) : markHTMLString(batchBuffer);
    destination.write(htmlString);
  }
}
function canBatch(node) {
  return node.type === "text" || node.type === "html-string";
}
function renderNodeToString(node) {
  switch (node.type) {
    case "text":
      return node.content ? escapeHTML(node.content) : "";
    case "html-string":
      return node.html || "";
    case "component":
    case "instruction": {
      return "";
    }
  }
}
async function renderNode(node, destination, result) {
  const cache = result._experimentalQueuedRendering?.htmlStringCache;
  switch (node.type) {
    case "text": {
      if (node.content) {
        const escaped = escapeHTML(node.content);
        const htmlString = cache ? cache.getOrCreate(escaped) : markHTMLString(escaped);
        destination.write(htmlString);
      }
      break;
    }
    case "html-string": {
      if (node.html) {
        const htmlString = cache ? cache.getOrCreate(node.html) : markHTMLString(node.html);
        destination.write(htmlString);
      }
      break;
    }
    case "instruction": {
      if (node.instruction) {
        destination.write(node.instruction);
      }
      break;
    }
    case "component": {
      if (node.instance) {
        let componentHtml = "";
        const componentDestination = {
          write(chunk) {
            if (chunk instanceof Response) return;
            componentHtml += chunkToString(result, chunk);
          }
        };
        await node.instance.render(componentDestination);
        if (componentHtml) {
          destination.write(componentHtml);
        }
      }
      break;
    }
  }
}

async function renderPage(result, componentFactory, props, children, streaming, route) {
  if (!isAstroComponentFactory(componentFactory)) {
    result._metadata.headInTree = result.componentMetadata.get(componentFactory.moduleId)?.containsHead ?? false;
    const pageProps = { ...props ?? {}, "server:root": true };
    let str;
    if (result._experimentalQueuedRendering && result._experimentalQueuedRendering.enabled) {
      let vnode = await componentFactory(pageProps);
      if (componentFactory["astro:html"] && typeof vnode === "string") {
        vnode = markHTMLString(vnode);
      }
      const queue = await buildRenderQueue(
        vnode,
        result,
        result._experimentalQueuedRendering.pool
      );
      let html = "";
      let renderedFirst = false;
      const destination = {
        write(chunk) {
          if (chunk instanceof Response) return;
          if (!renderedFirst && !result.partial) {
            renderedFirst = true;
            const chunkStr = String(chunk);
            if (!/<!doctype html/i.test(chunkStr)) {
              const doctype = result.compressHTML ? "<!DOCTYPE html>" : "<!DOCTYPE html>\n";
              html += doctype;
            }
          }
          html += chunkToString(result, chunk);
        }
      };
      await renderQueue(queue, destination);
      str = html;
    } else {
      str = await renderComponentToString(
        result,
        componentFactory.name,
        componentFactory,
        pageProps,
        {},
        true,
        route
      );
    }
    const bytes = encoder.encode(str);
    const headers2 = new Headers([
      ["Content-Type", "text/html"],
      ["Content-Length", bytes.byteLength.toString()]
    ]);
    if (result.shouldInjectCspMetaTags && (result.cspDestination === "header" || result.cspDestination === "adapter")) {
      headers2.set("content-security-policy", renderCspContent(result));
    }
    return new Response(bytes, {
      headers: headers2,
      status: result.response.status
    });
  }
  result._metadata.headInTree = result.componentMetadata.get(componentFactory.moduleId)?.containsHead ?? false;
  let body;
  if (streaming) {
    if (isNode && !isDeno) {
      const nodeBody = await renderToAsyncIterable(
        result,
        componentFactory,
        props,
        children,
        true,
        route
      );
      body = nodeBody;
    } else {
      body = await renderToReadableStream(result, componentFactory, props, children, true, route);
    }
  } else {
    body = await renderToString(result, componentFactory, props, children, true, route);
  }
  if (body instanceof Response) return body;
  const init = result.response;
  const headers = new Headers(init.headers);
  if (result.shouldInjectCspMetaTags && result.cspDestination === "header" || result.cspDestination === "adapter") {
    headers.set("content-security-policy", renderCspContent(result));
  }
  if (!streaming && typeof body === "string") {
    body = encoder.encode(body);
    headers.set("Content-Length", body.byteLength.toString());
  }
  let status = init.status;
  let statusText = init.statusText;
  if (route?.route === "/404") {
    status = 404;
    if (statusText === "OK") {
      statusText = "Not Found";
    }
  } else if (route?.route === "/500") {
    status = 500;
    if (statusText === "OK") {
      statusText = "Internal Server Error";
    }
  }
  if (status) {
    return new Response(body, { ...init, headers, status, statusText });
  } else {
    return new Response(body, { ...init, headers });
  }
}

function spreadAttributes(values = {}, _name, { class: scopedClassName } = {}) {
  let output = "";
  if (scopedClassName) {
    if (typeof values.class !== "undefined") {
      values.class += ` ${scopedClassName}`;
    } else if (typeof values["class:list"] !== "undefined") {
      values["class:list"] = [values["class:list"], scopedClassName];
    } else {
      values.class = scopedClassName;
    }
  }
  for (const [key, value] of Object.entries(values)) {
    output += addAttribute(value, key, true, _name);
  }
  return markHTMLString(output);
}

async function readBodyWithLimit(request, limit) {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(contentLength) && contentLength > limit) {
      throw new BodySizeLimitError(limit);
    }
  }
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      received += value.byteLength;
      if (received > limit) {
        throw new BodySizeLimitError(limit);
      }
      chunks.push(value);
    }
  }
  const buffer = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer;
}
class BodySizeLimitError extends Error {
  limit;
  constructor(limit) {
    super(`Request body exceeds the configured limit of ${limit} bytes`);
    this.name = "BodySizeLimitError";
    this.limit = limit;
  }
}

function getPattern(segments, base, addTrailingSlash) {
  const pathname = segments.map((segment) => {
    if (segment.length === 1 && segment[0].spread) {
      return "(?:\\/(.*?))?";
    } else {
      return "\\/" + segment.map((part) => {
        if (part.spread) {
          return "(.*?)";
        } else if (part.dynamic) {
          return "([^/]+?)";
        } else {
          return part.content.normalize().replace(/\?/g, "%3F").replace(/#/g, "%23").replace(/%5B/g, "[").replace(/%5D/g, "]").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        }
      }).join("");
    }
  }).join("");
  const trailing = addTrailingSlash && segments.length ? getTrailingSlashPattern(addTrailingSlash) : "$";
  let initial = "\\/";
  if (addTrailingSlash === "never" && base !== "/" && pathname !== "") {
    initial = "";
  }
  return new RegExp(`^${pathname || initial}${trailing}`);
}
function getTrailingSlashPattern(addTrailingSlash) {
  if (addTrailingSlash === "always") {
    return "\\/$";
  }
  if (addTrailingSlash === "never") {
    return "$";
  }
  return "\\/?$";
}

const SERVER_ISLAND_ROUTE = "/_server-islands/[name]";
const SERVER_ISLAND_COMPONENT = "_server-islands.astro";
function badRequest(reason) {
  return new Response(null, {
    status: 400,
    statusText: "Bad request: " + reason
  });
}
const DEFAULT_BODY_SIZE_LIMIT = 1024 * 1024;
async function getRequestData(request, bodySizeLimit = DEFAULT_BODY_SIZE_LIMIT) {
  switch (request.method) {
    case "GET": {
      const url = new URL(request.url);
      const params = url.searchParams;
      if (!params.has("s") || !params.has("e") || !params.has("p")) {
        return badRequest("Missing required query parameters.");
      }
      const encryptedSlots = params.get("s");
      return {
        encryptedComponentExport: params.get("e"),
        encryptedProps: params.get("p"),
        encryptedSlots
      };
    }
    case "POST": {
      try {
        const body = await readBodyWithLimit(request, bodySizeLimit);
        const raw = new TextDecoder().decode(body);
        const data = JSON.parse(raw);
        if (Object.hasOwn(data, "slots") && typeof data.slots === "object") {
          return badRequest("Plaintext slots are not allowed. Slots must be encrypted.");
        }
        if (Object.hasOwn(data, "componentExport") && typeof data.componentExport === "string") {
          return badRequest(
            "Plaintext componentExport is not allowed. componentExport must be encrypted."
          );
        }
        return data;
      } catch (e) {
        if (e instanceof BodySizeLimitError) {
          return new Response(null, {
            status: 413,
            statusText: e.message
          });
        }
        if (e instanceof SyntaxError) {
          return badRequest("Request format is invalid.");
        }
        throw e;
      }
    }
    default: {
      return new Response(null, { status: 405 });
    }
  }
}
function createEndpoint(manifest) {
  const page = async (result) => {
    const params = result.params;
    if (!params.name) {
      return new Response(null, {
        status: 400,
        statusText: "Bad request"
      });
    }
    const componentId = params.name;
    const data = await getRequestData(result.request, manifest.serverIslandBodySizeLimit);
    if (data instanceof Response) {
      return data;
    }
    const serverIslandMappings = await manifest.serverIslandMappings?.();
    const serverIslandMap = await serverIslandMappings?.serverIslandMap;
    let imp = serverIslandMap?.get(componentId);
    if (!imp) {
      return new Response(null, {
        status: 404,
        statusText: "Not found"
      });
    }
    const key = await manifest.key;
    let componentExport;
    try {
      componentExport = await decryptString(
        key,
        data.encryptedComponentExport,
        `export:${componentId}`
      );
    } catch (_e) {
      return badRequest("Encrypted componentExport value is invalid.");
    }
    const encryptedProps = data.encryptedProps;
    let props = {};
    if (encryptedProps !== "") {
      try {
        const propString = await decryptString(key, encryptedProps, `props:${componentId}`);
        props = JSON.parse(propString);
      } catch (_e) {
        return badRequest("Encrypted props value is invalid.");
      }
    }
    let decryptedSlots = {};
    const encryptedSlots = data.encryptedSlots;
    if (encryptedSlots !== "") {
      try {
        const slotsString = await decryptString(key, encryptedSlots, `slots:${componentId}`);
        decryptedSlots = JSON.parse(slotsString);
      } catch (_e) {
        return badRequest("Encrypted slots value is invalid.");
      }
    }
    const componentModule = await imp();
    let Component = componentModule[componentExport];
    const slots = {};
    for (const prop in decryptedSlots) {
      slots[prop] = createSlotValueFromString(decryptedSlots[prop]);
    }
    result.response.headers.set("X-Robots-Tag", "noindex");
    if (isAstroComponentFactory(Component)) {
      const ServerIsland = Component;
      Component = function(...args) {
        return ServerIsland.apply(this, args);
      };
      Object.assign(Component, ServerIsland);
      Component.propagation = "self";
    }
    return renderTemplate`${renderComponent(result, "Component", Component, props, slots)}`;
  };
  page.isAstroComponentFactory = true;
  const instance = {
    default: page,
    partial: true
  };
  return instance;
}

function createDefaultRoutes(manifest) {
  const root = new URL(manifest.rootDir);
  return [
    {
      instance: default404Instance,
      matchesComponent: (filePath) => filePath.href === new URL(DEFAULT_404_COMPONENT, root).href,
      route: DEFAULT_404_ROUTE.route,
      component: DEFAULT_404_COMPONENT
    },
    {
      instance: createEndpoint(manifest),
      matchesComponent: (filePath) => filePath.href === new URL(SERVER_ISLAND_COMPONENT, root).href,
      route: SERVER_ISLAND_ROUTE,
      component: SERVER_ISLAND_COMPONENT
    }
  ];
}

function ensure404Route(manifest) {
  if (!manifest.routes.some((route) => route.route === "/404")) {
    manifest.routes.push(DEFAULT_404_ROUTE);
  }
  return manifest;
}

function routeComparator(a, b) {
  const commonLength = Math.min(a.segments.length, b.segments.length);
  for (let index = 0; index < commonLength; index++) {
    const aSegment = a.segments[index];
    const bSegment = b.segments[index];
    const aIsStatic = aSegment.every((part) => !part.dynamic && !part.spread);
    const bIsStatic = bSegment.every((part) => !part.dynamic && !part.spread);
    if (aIsStatic && bIsStatic) {
      const aContent = aSegment.map((part) => part.content).join("");
      const bContent = bSegment.map((part) => part.content).join("");
      if (aContent !== bContent) {
        return aContent.localeCompare(bContent);
      }
    }
    if (aIsStatic !== bIsStatic) {
      return aIsStatic ? -1 : 1;
    }
    const aAllDynamic = aSegment.every((part) => part.dynamic);
    const bAllDynamic = bSegment.every((part) => part.dynamic);
    if (aAllDynamic !== bAllDynamic) {
      return aAllDynamic ? 1 : -1;
    }
    const aHasSpread = aSegment.some((part) => part.spread);
    const bHasSpread = bSegment.some((part) => part.spread);
    if (aHasSpread !== bHasSpread) {
      return aHasSpread ? 1 : -1;
    }
  }
  const aLength = a.segments.length;
  const bLength = b.segments.length;
  if (aLength !== bLength) {
    const aEndsInRest = a.segments.at(-1)?.some((part) => part.spread);
    const bEndsInRest = b.segments.at(-1)?.some((part) => part.spread);
    if (aEndsInRest !== bEndsInRest && Math.abs(aLength - bLength) === 1) {
      if (aLength > bLength && aEndsInRest) {
        return 1;
      }
      if (bLength > aLength && bEndsInRest) {
        return -1;
      }
    }
    return aLength > bLength ? -1 : 1;
  }
  if (a.type === "endpoint" !== (b.type === "endpoint")) {
    return a.type === "endpoint" ? -1 : 1;
  }
  return a.route.localeCompare(b.route);
}

class Router {
  #routes;
  #base;
  #baseWithoutTrailingSlash;
  #buildFormat;
  #trailingSlash;
  constructor(routes, options) {
    this.#routes = [...routes].sort(routeComparator);
    this.#base = normalizeBase(options.base);
    this.#baseWithoutTrailingSlash = removeTrailingForwardSlash(this.#base);
    this.#buildFormat = options.buildFormat;
    this.#trailingSlash = options.trailingSlash;
  }
  /**
   * Match an input pathname against the route list.
   * If allowWithoutBase is true, a non-base-prefixed path is still considered.
   */
  match(inputPathname, { allowWithoutBase = false } = {}) {
    const normalized = getRedirectForPathname(inputPathname);
    if (normalized.redirect) {
      return { type: "redirect", location: normalized.redirect, status: 301 };
    }
    if (this.#base !== "/") {
      const baseWithSlash = `${this.#baseWithoutTrailingSlash}/`;
      if (this.#trailingSlash === "always" && (normalized.pathname === this.#baseWithoutTrailingSlash || normalized.pathname === this.#base)) {
        return { type: "redirect", location: baseWithSlash, status: 301 };
      }
      if (this.#trailingSlash === "never" && normalized.pathname === baseWithSlash) {
        return { type: "redirect", location: this.#baseWithoutTrailingSlash, status: 301 };
      }
    }
    const baseResult = stripBase(
      normalized.pathname,
      this.#base,
      this.#baseWithoutTrailingSlash,
      this.#trailingSlash
    );
    if (!baseResult) {
      if (!allowWithoutBase) {
        return { type: "none", reason: "outside-base" };
      }
    }
    let pathname = baseResult ?? normalized.pathname;
    if (this.#buildFormat === "file") {
      pathname = normalizeFileFormatPathname(pathname);
    }
    const route = this.#routes.find((candidate) => {
      if (candidate.pattern.test(pathname)) return true;
      return candidate.fallbackRoutes.some((fallbackRoute) => fallbackRoute.pattern.test(pathname));
    });
    if (!route) {
      return { type: "none", reason: "no-match" };
    }
    const params = getParams(route, pathname);
    return { type: "match", route, params, pathname };
  }
  /**
   * Returns all routes that match the given pathname, in priority order.
   * Used when the first match (e.g. a prerendered route) cannot serve
   * the request and subsequent matches need to be tried.
   */
  matchAll(inputPathname, { allowWithoutBase = false } = {}) {
    const normalized = getRedirectForPathname(inputPathname);
    if (normalized.redirect) {
      return [];
    }
    const baseResult = stripBase(
      normalized.pathname,
      this.#base,
      this.#baseWithoutTrailingSlash,
      this.#trailingSlash
    );
    if (!baseResult && !allowWithoutBase) {
      return [];
    }
    let pathname = baseResult ?? normalized.pathname;
    if (this.#buildFormat === "file") {
      pathname = normalizeFileFormatPathname(pathname);
    }
    return this.#routes.filter((candidate) => {
      if (candidate.pattern.test(pathname)) return true;
      return candidate.fallbackRoutes.some((fallbackRoute) => fallbackRoute.pattern.test(pathname));
    });
  }
}
function normalizeBase(base) {
  if (!base) return "/";
  if (base === "/") return base;
  return prependForwardSlash(base);
}
function getRedirectForPathname(pathname) {
  let value = prependForwardSlash(pathname);
  if (value.startsWith("//")) {
    const collapsed = `/${value.replace(/^\/+/, "")}`;
    return { pathname: value, redirect: collapsed };
  }
  return { pathname: value };
}
function stripBase(pathname, base, baseWithoutTrailingSlash, trailingSlash) {
  if (base === "/") return pathname;
  const baseWithSlash = `${baseWithoutTrailingSlash}/`;
  if (pathname === baseWithoutTrailingSlash || pathname === base) {
    return trailingSlash === "always" ? null : "/";
  }
  if (pathname === baseWithSlash) {
    return trailingSlash === "never" ? null : "/";
  }
  if (pathname.startsWith(baseWithSlash)) {
    return pathname.slice(baseWithoutTrailingSlash.length);
  }
  return null;
}
function normalizeFileFormatPathname(pathname) {
  if (pathname.endsWith("/index.html")) {
    const trimmed = pathname.slice(0, -"/index.html".length);
    return trimmed === "" ? "/" : trimmed;
  }
  if (pathname.endsWith(".html")) {
    const trimmed = pathname.slice(0, -".html".length);
    return trimmed === "" ? "/" : trimmed;
  }
  return pathname;
}

function deserializeManifest(serializedManifest, routesList) {
  const routes = [];
  if (serializedManifest.routes) {
    for (const serializedRoute of serializedManifest.routes) {
      routes.push({
        ...serializedRoute,
        routeData: deserializeRouteData(serializedRoute.routeData)
      });
      const route = serializedRoute;
      route.routeData = deserializeRouteData(serializedRoute.routeData);
    }
  }
  const assets = new Set(serializedManifest.assets);
  const componentMetadata = new Map(serializedManifest.componentMetadata);
  const inlinedScripts = new Map(serializedManifest.inlinedScripts);
  const clientDirectives = new Map(serializedManifest.clientDirectives);
  const key = decodeKey(serializedManifest.key);
  return {
    // in case user middleware exists, this no-op middleware will be reassigned (see plugin-ssr.ts)
    middleware() {
      return { onRequest: NOOP_MIDDLEWARE_FN };
    },
    ...serializedManifest,
    rootDir: new URL(serializedManifest.rootDir),
    srcDir: new URL(serializedManifest.srcDir),
    publicDir: new URL(serializedManifest.publicDir),
    outDir: new URL(serializedManifest.outDir),
    cacheDir: new URL(serializedManifest.cacheDir),
    buildClientDir: new URL(serializedManifest.buildClientDir),
    buildServerDir: new URL(serializedManifest.buildServerDir),
    assets,
    componentMetadata,
    inlinedScripts,
    clientDirectives,
    routes,
    key
  };
}
function deserializeRouteData(rawRouteData) {
  return {
    route: rawRouteData.route,
    type: rawRouteData.type,
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp
    // This pattern is serialized from Astro's own route manifest.
    pattern: new RegExp(rawRouteData.pattern),
    params: rawRouteData.params,
    component: rawRouteData.component,
    pathname: rawRouteData.pathname || void 0,
    segments: rawRouteData.segments,
    prerender: rawRouteData.prerender,
    redirect: rawRouteData.redirect,
    redirectRoute: rawRouteData.redirectRoute ? deserializeRouteData(rawRouteData.redirectRoute) : void 0,
    fallbackRoutes: rawRouteData.fallbackRoutes.map((fallback) => {
      return deserializeRouteData(fallback);
    }),
    isIndex: rawRouteData.isIndex,
    origin: rawRouteData.origin,
    distURL: rawRouteData.distURL
  };
}
function deserializeRouteInfo(rawRouteInfo) {
  return {
    styles: rawRouteInfo.styles,
    file: rawRouteInfo.file,
    links: rawRouteInfo.links,
    scripts: rawRouteInfo.scripts,
    routeData: deserializeRouteData(rawRouteInfo.routeData)
  };
}

class NodePool {
  textPool = [];
  htmlStringPool = [];
  componentPool = [];
  instructionPool = [];
  maxSize;
  enableStats;
  stats = {
    acquireFromPool: 0,
    acquireNew: 0,
    released: 0,
    releasedDropped: 0
  };
  /**
   * Creates a new object pool for queue nodes.
   *
   * @param maxSize - Maximum number of nodes to keep in the pool (default: 1000).
   *   The cap is shared across all typed sub-pools.
   * @param enableStats - Enable statistics tracking (default: false for performance)
   */
  constructor(maxSize = 1e3, enableStats = false) {
    this.maxSize = maxSize;
    this.enableStats = enableStats;
  }
  /**
   * Acquires a queue node from the pool or creates a new one if the pool is empty.
   * Pops from the type-specific sub-pool to reuse an existing object when available.
   *
   * @param type - The type of queue node to acquire
   * @param content - Optional content to set on the node (for text or html-string types)
   * @returns A queue node ready to be populated with data
   */
  acquire(type, content) {
    const pooledNode = this.popFromTypedPool(type);
    if (pooledNode) {
      if (this.enableStats) {
        this.stats.acquireFromPool = this.stats.acquireFromPool + 1;
      }
      this.resetNodeContent(pooledNode, type, content);
      return pooledNode;
    }
    if (this.enableStats) {
      this.stats.acquireNew = this.stats.acquireNew + 1;
    }
    return this.createNode(type, content);
  }
  /**
   * Creates a new node of the specified type with the given content.
   * Helper method to reduce branching in acquire().
   */
  createNode(type, content = "") {
    switch (type) {
      case "text":
        return { type: "text", content };
      case "html-string":
        return { type: "html-string", html: content };
      case "component":
        return { type: "component", instance: void 0 };
      case "instruction":
        return { type: "instruction", instruction: void 0 };
    }
  }
  /**
   * Pops a node from the type-specific sub-pool.
   * Returns undefined if the sub-pool for the requested type is empty.
   */
  popFromTypedPool(type) {
    switch (type) {
      case "text":
        return this.textPool.pop();
      case "html-string":
        return this.htmlStringPool.pop();
      case "component":
        return this.componentPool.pop();
      case "instruction":
        return this.instructionPool.pop();
    }
  }
  /**
   * Resets the content/value field on a reused pooled node.
   * The type discriminant is already correct since we pop from the matching sub-pool.
   */
  resetNodeContent(node, type, content) {
    switch (type) {
      case "text":
        node.content = content ?? "";
        break;
      case "html-string":
        node.html = content ?? "";
        break;
      case "component":
        node.instance = void 0;
        break;
      case "instruction":
        node.instruction = void 0;
        break;
    }
  }
  /**
   * Returns the total number of nodes across all typed sub-pools.
   */
  totalPoolSize() {
    return this.textPool.length + this.htmlStringPool.length + this.componentPool.length + this.instructionPool.length;
  }
  /**
   * Releases a queue node back to the pool for reuse.
   * If the pool is at max capacity, the node is discarded (will be GC'd).
   *
   * @param node - The node to release back to the pool
   */
  release(node) {
    if (this.totalPoolSize() >= this.maxSize) {
      if (this.enableStats) {
        this.stats.releasedDropped = this.stats.releasedDropped + 1;
      }
      return;
    }
    switch (node.type) {
      case "text":
        node.content = "";
        this.textPool.push(node);
        break;
      case "html-string":
        node.html = "";
        this.htmlStringPool.push(node);
        break;
      case "component":
        node.instance = void 0;
        this.componentPool.push(node);
        break;
      case "instruction":
        node.instruction = void 0;
        this.instructionPool.push(node);
        break;
    }
    if (this.enableStats) {
      this.stats.released = this.stats.released + 1;
    }
  }
  /**
   * Releases all nodes in an array back to the pool.
   * This is a convenience method for releasing multiple nodes at once.
   *
   * @param nodes - Array of nodes to release
   */
  releaseAll(nodes) {
    for (const node of nodes) {
      this.release(node);
    }
  }
  /**
   * Clears all typed sub-pools, discarding all cached nodes.
   * This can be useful if you want to free memory after a large render.
   */
  clear() {
    this.textPool.length = 0;
    this.htmlStringPool.length = 0;
    this.componentPool.length = 0;
    this.instructionPool.length = 0;
  }
  /**
   * Gets the current total number of nodes across all typed sub-pools.
   * Useful for monitoring pool usage and tuning maxSize.
   *
   * @returns Number of nodes currently available in the pool
   */
  size() {
    return this.totalPoolSize();
  }
  /**
   * Gets pool statistics for debugging.
   *
   * @returns Pool usage statistics including computed metrics
   */
  getStats() {
    return {
      ...this.stats,
      poolSize: this.totalPoolSize(),
      maxSize: this.maxSize,
      hitRate: this.stats.acquireFromPool + this.stats.acquireNew > 0 ? this.stats.acquireFromPool / (this.stats.acquireFromPool + this.stats.acquireNew) * 100 : 0
    };
  }
  /**
   * Resets pool statistics.
   */
  resetStats() {
    this.stats = {
      acquireFromPool: 0,
      acquireNew: 0,
      released: 0,
      releasedDropped: 0
    };
  }
}

class HTMLStringCache {
  cache = /* @__PURE__ */ new Map();
  maxSize;
  constructor(maxSize = 1e3) {
    this.maxSize = maxSize;
    this.warm(COMMON_HTML_PATTERNS);
  }
  /**
   * Get or create an HTMLString for the given content.
   * If cached, the existing object is returned and moved to end (most recently used).
   * If not cached, a new HTMLString is created, cached, and returned.
   *
   * @param content - The HTML string content
   * @returns HTMLString object (cached or newly created)
   */
  getOrCreate(content) {
    const cached = this.cache.get(content);
    if (cached) {
      this.cache.delete(content);
      this.cache.set(content, cached);
      return cached;
    }
    const htmlString = new HTMLString(content);
    this.cache.set(content, htmlString);
    if (this.cache.size > this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey !== void 0) {
        this.cache.delete(firstKey);
      }
    }
    return htmlString;
  }
  /**
   * Get current cache size
   */
  size() {
    return this.cache.size;
  }
  /**
   * Pre-warms the cache with common HTML patterns.
   * This ensures first-render cache hits for frequently used tags.
   *
   * @param patterns - Array of HTML strings to pre-cache
   */
  warm(patterns) {
    for (const pattern of patterns) {
      if (!this.cache.has(pattern)) {
        this.cache.set(pattern, new HTMLString(pattern));
      }
    }
  }
  /**
   * Clear the entire cache
   */
  clear() {
    this.cache.clear();
  }
}
const COMMON_HTML_PATTERNS = [
  // Structural elements
  "<div>",
  "</div>",
  "<span>",
  "</span>",
  "<p>",
  "</p>",
  "<section>",
  "</section>",
  "<article>",
  "</article>",
  "<header>",
  "</header>",
  "<footer>",
  "</footer>",
  "<nav>",
  "</nav>",
  "<main>",
  "</main>",
  "<aside>",
  "</aside>",
  // List elements
  "<ul>",
  "</ul>",
  "<ol>",
  "</ol>",
  "<li>",
  "</li>",
  // Void/self-closing elements
  "<br>",
  "<hr>",
  "<br/>",
  "<hr/>",
  // Heading elements
  "<h1>",
  "</h1>",
  "<h2>",
  "</h2>",
  "<h3>",
  "</h3>",
  "<h4>",
  "</h4>",
  // Inline elements
  "<a>",
  "</a>",
  "<strong>",
  "</strong>",
  "<em>",
  "</em>",
  "<code>",
  "</code>",
  // Common whitespace
  " ",
  "\n"
];

const FORBIDDEN_PATH_KEYS = /* @__PURE__ */ new Set(["__proto__", "constructor", "prototype"]);

const dateTimeFormat = new Intl.DateTimeFormat([], {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false
});
const levels = {
  debug: 20,
  info: 30,
  warn: 40,
  error: 50,
  silent: 90
};
function log(opts, level, label, message, newLine = true) {
  const logLevel = opts.level;
  const dest = opts.destination;
  const event = {
    label,
    level,
    message,
    newLine
  };
  if (!isLogLevelEnabled(logLevel, level)) {
    return;
  }
  dest.write(event);
}
function isLogLevelEnabled(configuredLogLevel, level) {
  return levels[configuredLogLevel] <= levels[level];
}
function info(opts, label, message, newLine = true) {
  return log(opts, "info", label, message, newLine);
}
function warn(opts, label, message, newLine = true) {
  return log(opts, "warn", label, message, newLine);
}
function error(opts, label, message, newLine = true) {
  return log(opts, "error", label, message, newLine);
}
function debug(...args) {
  if ("_astroGlobalDebug" in globalThis) {
    globalThis._astroGlobalDebug(...args);
  }
}
function getEventPrefix({ level, label }) {
  const timestamp = `${dateTimeFormat.format(/* @__PURE__ */ new Date())}`;
  const prefix = [];
  if (level === "error" || level === "warn") {
    prefix.push(colors.bold(timestamp));
    prefix.push(`[${level.toUpperCase()}]`);
  } else {
    prefix.push(timestamp);
  }
  if (label) {
    prefix.push(`[${label}]`);
  }
  if (level === "error") {
    return colors.red(prefix.join(" "));
  }
  if (level === "warn") {
    return colors.yellow(prefix.join(" "));
  }
  if (prefix.length === 1) {
    return colors.dim(prefix[0]);
  }
  return colors.dim(prefix[0]) + " " + colors.blue(prefix.splice(1).join(" "));
}
class AstroLogger {
  options;
  constructor(options) {
    this.options = options;
  }
  info(label, message, newLine = true) {
    info(this.options, label, message, newLine);
  }
  warn(label, message, newLine = true) {
    warn(this.options, label, message, newLine);
  }
  error(label, message, newLine = true) {
    error(this.options, label, message, newLine);
  }
  debug(label, ...messages) {
    debug(label, ...messages);
  }
  level() {
    return this.options.level;
  }
  forkIntegrationLogger(label) {
    return new AstroIntegrationLogger(this.options, label);
  }
  setDestination(destination) {
    this.options.destination = destination;
  }
  /**
   * It calls the `close` function of the provided destination, if it exists.
   */
  close() {
    if (this.options.destination.close) {
      this.options.destination.close();
    }
  }
  /**
   * It calls the `flush` function of the provided destination, if it exists.
   */
  flush() {
    if (this.options.destination.flush) {
      this.options.destination.flush();
    }
  }
}
class AstroIntegrationLogger {
  options;
  label;
  constructor(logging, label) {
    this.options = logging;
    this.label = label;
  }
  /**
   * Creates a new logger instance with a new label, but the same log options.
   */
  fork(label) {
    return new AstroIntegrationLogger(this.options, label);
  }
  info(message) {
    info(this.options, this.label, message);
  }
  warn(message) {
    warn(this.options, this.label, message);
  }
  error(message) {
    error(this.options, this.label, message);
  }
  debug(message) {
    debug(this.label, message);
  }
  /**
   * It calls the `flush` function of the provided destination, if it exists.
   */
  flush() {
    if (this.options.destination.flush) {
      this.options.destination.flush();
    }
  }
  /**
   * It calls the `close` function of the provided destination, if it exists.
   */
  close() {
    if (this.options.destination.close) {
      this.options.destination.close();
    }
  }
}

function matchesLevel(messageLevel, configuredLevel) {
  return levels[messageLevel] >= levels[configuredLevel];
}

function nodeLogDestination(config = {}) {
  const { level = "info" } = config;
  return {
    write(event) {
      let dest = process.stderr;
      if (levels[event.level] < levels["error"]) {
        dest = process.stdout;
      }
      if (!matchesLevel(event.level, level)) {
        return;
      }
      let trailingLine = event.newLine ? "\n" : "";
      if (event.label === "SKIP_FORMAT") {
        dest.write(event.message + trailingLine);
      } else {
        dest.write(getEventPrefix(event) + " " + event.message + trailingLine);
      }
    }
  };
}
function node_default(options) {
  return nodeLogDestination(options);
}

function consoleLogDestination(config = {}) {
  const { level = "info" } = config;
  return {
    write(event) {
      let dest = console.error;
      if (levels[event.level] < levels["error"]) {
        dest = console.info;
      }
      if (!matchesLevel(event.level, level)) {
        return;
      }
      if (event.label === "SKIP_FORMAT") {
        dest(event.message);
      } else {
        dest(getEventPrefix(event) + " " + event.message);
      }
    }
  };
}
function createConsoleLogger({ level }) {
  return new AstroLogger({
    level,
    destination: consoleLogDestination()
  });
}
function console_default(options) {
  return consoleLogDestination(options);
}

const SGR_REGEX = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, "g");
function jsonLoggerDestination(config = {}) {
  const { pretty = false, level = "info" } = config;
  return {
    write(event) {
      let dest = process.stderr;
      if (levels[event.level] < levels["error"]) {
        dest = process.stdout;
      }
      if (!matchesLevel(event.level, level)) {
        return;
      }
      let trailingLine = event.newLine ? "\n" : "";
      const message = event.message.replace(SGR_REGEX, "");
      if (pretty) {
        dest.write(
          JSON.stringify({ message, label: event.label, level: event.level }, null, 2) + trailingLine
        );
      } else {
        dest.write(
          JSON.stringify({ message, label: event.label, level: event.level }) + trailingLine
        );
      }
    }
  };
}

function compose(destinations) {
  return {
    write(chunk) {
      for (const logger of destinations) {
        logger.write(chunk);
      }
    },
    flush() {
      for (const logger of destinations) {
        if (logger.flush) {
          logger.flush();
        }
      }
    },
    close() {
      for (const logger of destinations) {
        if (logger.close) {
          logger.close();
        }
      }
    }
  };
}

async function loadLogger(config, level = "info") {
  let cause = void 0;
  try {
    switch (config.entrypoint) {
      case "astro/logger/node": {
        return new AstroLogger({
          destination: node_default(config.config),
          level
        });
      }
      case "astro/logger/console": {
        return new AstroLogger({
          destination: console_default(config.config),
          level
        });
      }
      case "astro/logger/json": {
        return new AstroLogger({
          destination: jsonLoggerDestination(config.config),
          level
        });
      }
      case "astro/logger/compose": {
        let destinations = [];
        if (config.config?.loggers) {
          const loggers = config.config?.loggers;
          destinations = await Promise.all(
            loggers.map(async (loggerConfig) => {
              const logger = await import(
                /* @vite-ignore */
                loggerConfig.entrypoint
              );
              return logger.default(loggerConfig.config);
            })
          );
        }
        return new AstroLogger({
          destination: compose(destinations),
          level
        });
      }
      default: {
        const nodeLogger = await import(
          /* @vite-ignore */
          config.entrypoint
        );
        return new AstroLogger({
          destination: nodeLogger.default(config.config),
          level
        });
      }
    }
  } catch (e) {
    if (e instanceof Error) {
      cause = e;
    }
  }
  const error = new AstroError({
    ...UnableToLoadLogger,
    message: UnableToLoadLogger.message(config.entrypoint)
  });
  if (cause) {
    error.cause = cause;
  }
  throw error;
}

const PipelineFeatures = {
  redirects: 1 << 0,
  sessions: 1 << 1,
  actions: 1 << 2,
  middleware: 1 << 3,
  i18n: 1 << 4,
  cache: 1 << 5
};
const ALL_PIPELINE_FEATURES = PipelineFeatures.redirects | PipelineFeatures.sessions | PipelineFeatures.actions | PipelineFeatures.middleware | PipelineFeatures.i18n | PipelineFeatures.cache;
class Pipeline {
  internalMiddleware;
  resolvedMiddleware = void 0;
  resolvedLogger = false;
  resolvedActions = void 0;
  resolvedSessionDriver = void 0;
  resolvedCacheProvider = void 0;
  compiledCacheRoutes = void 0;
  nodePool;
  htmlStringCache;
  /**
   * Bit mask of pipeline features activated by handler classes.
   * Each handler sets its bit via `|=`. Only meaningful when a
   * custom `src/app.ts` fetch handler is in use.
   */
  usedFeatures = 0;
  logger;
  manifest;
  /**
   * "development" or "production" only
   */
  runtimeMode;
  renderers;
  resolve;
  streaming;
  /**
   * Used to provide better error messages for `Astro.clientAddress`
   */
  adapterName;
  clientDirectives;
  inlinedScripts;
  compressHTML;
  i18n;
  middleware;
  routeCache;
  /**
   * Used for `Astro.site`.
   */
  site;
  /**
   * Array of built-in, internal, routes.
   * Used to find the route module
   */
  defaultRoutes;
  actions;
  sessionDriver;
  cacheProvider;
  cacheConfig;
  serverIslands;
  /** Route data derived from the manifest, used for route matching. */
  manifestData;
  /** Pattern-matching router built from manifestData. */
  #router;
  constructor(logger, manifest, runtimeMode, renderers, resolve, streaming, adapterName = manifest.adapterName, clientDirectives = manifest.clientDirectives, inlinedScripts = manifest.inlinedScripts, compressHTML = manifest.compressHTML, i18n = manifest.i18n, middleware = manifest.middleware, routeCache = new RouteCache(logger, runtimeMode), site = manifest.site ? new URL(manifest.site) : void 0, defaultRoutes = createDefaultRoutes(manifest), actions = manifest.actions, sessionDriver = manifest.sessionDriver, cacheProvider = manifest.cacheProvider, cacheConfig = manifest.cacheConfig, serverIslands = manifest.serverIslandMappings) {
    this.logger = logger;
    this.manifest = manifest;
    this.runtimeMode = runtimeMode;
    this.renderers = renderers;
    this.resolve = resolve;
    this.streaming = streaming;
    this.adapterName = adapterName;
    this.clientDirectives = clientDirectives;
    this.inlinedScripts = inlinedScripts;
    this.compressHTML = compressHTML;
    this.i18n = i18n;
    this.middleware = middleware;
    this.routeCache = routeCache;
    this.site = site;
    this.defaultRoutes = defaultRoutes;
    this.actions = actions;
    this.sessionDriver = sessionDriver;
    this.cacheProvider = cacheProvider;
    this.cacheConfig = cacheConfig;
    this.serverIslands = serverIslands;
    this.manifestData = { routes: (manifest.routes ?? []).map((route) => route.routeData) };
    ensure404Route(this.manifestData);
    this.#router = new Router(this.manifestData.routes, {
      base: manifest.base,
      trailingSlash: manifest.trailingSlash,
      buildFormat: manifest.buildFormat
    });
    this.internalMiddleware = [];
    if (manifest.experimentalQueuedRendering.enabled) {
      this.nodePool = this.createNodePool(
        manifest.experimentalQueuedRendering.poolSize ?? 1e3,
        false
      );
      if (manifest.experimentalQueuedRendering.contentCache) {
        this.htmlStringCache = this.createStringCache();
      }
    }
  }
  /**
   * Low-level route matching against the manifest routes. Returns the
   * matched `RouteData` or `undefined`. Does not filter prerendered
   * routes or check public assets — use `BaseApp.match()` for that.
   */
  matchRoute(pathname) {
    const match = this.#router.match(pathname, { allowWithoutBase: true });
    if (match.type !== "match") return void 0;
    return match.route;
  }
  /**
   * Returns all routes matching the given pathname, in priority order.
   * Used when the first match cannot serve the request (e.g. a
   * prerendered dynamic route that doesn't cover this specific path)
   * and the caller needs to try subsequent matches.
   */
  matchAllRoutes(pathname) {
    return this.#router.matchAll(pathname, { allowWithoutBase: true });
  }
  /**
   * Rebuilds the internal router after routes have been added or
   * removed (e.g. by the dev server on HMR).
   */
  rebuildRouter() {
    this.#router = new Router(this.manifestData.routes, {
      base: this.manifest.base,
      trailingSlash: this.manifest.trailingSlash,
      buildFormat: this.manifest.buildFormat
    });
  }
  /**
   * Resolves the middleware from the manifest, and returns the `onRequest` function. If `onRequest` isn't there,
   * it returns a no-op function
   */
  async getMiddleware() {
    if (this.resolvedMiddleware) {
      return this.resolvedMiddleware;
    }
    if (this.middleware) {
      const middlewareInstance = await this.middleware();
      const onRequest = middlewareInstance.onRequest ?? NOOP_MIDDLEWARE_FN;
      const internalMiddlewares = [onRequest];
      if (this.manifest.checkOrigin) {
        internalMiddlewares.unshift(createOriginCheckMiddleware());
      }
      this.resolvedMiddleware = sequence(...internalMiddlewares);
      return this.resolvedMiddleware;
    } else {
      this.resolvedMiddleware = NOOP_MIDDLEWARE_FN;
      return this.resolvedMiddleware;
    }
  }
  /**
   * Clears the cached middleware so it is re-resolved on the next request.
   * Called via HMR when middleware files change during development.
   */
  clearMiddleware() {
    this.resolvedMiddleware = void 0;
  }
  /**
   * Resolves the logger destination from the manifest and updates the pipeline logger.
   * If the user configured `experimental.logger`, the bundled logger factory is loaded
   * and replaces the default console destination. This is lazy and only resolves once.
   */
  async getLogger() {
    if (this.resolvedLogger) {
      return this.logger;
    }
    this.resolvedLogger = true;
    if (this.manifest.experimentalLogger) {
      this.logger = await loadLogger(this.manifest.experimentalLogger);
    }
    return this.logger;
  }
  async getActions() {
    if (this.resolvedActions) {
      return this.resolvedActions;
    } else if (this.actions) {
      this.resolvedActions = await this.actions();
      return this.resolvedActions;
    }
    return NOOP_ACTIONS_MOD;
  }
  async getSessionDriver() {
    if (this.resolvedSessionDriver !== void 0) {
      return this.resolvedSessionDriver;
    }
    if (this.sessionDriver) {
      const driverModule = await this.sessionDriver();
      this.resolvedSessionDriver = driverModule?.default || null;
      return this.resolvedSessionDriver;
    }
    this.resolvedSessionDriver = null;
    return null;
  }
  async getCacheProvider() {
    if (this.resolvedCacheProvider !== void 0) {
      return this.resolvedCacheProvider;
    }
    if (this.cacheProvider) {
      const mod = await this.cacheProvider();
      const factory = mod?.default || null;
      this.resolvedCacheProvider = factory ? factory(this.cacheConfig?.options) : null;
      return this.resolvedCacheProvider;
    }
    this.resolvedCacheProvider = null;
    return null;
  }
  async getServerIslands() {
    if (this.serverIslands) {
      return this.serverIslands();
    }
    return {
      serverIslandMap: /* @__PURE__ */ new Map(),
      serverIslandNameMap: /* @__PURE__ */ new Map()
    };
  }
  async getAction(path) {
    const pathKeys = path.split(".").map((key) => decodeURIComponent(key));
    let { server } = await this.getActions();
    if (!server || !(typeof server === "object")) {
      throw new TypeError(
        `Expected \`server\` export in actions file to be an object. Received ${typeof server}.`
      );
    }
    for (const key of pathKeys) {
      if (FORBIDDEN_PATH_KEYS.has(key)) {
        throw new AstroError({
          ...ActionNotFoundError,
          message: ActionNotFoundError.message(pathKeys.join("."))
        });
      }
      if (!Object.hasOwn(server, key)) {
        throw new AstroError({
          ...ActionNotFoundError,
          message: ActionNotFoundError.message(pathKeys.join("."))
        });
      }
      server = server[key];
    }
    if (typeof server !== "function") {
      throw new TypeError(
        `Expected handler for action ${pathKeys.join(".")} to be a function. Received ${typeof server}.`
      );
    }
    return server;
  }
  async getModuleForRoute(route) {
    for (const defaultRoute of this.defaultRoutes) {
      if (route.component === defaultRoute.component) {
        return {
          page: () => Promise.resolve(defaultRoute.instance)
        };
      }
    }
    if (route.type === "redirect") {
      return RedirectSinglePageBuiltModule;
    } else {
      if (this.manifest.pageMap) {
        const importComponentInstance = this.manifest.pageMap.get(route.component);
        if (!importComponentInstance) {
          throw new Error(
            `Unexpectedly unable to find a component instance for route ${route.route}`
          );
        }
        return await importComponentInstance();
      } else if (this.manifest.pageModule) {
        return this.manifest.pageModule;
      }
      throw new Error(
        "Astro couldn't find the correct page to render, probably because it wasn't correctly mapped for SSR usage. This is an internal error, please file an issue."
      );
    }
  }
  createNodePool(poolSize, stats) {
    return new NodePool(poolSize, stats);
  }
  createStringCache() {
    return new HTMLStringCache(1e3);
  }
}

function getFunctionExpression(slot) {
  if (!slot) return;
  const expressions = slot?.expressions?.filter(
    (e) => isRenderInstruction(e) === false || isRenderTemplateResult(e)
  );
  if (expressions?.length !== 1) return;
  const expression = expressions[0];
  if (isRenderTemplateResult(expression)) {
    return getFunctionExpression(expression);
  }
  return expression;
}
class Slots {
  #result;
  #slots;
  #logger;
  constructor(result, slots, logger) {
    this.#result = result;
    this.#slots = slots;
    this.#logger = logger;
    if (slots) {
      for (const key of Object.keys(slots)) {
        if (this[key] !== void 0) {
          throw new AstroError({
            ...ReservedSlotName,
            message: ReservedSlotName.message(key)
          });
        }
        Object.defineProperty(this, key, {
          get() {
            return true;
          },
          enumerable: true
        });
      }
    }
  }
  has(name) {
    if (!this.#slots) return false;
    return Boolean(this.#slots[name]);
  }
  async render(name, args = []) {
    if (!this.#slots || !this.has(name)) return;
    const result = this.#result;
    if (!Array.isArray(args)) {
      this.#logger.warn(
        null,
        `Expected second parameter to be an array, received a ${typeof args}. If you're trying to pass an array as a single argument and getting unexpected results, make sure you're passing your array as an item of an array. Ex: Astro.slots.render('default', [["Hello", "World"]])`
      );
    } else if (args.length > 0) {
      const slotValue = this.#slots[name];
      const component = typeof slotValue === "function" ? await slotValue(result) : await slotValue;
      const expression = getFunctionExpression(component);
      if (expression) {
        const slot = async () => typeof expression === "function" ? expression(...args) : expression;
        return await renderSlotToString(result, slot).then((res) => {
          return res;
        });
      }
      if (typeof component === "function") {
        return await renderJSX(result, component(...args)).then(
          (res) => res != null ? String(res) : res
        );
      }
    }
    const content = await renderSlotToString(result, this.#slots[name]);
    const outHTML = chunkToString(result, content);
    return outHTML;
  }
}

function matchPattern(url, remotePattern) {
  return matchProtocol(url, remotePattern.protocol) && matchHostname(url, remotePattern.hostname, true) && matchPort(url, remotePattern.port) && matchPathname(url, remotePattern.pathname, true);
}
function matchPort(url, port) {
  return !port || port === url.port;
}
function matchProtocol(url, protocol) {
  return !protocol || protocol === url.protocol.slice(0, -1);
}
function matchHostname(url, hostname, allowWildcard = false) {
  if (!hostname) {
    return true;
  } else if (!allowWildcard || !hostname.startsWith("*")) {
    return hostname === url.hostname;
  } else if (hostname.startsWith("**.")) {
    const slicedHostname = hostname.slice(2);
    return slicedHostname !== url.hostname && url.hostname.endsWith(slicedHostname);
  } else if (hostname.startsWith("*.")) {
    const slicedHostname = hostname.slice(1);
    if (!url.hostname.endsWith(slicedHostname)) {
      return false;
    }
    const subdomainWithDot = url.hostname.slice(0, -(slicedHostname.length - 1));
    return subdomainWithDot.endsWith(".") && !subdomainWithDot.slice(0, -1).includes(".");
  }
  return false;
}
function matchPathname(url, pathname, allowWildcard = false) {
  if (!pathname) {
    return true;
  } else if (!allowWildcard || !pathname.endsWith("*")) {
    return pathname === url.pathname;
  } else if (pathname.endsWith("/**")) {
    const slicedPathname = pathname.slice(0, -2);
    return slicedPathname !== url.pathname && url.pathname.startsWith(slicedPathname);
  } else if (pathname.endsWith("/*")) {
    const slicedPathname = pathname.slice(0, -1);
    if (!url.pathname.startsWith(slicedPathname)) {
      return false;
    }
    const additionalPathChunks = url.pathname.slice(slicedPathname.length).split("/").filter(Boolean);
    return additionalPathChunks.length === 1;
  }
  return false;
}
function isRemoteAllowed(src, {
  domains,
  remotePatterns
}) {
  if (!URL.canParse(src)) {
    return false;
  }
  const url = new URL(src);
  if (!["http:", "https:", "data:"].includes(url.protocol)) {
    return false;
  }
  return domains.some((domain) => matchHostname(url, domain)) || remotePatterns.some((remotePattern) => matchPattern(url, remotePattern));
}

const decoder = new TextDecoder();
const toUTF8String = (input, start = 0, end = input.length) => decoder.decode(input.slice(start, end));
const toHexString = (input, start = 0, end = input.length) => input.slice(start, end).reduce((memo, i) => memo + `0${i.toString(16)}`.slice(-2), "");
const getView = (input, offset) => new DataView(input.buffer, input.byteOffset + offset);
const readInt16LE = (input, offset = 0) => getView(input, offset).getInt16(0, true);
const readUInt16BE = (input, offset = 0) => getView(input, offset).getUint16(0, false);
const readUInt16LE = (input, offset = 0) => getView(input, offset).getUint16(0, true);
const readUInt24LE = (input, offset = 0) => {
  const view = getView(input, offset);
  return view.getUint16(0, true) + (view.getUint8(2) << 16);
};
const readInt32LE = (input, offset = 0) => getView(input, offset).getInt32(0, true);
const readUInt32BE = (input, offset = 0) => getView(input, offset).getUint32(0, false);
const readUInt32LE = (input, offset = 0) => getView(input, offset).getUint32(0, true);
const readUInt64 = (input, offset, isBigEndian) => getView(input, offset).getBigUint64(0, !isBigEndian);
const methods = {
  readUInt16BE,
  readUInt16LE,
  readUInt32BE,
  readUInt32LE
};
function readUInt(input, bits, offset = 0, isBigEndian = false) {
  const endian = isBigEndian ? "BE" : "LE";
  const methodName = `readUInt${bits}${endian}`;
  return methods[methodName](input, offset);
}
function readBox(input, offset) {
  if (input.length - offset < 4) return;
  const boxSize = readUInt32BE(input, offset);
  if (input.length - offset < boxSize) return;
  return {
    name: toUTF8String(input, 4 + offset, 8 + offset),
    offset,
    size: boxSize
  };
}
function findBox(input, boxName, currentOffset) {
  while (currentOffset < input.length) {
    const box = readBox(input, currentOffset);
    if (!box) break;
    if (box.name === boxName) return box;
    currentOffset += box.size > 0 ? box.size : 8;
  }
}

const BMP = {
  validate: (input) => toUTF8String(input, 0, 2) === "BM",
  calculate: (input) => ({
    height: Math.abs(readInt32LE(input, 22)),
    width: readUInt32LE(input, 18)
  })
};

const TYPE_ICON = 1;
const SIZE_HEADER$1 = 2 + 2 + 2;
const SIZE_IMAGE_ENTRY = 1 + 1 + 1 + 1 + 2 + 2 + 4 + 4;
function getSizeFromOffset(input, offset) {
  const value = input[offset];
  return value === 0 ? 256 : value;
}
function getImageSize$1(input, imageIndex) {
  const offset = SIZE_HEADER$1 + imageIndex * SIZE_IMAGE_ENTRY;
  return {
    height: getSizeFromOffset(input, offset + 1),
    width: getSizeFromOffset(input, offset)
  };
}
const ICO = {
  validate(input) {
    const reserved = readUInt16LE(input, 0);
    const imageCount = readUInt16LE(input, 4);
    if (reserved !== 0 || imageCount === 0) return false;
    const imageType = readUInt16LE(input, 2);
    return imageType === TYPE_ICON;
  },
  calculate(input) {
    const nbImages = readUInt16LE(input, 4);
    const imageSize = getImageSize$1(input, 0);
    if (nbImages === 1) return imageSize;
    const images = [];
    for (let imageIndex = 0; imageIndex < nbImages; imageIndex += 1) {
      images.push(getImageSize$1(input, imageIndex));
    }
    return {
      width: imageSize.width,
      height: imageSize.height,
      images
    };
  }
};

const TYPE_CURSOR = 2;
const CUR = {
  validate(input) {
    const reserved = readUInt16LE(input, 0);
    const imageCount = readUInt16LE(input, 4);
    if (reserved !== 0 || imageCount === 0) return false;
    const imageType = readUInt16LE(input, 2);
    return imageType === TYPE_CURSOR;
  },
  calculate: (input) => ICO.calculate(input)
};

const DDS = {
  validate: (input) => readUInt32LE(input, 0) === 542327876,
  calculate: (input) => ({
    height: readUInt32LE(input, 12),
    width: readUInt32LE(input, 16)
  })
};

const gifRegexp = /^GIF8[79]a/;
const GIF = {
  validate: (input) => gifRegexp.test(toUTF8String(input, 0, 6)),
  calculate: (input) => ({
    height: readUInt16LE(input, 8),
    width: readUInt16LE(input, 6)
  })
};

const brandMap = {
  avif: "avif",
  avis: "avif",
  // avif-sequence
  mif1: "heif",
  msf1: "heif",
  // heif-sequence
  heic: "heic",
  heix: "heic",
  hevc: "heic",
  // heic-sequence
  hevx: "heic"
  // heic-sequence
};
function detectType(input, start, end) {
  let hasAvif = false;
  let hasHeic = false;
  let hasHeif = false;
  for (let i = start; i <= end; i += 4) {
    const brand = toUTF8String(input, i, i + 4);
    if (brand === "avif" || brand === "avis") hasAvif = true;
    else if (brand === "heic" || brand === "heix" || brand === "hevc" || brand === "hevx") hasHeic = true;
    else if (brand === "mif1" || brand === "msf1") hasHeif = true;
  }
  if (hasAvif) return "avif";
  if (hasHeic) return "heic";
  if (hasHeif) return "heif";
}
const HEIF = {
  validate(input) {
    const boxType = toUTF8String(input, 4, 8);
    if (boxType !== "ftyp") return false;
    const ftypBox = findBox(input, "ftyp", 0);
    if (!ftypBox) return false;
    const brand = toUTF8String(input, ftypBox.offset + 8, ftypBox.offset + 12);
    return brand in brandMap;
  },
  calculate(input) {
    const metaBox = findBox(input, "meta", 0);
    const iprpBox = metaBox && findBox(input, "iprp", metaBox.offset + 12);
    const ipcoBox = iprpBox && findBox(input, "ipco", iprpBox.offset + 8);
    if (!ipcoBox) {
      throw new TypeError("Invalid HEIF, no ipco box found");
    }
    const type = detectType(input, 8, metaBox.offset);
    const images = [];
    let currentOffset = ipcoBox.offset + 8;
    while (currentOffset < ipcoBox.offset + ipcoBox.size) {
      const ispeBox = findBox(input, "ispe", currentOffset);
      if (!ispeBox) break;
      const rawWidth = readUInt32BE(input, ispeBox.offset + 12);
      const rawHeight = readUInt32BE(input, ispeBox.offset + 16);
      const clapBox = findBox(input, "clap", currentOffset);
      let width = rawWidth;
      let height = rawHeight;
      if (clapBox && clapBox.offset < ipcoBox.offset + ipcoBox.size) {
        const cropRight = readUInt32BE(input, clapBox.offset + 12);
        width = rawWidth - cropRight;
      }
      images.push({ height, width });
      currentOffset = ispeBox.offset + ispeBox.size;
    }
    if (images.length === 0) {
      throw new TypeError("Invalid HEIF, no sizes found");
    }
    return {
      width: images[0].width,
      height: images[0].height,
      type,
      ...images.length > 1 ? { images } : {}
    };
  }
};

const SIZE_HEADER = 4 + 4;
const FILE_LENGTH_OFFSET = 4;
const ENTRY_LENGTH_OFFSET = 4;
const ICON_TYPE_SIZE = {
  ICON: 32,
  "ICN#": 32,
  // m => 16 x 16
  "icm#": 16,
  icm4: 16,
  icm8: 16,
  // s => 16 x 16
  "ics#": 16,
  ics4: 16,
  ics8: 16,
  is32: 16,
  s8mk: 16,
  icp4: 16,
  // l => 32 x 32
  icl4: 32,
  icl8: 32,
  il32: 32,
  l8mk: 32,
  icp5: 32,
  ic11: 32,
  // h => 48 x 48
  ich4: 48,
  ich8: 48,
  ih32: 48,
  h8mk: 48,
  // . => 64 x 64
  icp6: 64,
  ic12: 32,
  // t => 128 x 128
  it32: 128,
  t8mk: 128,
  ic07: 128,
  // . => 256 x 256
  ic08: 256,
  ic13: 256,
  // . => 512 x 512
  ic09: 512,
  ic14: 512,
  // . => 1024 x 1024
  ic10: 1024
};
function readImageHeader(input, imageOffset) {
  const imageLengthOffset = imageOffset + ENTRY_LENGTH_OFFSET;
  return [
    toUTF8String(input, imageOffset, imageLengthOffset),
    readUInt32BE(input, imageLengthOffset)
  ];
}
function getImageSize(type) {
  const size = ICON_TYPE_SIZE[type];
  return { width: size, height: size, type };
}
const ICNS = {
  validate: (input) => toUTF8String(input, 0, 4) === "icns",
  calculate(input) {
    const inputLength = input.length;
    const fileLength = readUInt32BE(input, FILE_LENGTH_OFFSET);
    let imageOffset = SIZE_HEADER;
    const images = [];
    while (imageOffset < fileLength && imageOffset < inputLength) {
      const imageHeader = readImageHeader(input, imageOffset);
      const imageSize = getImageSize(imageHeader[0]);
      images.push(imageSize);
      imageOffset += imageHeader[1];
    }
    if (images.length === 0) {
      throw new TypeError("Invalid ICNS, no sizes found");
    }
    return {
      width: images[0].width,
      height: images[0].height,
      ...images.length > 1 ? { images } : {}
    };
  }
};

const J2C = {
  // TODO: this doesn't seem right. SIZ marker doesn't have to be right after the SOC
  validate: (input) => readUInt32BE(input, 0) === 4283432785,
  calculate: (input) => ({
    height: readUInt32BE(input, 12),
    width: readUInt32BE(input, 8)
  })
};

const JP2 = {
  validate(input) {
    const boxType = toUTF8String(input, 4, 8);
    if (boxType !== "jP  ") return false;
    const ftypBox = findBox(input, "ftyp", 0);
    if (!ftypBox) return false;
    const brand = toUTF8String(input, ftypBox.offset + 8, ftypBox.offset + 12);
    return brand === "jp2 ";
  },
  calculate(input) {
    const jp2hBox = findBox(input, "jp2h", 0);
    const ihdrBox = jp2hBox && findBox(input, "ihdr", jp2hBox.offset + 8);
    if (ihdrBox) {
      return {
        height: readUInt32BE(input, ihdrBox.offset + 8),
        width: readUInt32BE(input, ihdrBox.offset + 12)
      };
    }
    throw new TypeError("Unsupported JPEG 2000 format");
  }
};

const EXIF_MARKER = "45786966";
const APP1_DATA_SIZE_BYTES = 2;
const EXIF_HEADER_BYTES = 6;
const TIFF_BYTE_ALIGN_BYTES = 2;
const BIG_ENDIAN_BYTE_ALIGN = "4d4d";
const LITTLE_ENDIAN_BYTE_ALIGN = "4949";
const IDF_ENTRY_BYTES = 12;
const NUM_DIRECTORY_ENTRIES_BYTES = 2;
function isEXIF(input) {
  return toHexString(input, 2, 6) === EXIF_MARKER;
}
function extractSize(input, index) {
  return {
    height: readUInt16BE(input, index),
    width: readUInt16BE(input, index + 2)
  };
}
function extractOrientation(exifBlock, isBigEndian) {
  const idfOffset = 8;
  const offset = EXIF_HEADER_BYTES + idfOffset;
  const idfDirectoryEntries = readUInt(exifBlock, 16, offset, isBigEndian);
  for (let directoryEntryNumber = 0; directoryEntryNumber < idfDirectoryEntries; directoryEntryNumber++) {
    const start = offset + NUM_DIRECTORY_ENTRIES_BYTES + directoryEntryNumber * IDF_ENTRY_BYTES;
    const end = start + IDF_ENTRY_BYTES;
    if (start > exifBlock.length) {
      return;
    }
    const block = exifBlock.slice(start, end);
    const tagNumber = readUInt(block, 16, 0, isBigEndian);
    if (tagNumber === 274) {
      const dataFormat = readUInt(block, 16, 2, isBigEndian);
      if (dataFormat !== 3) {
        return;
      }
      const numberOfComponents = readUInt(block, 32, 4, isBigEndian);
      if (numberOfComponents !== 1) {
        return;
      }
      return readUInt(block, 16, 8, isBigEndian);
    }
  }
}
function validateExifBlock(input, index) {
  const exifBlock = input.slice(APP1_DATA_SIZE_BYTES, index);
  const byteAlign = toHexString(
    exifBlock,
    EXIF_HEADER_BYTES,
    EXIF_HEADER_BYTES + TIFF_BYTE_ALIGN_BYTES
  );
  const isBigEndian = byteAlign === BIG_ENDIAN_BYTE_ALIGN;
  const isLittleEndian = byteAlign === LITTLE_ENDIAN_BYTE_ALIGN;
  if (isBigEndian || isLittleEndian) {
    return extractOrientation(exifBlock, isBigEndian);
  }
}
function validateInput(input, index) {
  if (index > input.length) {
    throw new TypeError("Corrupt JPG, exceeded buffer limits");
  }
}
const JPG = {
  validate: (input) => toHexString(input, 0, 2) === "ffd8",
  calculate(_input) {
    let input = _input.slice(4);
    let orientation;
    let next;
    while (input.length) {
      const i = readUInt16BE(input, 0);
      validateInput(input, i);
      if (input[i] !== 255) {
        input = input.slice(1);
        continue;
      }
      if (isEXIF(input)) {
        orientation = validateExifBlock(input, i);
      }
      next = input[i + 1];
      if (next === 192 || next === 193 || next === 194) {
        const size = extractSize(input, i + 5);
        if (!orientation) {
          return size;
        }
        return {
          height: size.height,
          orientation,
          width: size.width
        };
      }
      input = input.slice(i + 2);
    }
    throw new TypeError("Invalid JPG, no size found");
  }
};

class BitReader {
  // Skip the first 16 bits (2 bytes) of signature
  byteOffset = 2;
  bitOffset = 0;
  input;
  endianness;
  constructor(input, endianness) {
    this.input = input;
    this.endianness = endianness;
  }
  /** Reads a specified number of bits, and move the offset */
  getBits(length = 1) {
    let result = 0;
    let bitsRead = 0;
    while (bitsRead < length) {
      if (this.byteOffset >= this.input.length) {
        throw new Error("Reached end of input");
      }
      const currentByte = this.input[this.byteOffset];
      const bitsLeft = 8 - this.bitOffset;
      const bitsToRead = Math.min(length - bitsRead, bitsLeft);
      if (this.endianness === "little-endian") {
        const mask = (1 << bitsToRead) - 1;
        const bits = currentByte >> this.bitOffset & mask;
        result |= bits << bitsRead;
      } else {
        const mask = (1 << bitsToRead) - 1 << 8 - this.bitOffset - bitsToRead;
        const bits = (currentByte & mask) >> 8 - this.bitOffset - bitsToRead;
        result = result << bitsToRead | bits;
      }
      bitsRead += bitsToRead;
      this.bitOffset += bitsToRead;
      if (this.bitOffset === 8) {
        this.byteOffset++;
        this.bitOffset = 0;
      }
    }
    return result;
  }
}

function calculateImageDimension(reader, isSmallImage) {
  if (isSmallImage) {
    return 8 * (1 + reader.getBits(5));
  }
  const sizeClass = reader.getBits(2);
  const extraBits = [9, 13, 18, 30][sizeClass];
  return 1 + reader.getBits(extraBits);
}
function calculateImageWidth(reader, isSmallImage, widthMode, height) {
  if (isSmallImage && widthMode === 0) {
    return 8 * (1 + reader.getBits(5));
  }
  if (widthMode === 0) {
    return calculateImageDimension(reader, false);
  }
  const aspectRatios = [1, 1.2, 4 / 3, 1.5, 16 / 9, 5 / 4, 2];
  return Math.floor(height * aspectRatios[widthMode - 1]);
}
const JXLStream = {
  validate: (input) => {
    return toHexString(input, 0, 2) === "ff0a";
  },
  calculate(input) {
    const reader = new BitReader(input, "little-endian");
    const isSmallImage = reader.getBits(1) === 1;
    const height = calculateImageDimension(reader, isSmallImage);
    const widthMode = reader.getBits(3);
    const width = calculateImageWidth(reader, isSmallImage, widthMode, height);
    return { width, height };
  }
};

function extractCodestream(input) {
  const jxlcBox = findBox(input, "jxlc", 0);
  if (jxlcBox) {
    return input.slice(jxlcBox.offset + 8, jxlcBox.offset + jxlcBox.size);
  }
  const partialStreams = extractPartialStreams(input);
  if (partialStreams.length > 0) {
    return concatenateCodestreams(partialStreams);
  }
  return void 0;
}
function extractPartialStreams(input) {
  const partialStreams = [];
  let offset = 0;
  while (offset < input.length) {
    const jxlpBox = findBox(input, "jxlp", offset);
    if (!jxlpBox) break;
    partialStreams.push(
      input.slice(jxlpBox.offset + 12, jxlpBox.offset + jxlpBox.size)
    );
    offset = jxlpBox.offset + jxlpBox.size;
  }
  return partialStreams;
}
function concatenateCodestreams(partialCodestreams) {
  const totalLength = partialCodestreams.reduce(
    (acc, curr) => acc + curr.length,
    0
  );
  const codestream = new Uint8Array(totalLength);
  let position = 0;
  for (const partial of partialCodestreams) {
    codestream.set(partial, position);
    position += partial.length;
  }
  return codestream;
}
const JXL = {
  validate: (input) => {
    const boxType = toUTF8String(input, 4, 8);
    if (boxType !== "JXL ") return false;
    const ftypBox = findBox(input, "ftyp", 0);
    if (!ftypBox) return false;
    const brand = toUTF8String(input, ftypBox.offset + 8, ftypBox.offset + 12);
    return brand === "jxl ";
  },
  calculate(input) {
    const codestream = extractCodestream(input);
    if (codestream) return JXLStream.calculate(codestream);
    throw new Error("No codestream found in JXL container");
  }
};

const KTX = {
  validate: (input) => {
    const signature = toUTF8String(input, 1, 7);
    return ["KTX 11", "KTX 20"].includes(signature);
  },
  calculate: (input) => {
    const type = input[5] === 49 ? "ktx" : "ktx2";
    const offset = type === "ktx" ? 36 : 20;
    return {
      height: readUInt32LE(input, offset + 4),
      width: readUInt32LE(input, offset),
      type
    };
  }
};

const pngSignature = "PNG\r\n\n";
const pngImageHeaderChunkName = "IHDR";
const pngFriedChunkName = "CgBI";
const PNG = {
  validate(input) {
    if (pngSignature === toUTF8String(input, 1, 8)) {
      let chunkName = toUTF8String(input, 12, 16);
      if (chunkName === pngFriedChunkName) {
        chunkName = toUTF8String(input, 28, 32);
      }
      if (chunkName !== pngImageHeaderChunkName) {
        throw new TypeError("Invalid PNG");
      }
      return true;
    }
    return false;
  },
  calculate(input) {
    if (toUTF8String(input, 12, 16) === pngFriedChunkName) {
      return {
        height: readUInt32BE(input, 36),
        width: readUInt32BE(input, 32)
      };
    }
    return {
      height: readUInt32BE(input, 20),
      width: readUInt32BE(input, 16)
    };
  }
};

const PNMTypes = {
  P1: "pbm/ascii",
  P2: "pgm/ascii",
  P3: "ppm/ascii",
  P4: "pbm",
  P5: "pgm",
  P6: "ppm",
  P7: "pam",
  PF: "pfm"
};
const handlers = {
  default: (lines) => {
    let dimensions = [];
    while (lines.length > 0) {
      const line = lines.shift();
      if (line[0] === "#") {
        continue;
      }
      dimensions = line.split(" ");
      break;
    }
    if (dimensions.length === 2) {
      return {
        height: Number.parseInt(dimensions[1], 10),
        width: Number.parseInt(dimensions[0], 10)
      };
    }
    throw new TypeError("Invalid PNM");
  },
  pam: (lines) => {
    const size = {};
    while (lines.length > 0) {
      const line = lines.shift();
      if (line.length > 16 || line.charCodeAt(0) > 128) {
        continue;
      }
      const [key, value] = line.split(" ");
      if (key && value) {
        size[key.toLowerCase()] = Number.parseInt(value, 10);
      }
      if (size.height && size.width) {
        break;
      }
    }
    if (size.height && size.width) {
      return {
        height: size.height,
        width: size.width
      };
    }
    throw new TypeError("Invalid PAM");
  }
};
const PNM = {
  validate: (input) => toUTF8String(input, 0, 2) in PNMTypes,
  calculate(input) {
    const signature = toUTF8String(input, 0, 2);
    const type = PNMTypes[signature];
    const lines = toUTF8String(input, 3).split(/[\r\n]+/);
    const handler = handlers[type] || handlers.default;
    return handler(lines);
  }
};

const PSD = {
  validate: (input) => toUTF8String(input, 0, 4) === "8BPS",
  calculate: (input) => ({
    height: readUInt32BE(input, 14),
    width: readUInt32BE(input, 18)
  })
};

const svgReg = /<svg\s([^>"']|"[^"]*"|'[^']*')*>/;
const extractorRegExps = {
  height: /\sheight=(['"])([^%]+?)\1/,
  root: svgReg,
  viewbox: /\sviewBox=(['"])(.+?)\1/i,
  width: /\swidth=(['"])([^%]+?)\1/
};
const INCH_CM = 2.54;
const units = {
  in: 96,
  cm: 96 / INCH_CM,
  em: 16,
  ex: 8,
  m: 96 / INCH_CM * 100,
  mm: 96 / INCH_CM / 10,
  pc: 96 / 72 / 12,
  pt: 96 / 72,
  px: 1
};
const unitsReg = new RegExp(
  `^([0-9.]+(?:e\\d+)?)(${Object.keys(units).join("|")})?$`
);
function parseLength(len) {
  const m = unitsReg.exec(len);
  if (!m) {
    return void 0;
  }
  return Math.round(Number(m[1]) * (units[m[2]] || 1));
}
function parseViewbox(viewbox) {
  const bounds = viewbox.split(" ");
  return {
    height: parseLength(bounds[3]),
    width: parseLength(bounds[2])
  };
}
function parseAttributes(root) {
  const width = extractorRegExps.width.exec(root);
  const height = extractorRegExps.height.exec(root);
  const viewbox = extractorRegExps.viewbox.exec(root);
  return {
    height: height && parseLength(height[2]),
    viewbox: viewbox && parseViewbox(viewbox[2]),
    width: width && parseLength(width[2])
  };
}
function calculateByDimensions(attrs) {
  return {
    height: attrs.height,
    width: attrs.width
  };
}
function calculateByViewbox(attrs, viewbox) {
  const ratio = viewbox.width / viewbox.height;
  if (attrs.width) {
    return {
      height: Math.floor(attrs.width / ratio),
      width: attrs.width
    };
  }
  if (attrs.height) {
    return {
      height: attrs.height,
      width: Math.floor(attrs.height * ratio)
    };
  }
  return {
    height: viewbox.height,
    width: viewbox.width
  };
}
const SVG = {
  // Scan only the first kilo-byte to speed up the check on larger files
  validate: (input) => svgReg.test(toUTF8String(input, 0, 1e3)),
  calculate(input) {
    const root = extractorRegExps.root.exec(toUTF8String(input));
    if (root) {
      const attrs = parseAttributes(root[0]);
      if (attrs.width != null && attrs.height != null) {
        return calculateByDimensions(attrs);
      }
      if (attrs.viewbox) {
        return calculateByViewbox(attrs, attrs.viewbox);
      }
    }
    throw new TypeError("Invalid SVG");
  }
};

const TGA = {
  validate(input) {
    return readUInt16LE(input, 0) === 0 && readUInt16LE(input, 4) === 0;
  },
  calculate(input) {
    return {
      height: readUInt16LE(input, 14),
      width: readUInt16LE(input, 12)
    };
  }
};

const CONSTANTS = {
  TAG: {
    WIDTH: 256,
    HEIGHT: 257,
    COMPRESSION: 259
  },
  TYPE: {
    SHORT: 3,
    LONG: 4,
    LONG8: 16
  },
  ENTRY_SIZE: {
    STANDARD: 12,
    BIG: 20
  },
  COUNT_SIZE: {
    STANDARD: 2,
    BIG: 8
  }
};
function readIFD(input, { isBigEndian, isBigTiff }) {
  const ifdOffset = isBigTiff ? Number(readUInt64(input, 8, isBigEndian)) : readUInt(input, 32, 4, isBigEndian);
  const entryCountSize = isBigTiff ? CONSTANTS.COUNT_SIZE.BIG : CONSTANTS.COUNT_SIZE.STANDARD;
  return input.slice(ifdOffset + entryCountSize);
}
function readTagValue(input, type, offset, isBigEndian) {
  switch (type) {
    case CONSTANTS.TYPE.SHORT:
      return readUInt(input, 16, offset, isBigEndian);
    case CONSTANTS.TYPE.LONG:
      return readUInt(input, 32, offset, isBigEndian);
    case CONSTANTS.TYPE.LONG8: {
      const value = Number(readUInt64(input, offset, isBigEndian));
      if (value > Number.MAX_SAFE_INTEGER) {
        throw new TypeError("Value too large");
      }
      return value;
    }
    default:
      return 0;
  }
}
function nextTag(input, isBigTiff) {
  const entrySize = isBigTiff ? CONSTANTS.ENTRY_SIZE.BIG : CONSTANTS.ENTRY_SIZE.STANDARD;
  if (input.length > entrySize) {
    return input.slice(entrySize);
  }
}
function extractTags(input, { isBigEndian, isBigTiff }) {
  const tags = {};
  let temp = input;
  while (temp?.length) {
    const code = readUInt(temp, 16, 0, isBigEndian);
    const type = readUInt(temp, 16, 2, isBigEndian);
    const length = isBigTiff ? Number(readUInt64(temp, 4, isBigEndian)) : readUInt(temp, 32, 4, isBigEndian);
    if (code === 0) break;
    if (length === 1 && (type === CONSTANTS.TYPE.SHORT || type === CONSTANTS.TYPE.LONG || isBigTiff && type === CONSTANTS.TYPE.LONG8)) {
      const valueOffset = isBigTiff ? 12 : 8;
      tags[code] = readTagValue(temp, type, valueOffset, isBigEndian);
    }
    temp = nextTag(temp, isBigTiff);
  }
  return tags;
}
function determineFormat(input) {
  const signature = toUTF8String(input, 0, 2);
  const version = readUInt(input, 16, 2, signature === "MM");
  return {
    isBigEndian: signature === "MM",
    isBigTiff: version === 43
  };
}
function validateBigTIFFHeader(input, isBigEndian) {
  const byteSize = readUInt(input, 16, 4, isBigEndian);
  const reserved = readUInt(input, 16, 6, isBigEndian);
  if (byteSize !== 8 || reserved !== 0) {
    throw new TypeError("Invalid BigTIFF header");
  }
}
const signatures = /* @__PURE__ */ new Set([
  "49492a00",
  // Little Endian
  "4d4d002a",
  // Big Endian
  "49492b00",
  // BigTIFF Little Endian
  "4d4d002b"
  // BigTIFF Big Endian
]);
const TIFF = {
  validate: (input) => {
    const signature = toHexString(input, 0, 4);
    return signatures.has(signature);
  },
  calculate(input) {
    const format = determineFormat(input);
    if (format.isBigTiff) {
      validateBigTIFFHeader(input, format.isBigEndian);
    }
    const ifdBuffer = readIFD(input, format);
    const tags = extractTags(ifdBuffer, format);
    const info = {
      height: tags[CONSTANTS.TAG.HEIGHT],
      width: tags[CONSTANTS.TAG.WIDTH],
      type: format.isBigTiff ? "bigtiff" : "tiff"
    };
    if (tags[CONSTANTS.TAG.COMPRESSION]) {
      info.compression = tags[CONSTANTS.TAG.COMPRESSION];
    }
    if (!info.width || !info.height) {
      throw new TypeError("Invalid Tiff. Missing tags");
    }
    return info;
  }
};

function calculateExtended(input) {
  return {
    height: 1 + readUInt24LE(input, 7),
    width: 1 + readUInt24LE(input, 4)
  };
}
function calculateLossless(input) {
  return {
    height: 1 + ((input[4] & 15) << 10 | input[3] << 2 | (input[2] & 192) >> 6),
    width: 1 + ((input[2] & 63) << 8 | input[1])
  };
}
function calculateLossy(input) {
  return {
    height: readInt16LE(input, 8) & 16383,
    width: readInt16LE(input, 6) & 16383
  };
}
const WEBP = {
  validate(input) {
    const riffHeader = "RIFF" === toUTF8String(input, 0, 4);
    const webpHeader = "WEBP" === toUTF8String(input, 8, 12);
    const vp8Header = "VP8" === toUTF8String(input, 12, 15);
    return riffHeader && webpHeader && vp8Header;
  },
  calculate(_input) {
    const chunkHeader = toUTF8String(_input, 12, 16);
    const input = _input.slice(20, 30);
    if (chunkHeader === "VP8X") {
      const extendedHeader = input[0];
      const validStart = (extendedHeader & 192) === 0;
      const validEnd = (extendedHeader & 1) === 0;
      if (validStart && validEnd) {
        return calculateExtended(input);
      }
      throw new TypeError("Invalid WebP");
    }
    if (chunkHeader === "VP8 " && input[0] !== 47) {
      return calculateLossy(input);
    }
    const signature = toHexString(input, 3, 6);
    if (chunkHeader === "VP8L" && signature !== "9d012a") {
      return calculateLossless(input);
    }
    throw new TypeError("Invalid WebP");
  }
};

const typeHandlers = /* @__PURE__ */ new Map([
  ["bmp", BMP],
  ["cur", CUR],
  ["dds", DDS],
  ["gif", GIF],
  ["heif", HEIF],
  ["icns", ICNS],
  ["ico", ICO],
  ["j2c", J2C],
  ["jp2", JP2],
  ["jpg", JPG],
  ["jxl", JXL],
  ["jxl-stream", JXLStream],
  ["ktx", KTX],
  ["png", PNG],
  ["pnm", PNM],
  ["psd", PSD],
  ["svg", SVG],
  ["tga", TGA],
  ["tiff", TIFF],
  ["webp", WEBP]
]);
const types = Array.from(typeHandlers.keys());

nodePath.posix.join;

const ASTRO_PATH_HEADER = "x-astro-path";
const ASTRO_PATH_PARAM = "x_astro_path";
const ASTRO_LOCALS_HEADER = "x-astro-locals";
const ASTRO_MIDDLEWARE_SECRET_HEADER = "x-astro-middleware-secret";

const middlewareSecret = "40a5ae79-e43d-406c-8e36-18ab23a61917";

const ACTION_QUERY_PARAMS = {
  actionName: "_action"};
const ACTION_RPC_ROUTE_PATTERN = "/_actions/[...path]";

const __vite_import_meta_env__$1 = {"ASSETS_PREFIX": undefined, "BASE_URL": "/", "DEV": false, "MODE": "production", "PROD": true, "SITE": "https://example.invalid", "SSR": true};
const codeToStatusMap = {
  // Implemented from IANA HTTP Status Code Registry
  // https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  PAYMENT_REQUIRED: 402,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  NOT_ACCEPTABLE: 406,
  PROXY_AUTHENTICATION_REQUIRED: 407,
  REQUEST_TIMEOUT: 408,
  CONFLICT: 409,
  GONE: 410,
  LENGTH_REQUIRED: 411,
  PRECONDITION_FAILED: 412,
  CONTENT_TOO_LARGE: 413,
  URI_TOO_LONG: 414,
  UNSUPPORTED_MEDIA_TYPE: 415,
  RANGE_NOT_SATISFIABLE: 416,
  EXPECTATION_FAILED: 417,
  MISDIRECTED_REQUEST: 421,
  UNPROCESSABLE_CONTENT: 422,
  LOCKED: 423,
  FAILED_DEPENDENCY: 424,
  TOO_EARLY: 425,
  UPGRADE_REQUIRED: 426,
  PRECONDITION_REQUIRED: 428,
  TOO_MANY_REQUESTS: 429,
  REQUEST_HEADER_FIELDS_TOO_LARGE: 431,
  UNAVAILABLE_FOR_LEGAL_REASONS: 451,
  INTERNAL_SERVER_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
  HTTP_VERSION_NOT_SUPPORTED: 505,
  VARIANT_ALSO_NEGOTIATES: 506,
  INSUFFICIENT_STORAGE: 507,
  LOOP_DETECTED: 508,
  NETWORK_AUTHENTICATION_REQUIRED: 511
};
const statusToCodeMap = Object.fromEntries(
  Object.entries(codeToStatusMap).map(([key, value]) => [value, key])
);
class ActionError extends Error {
  type = "AstroActionError";
  code = "INTERNAL_SERVER_ERROR";
  status = 500;
  constructor(params) {
    super(params.message);
    this.code = params.code;
    this.status = ActionError.codeToStatus(params.code);
    if (params.stack) {
      this.stack = params.stack;
    }
  }
  static codeToStatus(code) {
    return codeToStatusMap[code];
  }
  static statusToCode(status) {
    return statusToCodeMap[status] ?? "INTERNAL_SERVER_ERROR";
  }
  static fromJson(body) {
    if (isInputError(body)) {
      return new ActionInputError(body.issues);
    }
    if (isActionError(body)) {
      return new ActionError(body);
    }
    return new ActionError({
      code: "INTERNAL_SERVER_ERROR"
    });
  }
}
function isActionError(error) {
  return typeof error === "object" && error != null && "type" in error && error.type === "AstroActionError";
}
function isInputError(error) {
  return typeof error === "object" && error != null && "type" in error && error.type === "AstroActionInputError" && "issues" in error && Array.isArray(error.issues);
}
class ActionInputError extends ActionError {
  type = "AstroActionInputError";
  // We don't expose all ZodError properties.
  // Not all properties will serialize from server to client,
  // and we don't want to import the full ZodError object into the client.
  issues;
  fields;
  constructor(issues) {
    super({
      message: `Failed to validate: ${JSON.stringify(issues, null, 2)}`,
      code: "BAD_REQUEST"
    });
    this.issues = issues;
    this.fields = {};
    for (const issue of issues) {
      if (issue.path.length > 0) {
        const key = issue.path[0].toString();
        this.fields[key] ??= [];
        this.fields[key]?.push(issue.message);
      }
    }
  }
}
function deserializeActionResult(res) {
  if (res.type === "error") {
    let json;
    try {
      json = JSON.parse(res.body);
    } catch {
      return {
        data: void 0,
        error: new ActionError({
          message: res.body,
          code: "INTERNAL_SERVER_ERROR"
        })
      };
    }
    if (Object.assign(__vite_import_meta_env__$1, { _: "/opt/node22/bin/npm" })?.PROD) {
      return { error: ActionError.fromJson(json), data: void 0 };
    } else {
      const error = ActionError.fromJson(json);
      error.stack = actionResultErrorStack.get();
      return {
        error,
        data: void 0
      };
    }
  }
  if (res.type === "empty") {
    return { data: void 0, error: void 0 };
  }
  return {
    data: parse(res.body, {
      URL: (href) => new URL(href)
    }),
    error: void 0
  };
}
const actionResultErrorStack = /* @__PURE__ */ (function actionResultErrorStackFn() {
  let errorStack;
  return {
    set(stack) {
      errorStack = stack;
    },
    get() {
      return errorStack;
    }
  };
})();
function getActionQueryString(name) {
  const searchParams = new URLSearchParams({ [ACTION_QUERY_PARAMS.actionName]: name });
  return `?${searchParams.toString()}`;
}

const __vite_import_meta_env__ = {"ASSETS_PREFIX": undefined, "BASE_URL": "/", "DEV": false, "MODE": "production", "PROD": true, "SITE": "https://example.invalid", "SSR": true};
function getActionContext(context) {
  const callerInfo = getCallerInfo(context);
  const actionResultAlreadySet = Boolean(context.locals._actionPayload);
  let action = void 0;
  if (callerInfo && context.request.method === "POST" && !actionResultAlreadySet) {
    action = {
      calledFrom: callerInfo.from,
      name: callerInfo.name,
      handler: async () => {
        const pipeline = Reflect.get(context, pipelineSymbol);
        const callerInfoName = shouldAppendForwardSlash(
          pipeline.manifest.trailingSlash,
          pipeline.manifest.buildFormat
        ) ? removeTrailingForwardSlash(callerInfo.name) : callerInfo.name;
        let baseAction;
        try {
          baseAction = await pipeline.getAction(callerInfoName);
        } catch (error) {
          if (error instanceof Error && "name" in error && typeof error.name === "string" && error.name === ActionNotFoundError.name) {
            return { data: void 0, error: new ActionError({ code: "NOT_FOUND" }) };
          }
          throw error;
        }
        const bodySizeLimit = pipeline.manifest.actionBodySizeLimit;
        let input;
        try {
          input = await parseRequestBody(context.request, bodySizeLimit);
        } catch (e) {
          if (e instanceof ActionError) {
            return { data: void 0, error: e };
          }
          if (e instanceof TypeError) {
            return { data: void 0, error: new ActionError({ code: "UNSUPPORTED_MEDIA_TYPE" }) };
          }
          throw e;
        }
        const omitKeys = ["props", "getActionResult", "callAction", "redirect"];
        const actionAPIContext = Object.create(
          Object.getPrototypeOf(context),
          Object.fromEntries(
            Object.entries(Object.getOwnPropertyDescriptors(context)).filter(
              ([key]) => !omitKeys.includes(key)
            )
          )
        );
        Reflect.set(actionAPIContext, ACTION_API_CONTEXT_SYMBOL, true);
        const handler = baseAction.bind(actionAPIContext);
        return handler(input);
      }
    };
  }
  function setActionResult(actionName, actionResult) {
    context.locals._actionPayload = {
      actionResult,
      actionName
    };
  }
  return {
    action,
    setActionResult,
    serializeActionResult,
    deserializeActionResult
  };
}
function getCallerInfo(ctx) {
  if (ctx.routePattern === ACTION_RPC_ROUTE_PATTERN) {
    return { from: "rpc", name: ctx.url.pathname.replace(/^.*\/_actions\//, "") };
  }
  const queryParam = ctx.url.searchParams.get(ACTION_QUERY_PARAMS.actionName);
  if (queryParam) {
    return { from: "form", name: queryParam };
  }
  return void 0;
}
async function parseRequestBody(request, bodySizeLimit) {
  const contentType = request.headers.get("content-type");
  const contentLengthHeader = request.headers.get("content-length");
  const contentLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : void 0;
  const hasContentLength = typeof contentLength === "number" && Number.isFinite(contentLength);
  if (!contentType) return void 0;
  if (hasContentLength && contentLength > bodySizeLimit) {
    throw new ActionError({
      code: "CONTENT_TOO_LARGE",
      message: `Request body exceeds ${bodySizeLimit} bytes`
    });
  }
  try {
    if (hasContentType(contentType, formContentTypes)) {
      if (!hasContentLength) {
        const body = await readBodyWithLimit(request.clone(), bodySizeLimit);
        const formRequest = new Request(request.url, {
          method: request.method,
          headers: request.headers,
          body: toArrayBuffer(body)
        });
        return await formRequest.formData();
      }
      return await request.clone().formData();
    }
    if (hasContentType(contentType, ["application/json"])) {
      if (contentLength === 0) return void 0;
      if (!hasContentLength) {
        const body = await readBodyWithLimit(request.clone(), bodySizeLimit);
        if (body.byteLength === 0) return void 0;
        return JSON.parse(new TextDecoder().decode(body));
      }
      return await request.clone().json();
    }
  } catch (e) {
    if (e instanceof BodySizeLimitError) {
      throw new ActionError({
        code: "CONTENT_TOO_LARGE",
        message: `Request body exceeds ${bodySizeLimit} bytes`
      });
    }
    throw e;
  }
  throw new TypeError("Unsupported content type");
}
const ACTION_API_CONTEXT_SYMBOL = /* @__PURE__ */ Symbol.for("astro.actionAPIContext");
const formContentTypes = ["application/x-www-form-urlencoded", "multipart/form-data"];
function hasContentType(contentType, expected) {
  const type = contentType.split(";")[0].toLowerCase();
  return expected.some((t) => type === t);
}
function serializeActionResult(res) {
  if (res.error) {
    if (Object.assign(__vite_import_meta_env__, { _: "/opt/node22/bin/npm" })?.DEV) {
      actionResultErrorStack.set(res.error.stack);
    }
    let body2;
    if (res.error instanceof ActionInputError) {
      body2 = {
        type: res.error.type,
        issues: res.error.issues,
        fields: res.error.fields
      };
    } else {
      body2 = {
        ...res.error,
        message: res.error.message
      };
    }
    return {
      type: "error",
      status: res.error.status,
      contentType: "application/json",
      body: JSON.stringify(body2)
    };
  }
  if (res.data === void 0) {
    return {
      type: "empty",
      status: 204
    };
  }
  let body;
  try {
    body = stringify$1(res.data, {
      // Add support for URL objects
      URL: (value) => value instanceof URL && value.href
    });
  } catch (e) {
    let hint = ActionsReturnedInvalidDataError.hint;
    if (res.data instanceof Response) {
      hint = REDIRECT_STATUS_CODES.includes(res.data.status) ? "If you need to redirect when the action succeeds, trigger a redirect where the action is called. See the Actions guide for server and client redirect examples: https://docs.astro.build/en/guides/actions." : "If you need to return a Response object, try using a server endpoint instead. See https://docs.astro.build/en/guides/endpoints/#server-endpoints-api-routes";
    }
    throw new AstroError({
      ...ActionsReturnedInvalidDataError,
      message: ActionsReturnedInvalidDataError.message(String(e)),
      hint
    });
  }
  return {
    type: "data",
    status: 200,
    contentType: "application/json+devalue",
    body
  };
}
function toArrayBuffer(buffer) {
  const copy = new Uint8Array(buffer.byteLength);
  copy.set(buffer);
  return copy.buffer;
}

function hasActionPayload(locals) {
  return "_actionPayload" in locals;
}
function createGetActionResult(locals) {
  return (actionFn) => {
    if (!hasActionPayload(locals) || actionFn.toString() !== getActionQueryString(locals._actionPayload.actionName)) {
      return void 0;
    }
    return deserializeActionResult(locals._actionPayload.actionResult);
  };
}
function createCallAction(context) {
  return (baseAction, input) => {
    Reflect.set(context, ACTION_API_CONTEXT_SYMBOL, true);
    const action = baseAction.bind(context);
    return action(input);
  };
}

const DELETED_EXPIRATION = /* @__PURE__ */ new Date(0);
const DELETED_VALUE = "deleted";
const responseSentSymbol = /* @__PURE__ */ Symbol.for("astro.responseSent");
const identity = (value) => value;
class AstroCookie {
  value;
  constructor(value) {
    this.value = value;
  }
  json() {
    if (this.value === void 0) {
      throw new Error(`Cannot convert undefined to an object.`);
    }
    return JSON.parse(this.value);
  }
  number() {
    return Number(this.value);
  }
  boolean() {
    if (this.value === "false") return false;
    if (this.value === "0") return false;
    return Boolean(this.value);
  }
}
class AstroCookies {
  #request;
  #requestValues;
  #outgoing;
  #consumed;
  constructor(request) {
    this.#request = request;
    this.#requestValues = null;
    this.#outgoing = null;
    this.#consumed = false;
  }
  /**
   * Astro.cookies.delete(key) is used to delete a cookie. Using this method will result
   * in a Set-Cookie header added to the response.
   * @param key The cookie to delete
   * @param options Options related to this deletion, such as the path of the cookie.
   */
  delete(key, options) {
    const {
      // @ts-expect-error
      maxAge: _ignoredMaxAge,
      // @ts-expect-error
      expires: _ignoredExpires,
      ...sanitizedOptions
    } = options || {};
    const serializeOptions = {
      expires: DELETED_EXPIRATION,
      ...sanitizedOptions
    };
    this.#ensureOutgoingMap().set(key, [
      DELETED_VALUE,
      serialize(key, DELETED_VALUE, serializeOptions),
      false
    ]);
  }
  /**
   * Astro.cookies.get(key) is used to get a cookie value. The cookie value is read from the
   * request. If you have set a cookie via Astro.cookies.set(key, value), the value will be taken
   * from that set call, overriding any values already part of the request.
   * @param key The cookie to get.
   * @returns An object containing the cookie value as well as convenience methods for converting its value.
   */
  get(key, options = void 0) {
    if (this.#outgoing?.has(key)) {
      let [serializedValue, , isSetValue] = this.#outgoing.get(key);
      if (isSetValue) {
        return new AstroCookie(serializedValue);
      } else {
        return void 0;
      }
    }
    const decode = options?.decode ?? decodeURIComponent;
    const values = this.#ensureParsed();
    if (key in values) {
      const value = values[key];
      if (value) {
        let decodedValue;
        try {
          decodedValue = decode(value);
        } catch (_error) {
          decodedValue = value;
        }
        return new AstroCookie(decodedValue);
      }
    }
  }
  /**
   * Astro.cookies.has(key) returns a boolean indicating whether this cookie is either
   * part of the initial request or set via Astro.cookies.set(key)
   * @param key The cookie to check for.
   * @param _options This parameter is no longer used.
   * @returns
   */
  has(key, _options) {
    if (this.#outgoing?.has(key)) {
      let [, , isSetValue] = this.#outgoing.get(key);
      return isSetValue;
    }
    const values = this.#ensureParsed();
    return values[key] !== void 0;
  }
  /**
   * Astro.cookies.set(key, value) is used to set a cookie's value. If provided
   * an object it will be stringified via JSON.stringify(value). Additionally you
   * can provide options customizing how this cookie will be set, such as setting httpOnly
   * in order to prevent the cookie from being read in client-side JavaScript.
   * @param key The name of the cookie to set.
   * @param value A value, either a string or other primitive or an object.
   * @param options Options for the cookie, such as the path and security settings.
   */
  set(key, value, options) {
    if (this.#consumed) {
      const warning = new Error(
        "Astro.cookies.set() was called after the cookies had already been sent to the browser.\nThis may have happened if this method was called in an imported component.\nPlease make sure that Astro.cookies.set() is only called in the frontmatter of the main page."
      );
      warning.name = "Warning";
      console.warn(warning);
    }
    let serializedValue;
    if (typeof value === "string") {
      serializedValue = value;
    } else {
      let toStringValue = value.toString();
      if (toStringValue === Object.prototype.toString.call(value)) {
        serializedValue = JSON.stringify(value);
      } else {
        serializedValue = toStringValue;
      }
    }
    const serializeOptions = {};
    if (options) {
      Object.assign(serializeOptions, options);
    }
    this.#ensureOutgoingMap().set(key, [
      serializedValue,
      serialize(key, serializedValue, serializeOptions),
      true
    ]);
    if (this.#request[responseSentSymbol]) {
      throw new AstroError({
        ...ResponseSentError
      });
    }
  }
  /**
   * Merges a new AstroCookies instance into the current instance. Any new cookies
   * will be added to the current instance, overwriting any existing cookies with the same name.
   */
  merge(cookies) {
    const outgoing = cookies.#outgoing;
    if (outgoing) {
      for (const [key, value] of outgoing) {
        this.#ensureOutgoingMap().set(key, value);
      }
    }
  }
  /**
   * Astro.cookies.header() returns an iterator for the cookies that have previously
   * been set by either Astro.cookies.set() or Astro.cookies.delete().
   * This method is primarily used by adapters to set the header on outgoing responses.
   * @returns
   */
  *headers() {
    if (this.#outgoing == null) return;
    for (const [, value] of this.#outgoing) {
      yield value[1];
    }
  }
  /**
   * Marks the cookies as consumed and returns the header values.
   * After consumption, any subsequent `set()` calls will warn.
   */
  consume() {
    this.#consumed = true;
    return this.headers();
  }
  /**
   * @deprecated Use the instance method `cookies.consume()` instead.
   * Kept for backward compatibility with adapters.
   */
  static consume(cookies) {
    return cookies.consume();
  }
  #ensureParsed() {
    if (!this.#requestValues) {
      this.#parse();
    }
    if (!this.#requestValues) {
      this.#requestValues = /* @__PURE__ */ Object.create(null);
    }
    return this.#requestValues;
  }
  #ensureOutgoingMap() {
    if (!this.#outgoing) {
      this.#outgoing = /* @__PURE__ */ new Map();
    }
    return this.#outgoing;
  }
  #parse() {
    const raw = this.#request.headers.get("cookie");
    if (!raw) {
      return;
    }
    this.#requestValues = parse$1(raw, { decode: identity });
  }
}

const astroCookiesSymbol = /* @__PURE__ */ Symbol.for("astro.cookies");
function attachCookiesToResponse(response, cookies) {
  Reflect.set(response, astroCookiesSymbol, cookies);
}
function getCookiesFromResponse(response) {
  let cookies = Reflect.get(response, astroCookiesSymbol);
  if (cookies != null) {
    return cookies;
  } else {
    return void 0;
  }
}
function* getSetCookiesFromResponse(response) {
  const cookies = getCookiesFromResponse(response);
  if (!cookies) {
    return [];
  }
  for (const headerValue of cookies.consume()) {
    yield headerValue;
  }
  return [];
}

function deduplicateDirectiveValues(existingDirective, newDirective) {
  const [directiveName, ...existingValues] = existingDirective.split(/\s+/).filter(Boolean);
  const [newDirectiveName, ...newValues] = newDirective.split(/\s+/).filter(Boolean);
  if (directiveName !== newDirectiveName) {
    return void 0;
  }
  const finalDirectives = Array.from(/* @__PURE__ */ new Set([...existingValues, ...newValues]));
  return `${directiveName} ${finalDirectives.join(" ")}`;
}
function pushDirective(directives, newDirective) {
  if (directives.length === 0) {
    return [newDirective];
  }
  const finalDirectives = [];
  let matched = false;
  for (const directive of directives) {
    if (matched) {
      finalDirectives.push(directive);
      continue;
    }
    const result = deduplicateDirectiveValues(directive, newDirective);
    if (result) {
      finalDirectives.push(result);
      matched = true;
    } else {
      finalDirectives.push(directive);
    }
  }
  if (!matched) {
    finalDirectives.push(newDirective);
  }
  return finalDirectives;
}

function computeFallbackRoute(options) {
  const {
    pathname,
    responseStatus,
    fallback,
    fallbackType,
    locales,
    defaultLocale,
    strategy,
    base
  } = options;
  if (responseStatus !== 404) {
    return { type: "none" };
  }
  if (!fallback || Object.keys(fallback).length === 0) {
    return { type: "none" };
  }
  const segments = pathname.split("/");
  const urlLocale = segments.find((segment) => {
    for (const locale of locales) {
      if (typeof locale === "string") {
        if (locale === segment) {
          return true;
        }
      } else if (locale.path === segment) {
        return true;
      }
    }
    return false;
  });
  if (!urlLocale) {
    return { type: "none" };
  }
  const fallbackKeys = Object.keys(fallback);
  if (!fallbackKeys.includes(urlLocale)) {
    return { type: "none" };
  }
  const fallbackLocale = fallback[urlLocale];
  const pathFallbackLocale = getPathByLocale(fallbackLocale, locales);
  let newPathname;
  if (pathFallbackLocale === defaultLocale && strategy === "pathname-prefix-other-locales") {
    if (pathname.includes(`${base}`)) {
      newPathname = pathname.replace(`/${urlLocale}`, ``);
    } else {
      newPathname = pathname.replace(`/${urlLocale}`, `/`);
    }
  } else {
    newPathname = pathname.replace(`/${urlLocale}`, `/${pathFallbackLocale}`);
  }
  return {
    type: fallbackType,
    pathname: newPathname
  };
}

class I18nRouter {
  #strategy;
  #defaultLocale;
  #locales;
  #base;
  #domains;
  constructor(options) {
    this.#strategy = options.strategy;
    this.#defaultLocale = options.defaultLocale;
    this.#locales = options.locales;
    this.#base = options.base === "/" ? "/" : removeTrailingForwardSlash(options.base || "");
    this.#domains = options.domains;
  }
  /**
   * Evaluate routing strategy for a pathname.
   * Returns decision object (not HTTP Response).
   */
  match(pathname, context) {
    if (this.shouldSkipProcessing(pathname, context)) {
      return { type: "continue" };
    }
    switch (this.#strategy) {
      case "manual":
        return { type: "continue" };
      case "pathname-prefix-always":
        return this.matchPrefixAlways(pathname, context);
      case "domains-prefix-always":
        if (this.localeHasntDomain(context.currentLocale, context.currentDomain)) {
          return { type: "continue" };
        }
        return this.matchPrefixAlways(pathname, context);
      case "pathname-prefix-other-locales":
        return this.matchPrefixOtherLocales(pathname, context);
      case "domains-prefix-other-locales":
        if (this.localeHasntDomain(context.currentLocale, context.currentDomain)) {
          return { type: "continue" };
        }
        return this.matchPrefixOtherLocales(pathname, context);
      case "pathname-prefix-always-no-redirect":
        return this.matchPrefixAlwaysNoRedirect(pathname, context);
      case "domains-prefix-always-no-redirect":
        if (this.localeHasntDomain(context.currentLocale, context.currentDomain)) {
          return { type: "continue" };
        }
        return this.matchPrefixAlwaysNoRedirect(pathname, context);
      default:
        return { type: "continue" };
    }
  }
  /**
   * Check if i18n processing should be skipped for this request
   */
  shouldSkipProcessing(pathname, context) {
    if (pathname.includes("/404") || pathname.includes("/500")) {
      return true;
    }
    if (pathname.includes("/_server-islands/")) {
      return true;
    }
    if (context.isReroute) {
      return true;
    }
    if (context.routeType && context.routeType !== "page" && context.routeType !== "fallback") {
      return true;
    }
    return false;
  }
  /**
   * Strategy: pathname-prefix-always
   * All locales must have a prefix, including the default locale.
   */
  matchPrefixAlways(pathname, _context) {
    const isRoot = pathname === this.#base + "/" || pathname === this.#base;
    if (isRoot) {
      const basePrefix = this.#base === "/" ? "" : this.#base;
      return {
        type: "redirect",
        location: `${basePrefix}/${this.#defaultLocale}`
      };
    }
    if (!pathHasLocale(pathname, this.#locales)) {
      return { type: "notFound" };
    }
    return { type: "continue" };
  }
  /**
   * Strategy: pathname-prefix-other-locales
   * Default locale has no prefix, other locales must have a prefix.
   */
  matchPrefixOtherLocales(pathname, _context) {
    let pathnameContainsDefaultLocale = false;
    for (const segment of pathname.split("/")) {
      if (normalizeTheLocale(segment) === normalizeTheLocale(this.#defaultLocale)) {
        pathnameContainsDefaultLocale = true;
        break;
      }
    }
    if (pathnameContainsDefaultLocale) {
      const newLocation = pathname.replace(`/${this.#defaultLocale}`, "");
      return {
        type: "notFound",
        location: newLocation
      };
    }
    return { type: "continue" };
  }
  /**
   * Strategy: pathname-prefix-always-no-redirect
   * Like prefix-always but allows root to serve instead of redirecting
   */
  matchPrefixAlwaysNoRedirect(pathname, _context) {
    const isRoot = pathname === this.#base + "/" || pathname === this.#base;
    if (isRoot) {
      return { type: "continue" };
    }
    if (!pathHasLocale(pathname, this.#locales)) {
      return { type: "notFound" };
    }
    return { type: "continue" };
  }
  /**
   * Check if the current locale doesn't belong to the configured domain.
   * Used for domain-based routing strategies.
   */
  localeHasntDomain(currentLocale, currentDomain) {
    if (!this.#domains || !currentDomain) {
      return false;
    }
    if (!currentLocale) {
      return false;
    }
    const localesForDomain = this.#domains[currentDomain];
    if (!localesForDomain) {
      return true;
    }
    return !localesForDomain.includes(currentLocale);
  }
}

class I18n {
  #i18n;
  #base;
  #trailingSlash;
  #format;
  #router;
  constructor(i18n, base, trailingSlash, format) {
    this.#i18n = i18n;
    this.#base = base;
    this.#trailingSlash = trailingSlash;
    this.#format = format;
    this.#router = new I18nRouter({
      strategy: i18n.strategy,
      defaultLocale: i18n.defaultLocale,
      locales: i18n.locales,
      base,
      domains: i18n.domainLookupTable ? Object.keys(i18n.domainLookupTable).reduce(
        (acc, domain) => {
          const locale = i18n.domainLookupTable[domain];
          if (!acc[domain]) {
            acc[domain] = [];
          }
          acc[domain].push(locale);
          return acc;
        },
        {}
      ) : void 0
    });
  }
  async finalize(state, response) {
    state.pipeline.usedFeatures |= PipelineFeatures.i18n;
    const i18n = this.#i18n;
    const typeHeader = response.headers.get(ROUTE_TYPE_HEADER);
    if (typeHeader) {
      response.headers.delete(ROUTE_TYPE_HEADER);
    }
    const isReroute = response.headers.get(REROUTE_DIRECTIVE_HEADER);
    if (isReroute === "no" && typeof i18n.fallback === "undefined") {
      return response;
    }
    if (typeHeader !== "page" && typeHeader !== "fallback") {
      return response;
    }
    const url = state.url;
    const currentLocale = state.computeCurrentLocale();
    const isPrerendered = state.routeData.prerender;
    const routerContext = {
      currentLocale,
      currentDomain: url.hostname,
      routeType: typeHeader,
      isReroute: isReroute === "yes"
    };
    const routeDecision = this.#router.match(url.pathname, routerContext);
    switch (routeDecision.type) {
      case "redirect": {
        let location = routeDecision.location;
        if (shouldAppendForwardSlash(this.#trailingSlash, this.#format)) {
          location = appendForwardSlash(location);
        }
        return new Response(null, {
          status: routeDecision.status ?? 302,
          headers: { Location: location }
        });
      }
      case "notFound": {
        if (isPrerendered) {
          const prerenderedRes = new Response(response.body, {
            status: 404,
            headers: response.headers
          });
          prerenderedRes.headers.set(REROUTE_DIRECTIVE_HEADER, "no");
          if (routeDecision.location) {
            prerenderedRes.headers.set("Location", routeDecision.location);
          }
          return prerenderedRes;
        }
        const headers = new Headers();
        if (routeDecision.location) {
          headers.set("Location", routeDecision.location);
        }
        return new Response(null, { status: 404, headers });
      }
    }
    if (i18n.fallback && i18n.fallbackType) {
      const effectiveStatus = typeHeader === "fallback" ? 404 : response.status;
      const fallbackDecision = computeFallbackRoute({
        pathname: url.pathname,
        responseStatus: effectiveStatus,
        fallback: i18n.fallback,
        fallbackType: i18n.fallbackType,
        locales: i18n.locales,
        defaultLocale: i18n.defaultLocale,
        strategy: i18n.strategy,
        base: this.#base
      });
      switch (fallbackDecision.type) {
        case "redirect":
          return new Response(null, {
            status: 302,
            headers: { Location: fallbackDecision.pathname + url.search }
          });
        case "rewrite":
          return await state.rewrite(fallbackDecision.pathname + url.search);
      }
    }
    return response;
  }
}

function pathHasLocale(path, locales) {
  const segments = path.split("/").map(normalizeThePath);
  for (const segment of segments) {
    for (const locale of locales) {
      if (typeof locale === "string") {
        if (normalizeTheLocale(segment) === normalizeTheLocale(locale)) {
          return true;
        }
      } else if (segment === locale.path) {
        return true;
      }
    }
  }
  return false;
}
function getPathByLocale(locale, locales) {
  for (const loopLocale of locales) {
    if (typeof loopLocale === "string") {
      if (loopLocale === locale) {
        return loopLocale;
      }
    } else {
      for (const code of loopLocale.codes) {
        if (code === locale) {
          return loopLocale.path;
        }
      }
    }
  }
  throw new AstroError(i18nNoLocaleFoundInPath);
}
function normalizeTheLocale(locale) {
  return locale.replaceAll("_", "-").toLowerCase();
}
function normalizeThePath(path) {
  return path.endsWith(".html") ? path.slice(0, -5) : path;
}
function getAllCodes(locales) {
  const result = [];
  for (const loopLocale of locales) {
    if (typeof loopLocale === "string") {
      result.push(loopLocale);
    } else {
      result.push(...loopLocale.codes);
    }
  }
  return result;
}

function parseLocale(header) {
  if (header === "*") {
    return [{ locale: header, qualityValue: void 0 }];
  }
  const result = [];
  const localeValues = header.split(",").map((str) => str.trim());
  for (const localeValue of localeValues) {
    const split = localeValue.split(";").map((str) => str.trim());
    const localeName = split[0];
    const qualityValue = split[1];
    if (!split) {
      continue;
    }
    if (qualityValue && qualityValue.startsWith("q=")) {
      const qualityValueAsFloat = Number.parseFloat(qualityValue.slice("q=".length));
      if (Number.isNaN(qualityValueAsFloat) || qualityValueAsFloat > 1) {
        result.push({
          locale: localeName,
          qualityValue: void 0
        });
      } else {
        result.push({
          locale: localeName,
          qualityValue: qualityValueAsFloat
        });
      }
    } else {
      result.push({
        locale: localeName,
        qualityValue: void 0
      });
    }
  }
  return result;
}
function sortAndFilterLocales(browserLocaleList, locales) {
  const normalizedLocales = getAllCodes(locales).map(normalizeTheLocale);
  return browserLocaleList.filter((browserLocale) => {
    if (browserLocale.locale !== "*") {
      return normalizedLocales.includes(normalizeTheLocale(browserLocale.locale));
    }
    return true;
  }).sort((a, b) => {
    if (a.qualityValue && b.qualityValue) {
      return Math.sign(b.qualityValue - a.qualityValue);
    }
    return 0;
  });
}
function computePreferredLocale(request, locales) {
  const acceptHeader = request.headers.get("Accept-Language");
  let result = void 0;
  if (acceptHeader) {
    const browserLocaleList = sortAndFilterLocales(parseLocale(acceptHeader), locales);
    const firstResult = browserLocaleList.at(0);
    if (firstResult && firstResult.locale !== "*") {
      outer: for (const currentLocale of locales) {
        if (typeof currentLocale === "string") {
          if (normalizeTheLocale(currentLocale) === normalizeTheLocale(firstResult.locale)) {
            result = currentLocale;
            break;
          }
        } else {
          for (const currentCode of currentLocale.codes) {
            if (normalizeTheLocale(currentCode) === normalizeTheLocale(firstResult.locale)) {
              result = currentCode;
              break outer;
            }
          }
        }
      }
    }
  }
  return result;
}
function computePreferredLocaleList(request, locales) {
  const acceptHeader = request.headers.get("Accept-Language");
  let result = [];
  if (acceptHeader) {
    const browserLocaleList = sortAndFilterLocales(parseLocale(acceptHeader), locales);
    if (browserLocaleList.length === 1 && browserLocaleList.at(0).locale === "*") {
      return getAllCodes(locales);
    } else if (browserLocaleList.length > 0) {
      for (const browserLocale of browserLocaleList) {
        for (const loopLocale of locales) {
          if (typeof loopLocale === "string") {
            if (normalizeTheLocale(loopLocale) === normalizeTheLocale(browserLocale.locale)) {
              result.push(loopLocale);
            }
          } else {
            for (const code of loopLocale.codes) {
              if (code === browserLocale.locale) {
                result.push(code);
              }
            }
          }
        }
      }
    }
  }
  return result;
}
function computeCurrentLocale(pathname, locales, defaultLocale) {
  for (const segment of pathname.split("/").map(normalizeThePath)) {
    for (const locale of locales) {
      if (typeof locale === "string") {
        if (!segment.includes(locale)) continue;
        if (normalizeTheLocale(locale) === normalizeTheLocale(segment)) {
          return locale;
        }
      } else {
        if (locale.path === segment) {
          return locale.codes.at(0);
        } else {
          for (const code of locale.codes) {
            if (normalizeTheLocale(code) === normalizeTheLocale(segment)) {
              return code;
            }
          }
        }
      }
    }
  }
  for (const locale of locales) {
    if (typeof locale === "string") {
      if (locale === defaultLocale) {
        return locale;
      }
    } else {
      if (locale.path === defaultLocale) {
        return locale.codes.at(0);
      }
    }
  }
}
function computeCurrentLocaleFromParams(params, locales) {
  const byNormalizedCode = /* @__PURE__ */ new Map();
  const byPath = /* @__PURE__ */ new Map();
  for (const locale of locales) {
    if (typeof locale === "string") {
      byNormalizedCode.set(normalizeTheLocale(locale), locale);
    } else {
      byPath.set(locale.path, locale.codes[0]);
      for (const code of locale.codes) {
        byNormalizedCode.set(normalizeTheLocale(code), code);
      }
    }
  }
  for (const value of Object.values(params)) {
    if (!value) continue;
    const pathMatch = byPath.get(value);
    if (pathMatch) return pathMatch;
    const codeMatch = byNormalizedCode.get(normalizeTheLocale(value));
    if (codeMatch) return codeMatch;
  }
}

async function callMiddleware(onRequest, apiContext, responseFunction) {
  let nextCalled = false;
  let responseFunctionPromise = void 0;
  const next = async (payload) => {
    nextCalled = true;
    responseFunctionPromise = responseFunction(apiContext, payload);
    return responseFunctionPromise;
  };
  const middlewarePromise = onRequest(apiContext, next);
  return await Promise.resolve(middlewarePromise).then(async (value) => {
    if (nextCalled) {
      if (typeof value !== "undefined") {
        if (value instanceof Response === false) {
          throw new AstroError(MiddlewareNotAResponse);
        }
        return value;
      } else {
        if (responseFunctionPromise) {
          return responseFunctionPromise;
        } else {
          throw new AstroError(MiddlewareNotAResponse);
        }
      }
    } else if (typeof value === "undefined") {
      throw new AstroError(MiddlewareNoDataOrNextCalled);
    } else if (value instanceof Response === false) {
      throw new AstroError(MiddlewareNotAResponse);
    } else {
      return value;
    }
  });
}

const EMPTY_OPTIONS = Object.freeze({ tags: [] });
class NoopAstroCache {
  enabled = false;
  set() {
  }
  get tags() {
    return [];
  }
  get options() {
    return EMPTY_OPTIONS;
  }
  async invalidate() {
  }
}
let hasWarned = false;
class DisabledAstroCache {
  enabled = false;
  #logger;
  constructor(logger) {
    this.#logger = logger;
  }
  #warn() {
    if (!hasWarned) {
      hasWarned = true;
      this.#logger?.warn(
        "cache",
        "`cache.set()` was called but caching is not enabled. Configure a cache provider in your Astro config under `experimental.cache` to enable caching."
      );
    }
  }
  set() {
    this.#warn();
  }
  get tags() {
    return [];
  }
  get options() {
    return EMPTY_OPTIONS;
  }
  async invalidate() {
    throw new AstroError(CacheNotEnabled);
  }
}

class AstroMiddleware {
  #pipeline;
  constructor(pipeline) {
    this.#pipeline = pipeline;
  }
  async handle(state, renderRouteCallback) {
    state.pipeline.usedFeatures |= PipelineFeatures.middleware;
    const pipeline = this.#pipeline;
    await state.getProps();
    const apiContext = state.getAPIContext();
    state.counter++;
    if (state.counter === 4) {
      return new Response("Loop Detected", {
        // https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/508
        status: 508,
        statusText: "Astro detected a loop where you tried to call the rewriting logic more than four times."
      });
    }
    const next = async (ctx, payload) => {
      if (payload) {
        pipeline.logger.debug("router", "Called rewriting to:", payload);
        const result = await pipeline.tryRewrite(payload, state.request);
        applyRewriteToState(state, payload, result);
      }
      return renderRouteCallback(state, ctx);
    };
    let response;
    if (state.skipMiddleware) {
      response = await next(apiContext);
    } else {
      const pipelineMiddleware = await pipeline.getMiddleware();
      const composed = sequence(...pipeline.internalMiddleware, pipelineMiddleware);
      response = await callMiddleware(composed, apiContext, next);
    }
    response = this.#finalize(state, response);
    state.response = response;
    return response;
  }
  #finalize(state, response) {
    attachCookiesToResponse(response, state.cookies);
    return response;
  }
}

const EMPTY_SLOTS = Object.freeze({});
class PagesHandler {
  #pipeline;
  constructor(pipeline) {
    this.#pipeline = pipeline;
  }
  async handle(state, ctx) {
    const pipeline = this.#pipeline;
    const { logger, streaming } = pipeline;
    let response;
    const componentInstance = await state.loadComponentInstance();
    switch (state.routeData.type) {
      case "endpoint": {
        response = await renderEndpoint(
          componentInstance,
          ctx,
          state.routeData.prerender,
          logger
        );
        break;
      }
      case "page": {
        const props = await state.getProps();
        const actionApiContext = state.getActionAPIContext();
        const result = await state.createResult(componentInstance, actionApiContext);
        try {
          response = await renderPage(
            result,
            componentInstance?.default,
            props,
            state.slots ?? EMPTY_SLOTS,
            streaming,
            state.routeData
          );
        } catch (e) {
          result.cancelled = true;
          throw e;
        }
        response.headers.set(ROUTE_TYPE_HEADER, "page");
        if (state.routeData.route === "/404" || state.routeData.route === "/500") {
          response.headers.set(REROUTE_DIRECTIVE_HEADER, "no");
        }
        if (state.isRewriting) {
          response.headers.set(REWRITE_DIRECTIVE_HEADER_KEY, REWRITE_DIRECTIVE_HEADER_VALUE);
        }
        break;
      }
      case "redirect": {
        return new Response(null, { status: 404, headers: { [ASTRO_ERROR_HEADER]: "true" } });
      }
      case "fallback": {
        return new Response(null, { status: 500, headers: { [ROUTE_TYPE_HEADER]: "fallback" } });
      }
    }
    const responseCookies = getCookiesFromResponse(response);
    if (responseCookies) {
      state.cookies.merge(responseCookies);
    }
    state.response = response;
    return response;
  }
}

function createNormalizedUrl(requestUrl) {
  return normalizeUrl(new URL(requestUrl));
}
function normalizeUrl(url) {
  try {
    url.pathname = validateAndDecodePathname(url.pathname);
  } catch {
    try {
      url.pathname = decodeURI(url.pathname);
    } catch {
    }
  }
  url.pathname = collapseDuplicateSlashes(url.pathname);
  return url;
}

function applyRewriteToState(state, payload, { routeData, componentInstance, newUrl, pathname }, { mergeCookies = false } = {}) {
  const pipeline = state.pipeline;
  const oldPathname = state.pathname;
  const isI18nFallback = routeData.fallbackRoutes && routeData.fallbackRoutes.length > 0;
  if (pipeline.manifest.serverLike && !state.routeData.prerender && routeData.prerender && !isI18nFallback) {
    throw new AstroError({
      ...ForbiddenRewrite,
      message: ForbiddenRewrite.message(state.pathname, pathname, routeData.component),
      hint: ForbiddenRewrite.hint(routeData.component)
    });
  }
  state.routeData = routeData;
  state.componentInstance = componentInstance;
  if (payload instanceof Request) {
    state.request = payload;
  } else {
    state.request = copyRequest(
      newUrl,
      state.request,
      routeData.prerender,
      pipeline.logger,
      state.routeData.route
    );
  }
  state.url = createNormalizedUrl(state.request.url);
  if (mergeCookies) {
    const newCookies = new AstroCookies(state.request);
    if (state.cookies) {
      newCookies.merge(state.cookies);
    }
    state.cookies = newCookies;
  }
  state.params = getParams(routeData, pathname);
  state.pathname = pathname;
  state.isRewriting = true;
  state.status = 200;
  setOriginPathname(
    state.request,
    oldPathname,
    pipeline.manifest.trailingSlash,
    pipeline.manifest.buildFormat
  );
  state.invalidateContexts();
}
class Rewrites {
  async execute(state, payload) {
    const pipeline = state.pipeline;
    pipeline.logger.debug("router", "Calling rewrite: ", payload);
    const result = await pipeline.tryRewrite(payload, state.request);
    applyRewriteToState(state, payload, result, { mergeCookies: true });
    const middleware = new AstroMiddleware(pipeline);
    const pagesHandler = new PagesHandler(pipeline);
    return middleware.handle(state, pagesHandler.handle.bind(pagesHandler));
  }
}

function matchRoute(pathname, manifest) {
  if (isRoute404(pathname)) {
    const errorRoute = manifest.routes.find((route) => isRoute404(route.route));
    if (errorRoute) return errorRoute;
  }
  if (isRoute500(pathname)) {
    const errorRoute = manifest.routes.find((route) => isRoute500(route.route));
    if (errorRoute) return errorRoute;
  }
  return manifest.routes.find((route) => {
    return route.pattern.test(pathname) || route.fallbackRoutes.some((fallbackRoute) => fallbackRoute.pattern.test(pathname));
  });
}
function isRoute404or500(route) {
  return isRoute404(route.route) || isRoute500(route.route);
}
function isRouteServerIsland(route) {
  return route.component === SERVER_ISLAND_COMPONENT;
}

function computePathnameFromDomain(request, url, i18n, base, trailingSlash, logger) {
  let pathname = void 0;
  if (i18n && (i18n.strategy === "domains-prefix-always" || i18n.strategy === "domains-prefix-other-locales" || i18n.strategy === "domains-prefix-always-no-redirect")) {
    let host = request.headers.get("X-Forwarded-Host");
    let protocol = request.headers.get("X-Forwarded-Proto");
    if (protocol) {
      protocol = protocol + ":";
    } else {
      protocol = url.protocol;
    }
    if (!host) {
      host = request.headers.get("Host");
    }
    if (host && protocol) {
      host = host.split(":")[0];
      try {
        let locale;
        const hostAsUrl = new URL(`${protocol}//${host}`);
        for (const [domainKey, localeValue] of Object.entries(i18n.domainLookupTable)) {
          const domainKeyAsUrl = new URL(domainKey);
          if (hostAsUrl.host === domainKeyAsUrl.host && hostAsUrl.protocol === domainKeyAsUrl.protocol) {
            locale = localeValue;
            break;
          }
        }
        if (locale) {
          pathname = prependForwardSlash(
            joinPaths(normalizeTheLocale(locale), removeBase(url.pathname, base))
          );
          if (trailingSlash === "always") {
            pathname = appendForwardSlash(pathname);
          } else if (trailingSlash === "never") {
            pathname = removeTrailingForwardSlash(pathname);
          } else if (url.pathname.endsWith("/")) {
            pathname = appendForwardSlash(pathname);
          }
        }
      } catch (e) {
        logger.error(
          "router",
          `Astro tried to parse ${protocol}//${host} as an URL, but it threw a parsing error. Check the X-Forwarded-Host and X-Forwarded-Proto headers.`
        );
        logger.error("router", `Error: ${e}`);
      }
    }
  }
  return pathname;
}
function removeBase(pathname, base) {
  pathname = collapseDuplicateLeadingSlashes(pathname);
  if (pathname.startsWith(base)) {
    return pathname.slice(removeTrailingForwardSlash(base).length + 1);
  }
  return pathname;
}

const renderOptionsSymbol = /* @__PURE__ */ Symbol.for("astro.renderOptions");
function getRenderOptions(request) {
  return Reflect.get(request, renderOptionsSymbol);
}
function setRenderOptions(request, options) {
  Reflect.set(request, renderOptionsSymbol, options);
}

function getFirstForwardedValue$1(multiValueHeader) {
  return multiValueHeader?.toString().split(",").map((e) => e.trim())[0];
}
function sanitizeHost(hostname) {
  if (!hostname) return void 0;
  if (/[/\\]/.test(hostname)) return void 0;
  return hostname;
}
function parseHost(host) {
  const parts = host.split(":");
  return {
    hostname: parts[0],
    port: parts[1]
  };
}
function matchesAllowedDomains(hostname, protocol, port, allowedDomains) {
  const hostWithPort = port ? `${hostname}:${port}` : hostname;
  const urlString = `${protocol}://${hostWithPort}`;
  if (!URL.canParse(urlString)) {
    return false;
  }
  const testUrl = new URL(urlString);
  return allowedDomains.some((pattern) => matchPattern(testUrl, pattern));
}
function validateHost(host, protocol, allowedDomains) {
  if (!host || host.length === 0) return void 0;
  if (!allowedDomains || allowedDomains.length === 0) return void 0;
  const sanitized = sanitizeHost(host);
  if (!sanitized) return void 0;
  const { hostname, port } = parseHost(sanitized);
  if (matchesAllowedDomains(hostname, protocol, port, allowedDomains)) {
    return sanitized;
  }
  return void 0;
}
function validateForwardedHeaders(forwardedProtocol, forwardedHost, forwardedPort, allowedDomains) {
  const result = {};
  if (forwardedProtocol) {
    if (allowedDomains && allowedDomains.length > 0) {
      const hasProtocolPatterns = allowedDomains.some((pattern) => pattern.protocol !== void 0);
      if (hasProtocolPatterns) {
        try {
          const testUrl = new URL(`${forwardedProtocol}://example.com`);
          const isAllowed = allowedDomains.some(
            (pattern) => matchPattern(testUrl, { protocol: pattern.protocol })
          );
          if (isAllowed) {
            result.protocol = forwardedProtocol;
          }
        } catch {
        }
      } else if (/^https?$/.test(forwardedProtocol)) {
        result.protocol = forwardedProtocol;
      }
    }
  }
  if (forwardedPort && allowedDomains && allowedDomains.length > 0) {
    const hasPortPatterns = allowedDomains.some((pattern) => pattern.port !== void 0);
    if (hasPortPatterns) {
      const isAllowed = allowedDomains.some((pattern) => pattern.port === forwardedPort);
      if (isAllowed) {
        result.port = forwardedPort;
      }
    }
  }
  if (forwardedHost && forwardedHost.length > 0 && allowedDomains && allowedDomains.length > 0) {
    const protoForValidation = result.protocol || "https";
    const sanitized = sanitizeHost(forwardedHost);
    if (sanitized) {
      const { hostname, port: portFromHost } = parseHost(sanitized);
      const portForValidation = result.port || portFromHost;
      if (matchesAllowedDomains(hostname, protoForValidation, portForValidation, allowedDomains)) {
        result.host = sanitized;
      }
    }
  }
  return result;
}

class FetchState {
  pipeline;
  /**
   * The request to render. Mutated during rewrites so subsequent renders
   * see the rewritten URL.
   */
  request;
  routeData;
  /**
   * The pathname to use for routing and rendering. Starts out as the raw,
   * base-stripped, decoded pathname from the request. May be further
   * normalized by `AstroHandler` after routeData is known (in dev, when
   * the matched route has no `.html` extension, `.html` / `/index.html`
   * suffixes are stripped).
   */
  pathname;
  /** Resolved render options (addCookieHeader, clientAddress, locals, etc.). */
  renderOptions;
  /** When the request started, used to log duration. */
  timeStart;
  /**
   * The route's loaded component module. Set before middleware runs; may
   * be swapped during in-flight rewrites from inside the middleware chain.
   */
  componentInstance;
  /**
   * Slot overrides supplied by the container API. `undefined` for HTTP
   * requests — `PagesHandler` coalesces to `{}` on read so we don't
   * allocate an empty object per request.
   */
  slots;
  /**
   * The `Response` produced by handlers, if any. Set after page
   * rendering or middleware completes.
   */
  response;
  /**
   * Default HTTP status for the rendered response. Callers override
   * before rendering runs (e.g. `AstroHandler` sets this from
   * `BaseApp.getDefaultStatusCode`; error handlers set `404` / `500`).
   */
  status = 200;
  /** Whether user middleware should be skipped for this request. */
  skipMiddleware = false;
  /**
   * Set to `true` when the request path was encoded too many times to fully
   * decode (see {@link validateAndDecodePathname}). These requests are
   * rejected with a `400` before middleware or routing run.
   */
  invalidEncoding = false;
  /** A flag that tells the render content if the rewriting was triggered. */
  isRewriting = false;
  /** A safety net in case of loops (rewrite counter). */
  counter = 0;
  /** Cookies for this request. Created lazily on first access. */
  cookies;
  /** Route params derived from routeData + pathname. Computed lazily. */
  #params;
  get params() {
    if (!this.#params && this.routeData) {
      this.#params = getParams(this.routeData, this.pathname);
    }
    return this.#params;
  }
  set params(value) {
    this.#params = value;
  }
  /** Normalized URL for this request. */
  url;
  /** Client address for this request. */
  clientAddress;
  /** Whether this is a partial render (container API). */
  partial;
  /** Whether to inject CSP meta tags. */
  shouldInjectCspMetaTags;
  /** Request-scoped locals object, shared with user middleware. */
  locals = {};
  /**
   * Memoized `props` (see `getProps`). `null` means "not yet computed"
   * — using `null` (rather than `undefined`) keeps the hidden class
   * stable and distinct from a valid-but-empty result.
   */
  props = null;
  /** Memoized `ActionAPIContext` (see `getActionAPIContext`). */
  actionApiContext = null;
  /** Memoized `APIContext` (see `getAPIContext`). */
  apiContext = null;
  /** Registered context providers keyed by name. Lazy-initialized on first provide(). */
  #providers;
  /** Cached values from resolved providers. Lazy-initialized on first resolve(). */
  #providersResolvedValues;
  /** Cached promise for lazy component instance loading. */
  #componentInstancePromise;
  /** SSR result for the current page render. */
  result;
  /** Initial props (from container/error handler). */
  initialProps = {};
  /** Rewrites handler instance. Lazy-initialized on first rewrite(). */
  #rewrites;
  /** Memoized Astro page partial. */
  #astroPagePartial;
  /**
   * Locale-prefixed pathname derived from the Host header for domain-based
   * i18n routing (e.g. `/en/boats/1/foo`), or `undefined` when the request
   * isn't served from a locale-mapped domain. When set, `this.pathname` is
   * derived from it so locale/param resolution match the route pattern.
   */
  #domainPathname;
  /** Memoized current locale. */
  #currentLocale;
  /** Memoized preferred locale. */
  #preferredLocale;
  /** Memoized preferred locale list. */
  #preferredLocaleList;
  constructor(pipeline, request, options) {
    this.pipeline = pipeline;
    this.request = request;
    options ??= getRenderOptions(request);
    this.routeData = options?.routeData;
    this.renderOptions = options ?? {
      addCookieHeader: false,
      clientAddress: void 0,
      locals: void 0,
      prerenderedErrorPageFetch: fetch,
      routeData: void 0,
      waitUntil: void 0
    };
    this.componentInstance = void 0;
    this.slots = void 0;
    const url = new URL(request.url);
    const domainPathname = computePathnameFromDomain(
      request,
      url,
      pipeline.manifest.i18n,
      pipeline.manifest.base,
      pipeline.manifest.trailingSlash,
      pipeline.logger
    );
    if (domainPathname) {
      this.#domainPathname = domainPathname;
      try {
        this.pathname = decodeURI(domainPathname);
      } catch {
        this.pathname = domainPathname;
      }
    } else {
      this.pathname = this.#computePathname(url);
    }
    this.timeStart = performance.now();
    this.clientAddress = options?.clientAddress;
    this.locals = options?.locals ?? {};
    this.url = normalizeUrl(url);
    this.cookies = new AstroCookies(request);
    if (pipeline.manifest.allowedDomains && pipeline.manifest.allowedDomains.length > 0) {
      this.#applyForwardedHeaders();
    }
    if (!Reflect.get(this.request, originPathnameSymbol)) {
      setOriginPathname(
        this.request,
        this.pathname,
        pipeline.manifest.trailingSlash,
        pipeline.manifest.buildFormat
      );
    }
    this.#resolveRouteData();
  }
  /**
   * Triggers a rewrite. Delegates to the Rewrites handler.
   */
  rewrite(payload) {
    return (this.#rewrites ??= new Rewrites()).execute(this, payload);
  }
  /**
   * Creates the SSR result for the current page render.
   */
  async createResult(mod, ctx) {
    const pipeline = this.pipeline;
    const { clientDirectives, inlinedScripts, compressHTML, manifest, renderers, resolve } = pipeline;
    const routeData = this.routeData;
    const { links, scripts, styles } = await pipeline.headElements(routeData);
    const extraStyleHashes = [];
    const extraScriptHashes = [];
    const shouldInjectCspMetaTags = this.shouldInjectCspMetaTags ?? manifest.shouldInjectCspMetaTags;
    const cspAlgorithm = manifest.csp?.algorithm ?? "SHA-256";
    if (shouldInjectCspMetaTags) {
      for (const style of styles) {
        extraStyleHashes.push(await generateCspDigest(style.children, cspAlgorithm));
      }
      for (const script of scripts) {
        extraScriptHashes.push(await generateCspDigest(script.children, cspAlgorithm));
      }
    }
    const componentMetadata = await pipeline.componentMetadata(routeData) ?? manifest.componentMetadata;
    const headers = new Headers({ "Content-Type": "text/html" });
    const partial = typeof this.partial === "boolean" ? this.partial : Boolean(mod.partial);
    const actionResult = hasActionPayload(this.locals) ? deserializeActionResult(this.locals._actionPayload.actionResult) : void 0;
    const status = this.status;
    const response = {
      status: actionResult?.error ? actionResult?.error.status : status,
      statusText: actionResult?.error ? actionResult?.error.type : "OK",
      get headers() {
        return headers;
      },
      set headers(_) {
        throw new AstroError(AstroResponseHeadersReassigned);
      }
    };
    const state = this;
    const result = {
      base: manifest.base,
      userAssetsBase: manifest.userAssetsBase,
      cancelled: false,
      clientDirectives,
      inlinedScripts,
      componentMetadata,
      compressHTML,
      cookies: this.cookies,
      createAstro: (props, slots) => state.createAstro(result, props, slots, ctx),
      links,
      // SAFETY: createResult is only called after route resolution, so routeData
      // is always set and the params getter always returns a value.
      params: this.params,
      partial,
      pathname: this.pathname,
      renderers,
      resolve,
      response,
      request: this.request,
      scripts,
      styles,
      actionResult,
      async getServerIslandNameMap() {
        const serverIslands = await pipeline.getServerIslands();
        return serverIslands.serverIslandNameMap ?? /* @__PURE__ */ new Map();
      },
      key: manifest.key,
      trailingSlash: manifest.trailingSlash,
      _experimentalQueuedRendering: {
        pool: pipeline.nodePool,
        htmlStringCache: pipeline.htmlStringCache,
        enabled: manifest.experimentalQueuedRendering?.enabled,
        poolSize: manifest.experimentalQueuedRendering?.poolSize,
        contentCache: manifest.experimentalQueuedRendering?.contentCache
      },
      _metadata: {
        hasHydrationScript: false,
        rendererSpecificHydrationScripts: /* @__PURE__ */ new Set(),
        hasRenderedHead: false,
        renderedScripts: /* @__PURE__ */ new Set(),
        hasDirectives: /* @__PURE__ */ new Set(),
        hasRenderedServerIslandRuntime: false,
        headInTree: false,
        extraHead: [],
        extraStyleHashes,
        extraScriptHashes,
        propagators: /* @__PURE__ */ new Set(),
        templateDepth: 0
      },
      cspDestination: manifest.csp?.cspDestination ?? (routeData.prerender ? "meta" : "header"),
      shouldInjectCspMetaTags,
      cspAlgorithm,
      scriptHashes: manifest.csp?.scriptHashes ? [...manifest.csp.scriptHashes] : [],
      scriptResources: manifest.csp?.scriptResources ? [...manifest.csp.scriptResources] : [],
      styleHashes: manifest.csp?.styleHashes ? [...manifest.csp.styleHashes] : [],
      styleResources: manifest.csp?.styleResources ? [...manifest.csp.styleResources] : [],
      directives: manifest.csp?.directives ? [...manifest.csp.directives] : [],
      isStrictDynamic: manifest.csp?.isStrictDynamic ?? false,
      internalFetchHeaders: manifest.internalFetchHeaders
    };
    this.result = result;
    return result;
  }
  /**
   * Creates the Astro global object for a component render.
   */
  createAstro(result, props, slotValues, apiContext) {
    let astroPagePartial;
    if (this.isRewriting) {
      this.#astroPagePartial = this.createAstroPagePartial(result, apiContext);
    }
    this.#astroPagePartial ??= this.createAstroPagePartial(result, apiContext);
    astroPagePartial = this.#astroPagePartial;
    const astroComponentPartial = { props, self: null };
    const Astro = Object.assign(
      Object.create(astroPagePartial),
      astroComponentPartial
    );
    let _slots;
    Object.defineProperty(Astro, "slots", {
      get: () => {
        if (!_slots) {
          _slots = new Slots(
            result,
            slotValues,
            this.pipeline.logger
          );
        }
        return _slots;
      }
    });
    return Astro;
  }
  /**
   * Creates the Astro page-level partial (prototype for Astro global).
   */
  createAstroPagePartial(result, apiContext) {
    const state = this;
    const { cookies, locals, params, pipeline, url } = this;
    const { response } = result;
    const redirect = (path, status = 302) => {
      if (state.request[responseSentSymbol$1]) {
        throw new AstroError({
          ...ResponseSentError
        });
      }
      return new Response(null, { status, headers: { Location: path } });
    };
    const rewrite = async (reroutePayload) => {
      return await state.rewrite(reroutePayload);
    };
    const callAction = createCallAction(apiContext);
    const partial = {
      generator: ASTRO_GENERATOR,
      routePattern: this.routeData.route,
      isPrerendered: this.routeData.prerender,
      cookies,
      get clientAddress() {
        return state.getClientAddress();
      },
      get currentLocale() {
        return state.computeCurrentLocale();
      },
      params,
      get preferredLocale() {
        return state.computePreferredLocale();
      },
      get preferredLocaleList() {
        return state.computePreferredLocaleList();
      },
      locals,
      redirect,
      rewrite,
      request: this.request,
      response,
      site: pipeline.site,
      getActionResult: createGetActionResult(locals),
      get callAction() {
        return callAction;
      },
      url,
      get originPathname() {
        return getOriginPathname(state.request);
      },
      get csp() {
        return state.getCsp();
      },
      get logger() {
        return {
          info(msg) {
            pipeline.logger.info(null, msg);
          },
          warn(msg) {
            pipeline.logger.warn(null, msg);
          },
          error(msg) {
            pipeline.logger.error(null, msg);
          }
        };
      }
    };
    this.defineProviderGetters(partial);
    return partial;
  }
  getClientAddress() {
    const { pipeline, clientAddress } = this;
    const routeData = this.routeData;
    if (routeData.prerender) {
      throw new AstroError({
        ...PrerenderClientAddressNotAvailable,
        message: PrerenderClientAddressNotAvailable.message(routeData.component)
      });
    }
    if (clientAddress) {
      return clientAddress;
    }
    if (pipeline.adapterName) {
      throw new AstroError({
        ...ClientAddressNotAvailable,
        message: ClientAddressNotAvailable.message(pipeline.adapterName)
      });
    }
    throw new AstroError(StaticClientAddressNotAvailable);
  }
  getCookies() {
    return this.cookies;
  }
  getCsp() {
    const state = this;
    const { pipeline } = this;
    if (!pipeline.manifest.csp) {
      if (pipeline.runtimeMode === "production") {
        pipeline.logger.warn(
          "csp",
          `context.csp was used when rendering the route ${colors.green(state.routeData.route)}, but CSP was not configured. For more information, see https://docs.astro.build/en/reference/configuration-reference/#securitycsp`
        );
      }
      return void 0;
    }
    return {
      insertDirective(payload) {
        if (state.result) {
          state.result.directives = pushDirective(state.result.directives, payload);
        }
      },
      insertScriptResource(resource) {
        state.result?.scriptResources.push(resource);
      },
      insertStyleResource(resource) {
        state.result?.styleResources.push(resource);
      },
      insertStyleHash(hash) {
        state.result?.styleHashes.push(hash);
      },
      insertScriptHash(hash) {
        state.result?.scriptHashes.push(hash);
      }
    };
  }
  computeCurrentLocale() {
    const {
      url,
      pipeline: { i18n },
      routeData
    } = this;
    if (!i18n || !routeData) return;
    const { defaultLocale, locales, strategy } = i18n;
    const fallbackTo = strategy === "pathname-prefix-other-locales" || strategy === "domains-prefix-other-locales" ? defaultLocale : void 0;
    if (this.#currentLocale) {
      return this.#currentLocale;
    }
    let computedLocale;
    if (isRouteServerIsland(routeData)) {
      let referer = this.request.headers.get("referer");
      if (referer) {
        if (URL.canParse(referer)) {
          referer = new URL(referer).pathname;
        }
        computedLocale = computeCurrentLocale(referer, locales, defaultLocale);
      }
    } else {
      let pathname = routeData.pathname;
      if (this.#domainPathname) {
        pathname = this.pathname;
      } else if (url && !routeData.pattern.test(url.pathname)) {
        for (const fallbackRoute of routeData.fallbackRoutes) {
          if (fallbackRoute.pattern.test(url.pathname)) {
            pathname = fallbackRoute.pathname;
            break;
          }
        }
      }
      pathname = pathname && !isRoute404or500(routeData) ? pathname : url.pathname ?? this.pathname;
      computedLocale = computeCurrentLocale(pathname, locales, defaultLocale);
      if (routeData.params.length > 0) {
        const localeFromParams = computeCurrentLocaleFromParams(this.params, locales);
        if (localeFromParams) {
          computedLocale = localeFromParams;
        }
      }
    }
    this.#currentLocale = computedLocale ?? fallbackTo;
    return this.#currentLocale;
  }
  computePreferredLocale() {
    const {
      pipeline: { i18n },
      request
    } = this;
    if (!i18n) return;
    return this.#preferredLocale ??= computePreferredLocale(request, i18n.locales);
  }
  computePreferredLocaleList() {
    const {
      pipeline: { i18n },
      request
    } = this;
    if (!i18n) return;
    return this.#preferredLocaleList ??= computePreferredLocaleList(request, i18n.locales);
  }
  /**
   * Lazily loads the route's component module. Returns the cached
   * instance if already loaded. The promise is cached so concurrent
   * callers share the same load.
   */
  async loadComponentInstance() {
    if (this.componentInstance) return this.componentInstance;
    if (this.#componentInstancePromise) return this.#componentInstancePromise;
    this.#componentInstancePromise = this.pipeline.getComponentByRoute(this.routeData).then((mod) => {
      this.componentInstance = mod;
      return mod;
    });
    return this.#componentInstancePromise;
  }
  /**
   * Registers a context provider under the given key. Handlers call
   * this to contribute values to the request context (e.g. sessions).
   * The `create` factory is called lazily on the first `resolve(key)`.
   */
  provide(key, provider) {
    (this.#providers ??= /* @__PURE__ */ new Map()).set(key, provider);
  }
  /**
   * Lazily resolves a provider registered under `key`. Calls
   * `provider.create()` on first access and caches the result.
   * Returns `undefined` if no provider was registered for the key.
   */
  resolve(key) {
    if (this.#providersResolvedValues?.has(key)) {
      return this.#providersResolvedValues.get(key);
    }
    const provider = this.#providers?.get(key);
    if (!provider) return void 0;
    const value = provider.create();
    (this.#providersResolvedValues ??= /* @__PURE__ */ new Map()).set(key, value);
    return value;
  }
  /**
   * Runs all registered `finalize` callbacks. Should be called after
   * the response is produced, typically in a `finally` block.
   *
   * Returns synchronously (no promise allocation) when nothing needs
   * finalizing — important for the hot path where sessions are not used.
   */
  finalizeAll() {
    if (!this.#providersResolvedValues || this.#providersResolvedValues.size === 0) return;
    let chain;
    for (const [key, provider] of this.#providers) {
      if (provider.finalize && this.#providersResolvedValues.has(key)) {
        const result = provider.finalize(this.#providersResolvedValues.get(key));
        if (result) {
          chain = chain ? chain.then(() => result) : result;
        }
      }
    }
    return chain;
  }
  /**
   * Adds lazy getters to `target` for each registered provider key.
   * Used by context creation (APIContext, Astro global) so that
   * provider values like `session` and `cache` appear as properties
   * without hard-coding the keys.
   */
  defineProviderGetters(target) {
    if (!this.#providers) return;
    const state = this;
    for (const key of this.#providers.keys()) {
      Object.defineProperty(target, key, {
        get: () => state.resolve(key),
        enumerable: true,
        configurable: true
      });
    }
  }
  /**
   * Resolves the route to use for this request and stores it on
   * `this.routeData`. If the adapter (or the dev server) provided a
   * `routeData` via render options it's already set and this is a
   * no-op. Otherwise we use the app's synchronous route matcher and
   * fall back to a `404.astro` route so middleware can still run.
   *
   * Called eagerly from the constructor so individual handlers
   * (actions, pages, middleware, etc.) always see a resolved route
   * without the caller needing an extra setup step.
   *
   * Once routeData is known, finalizes `this.pathname`: in dev, if the
   * matched route has no `.html` extension, strip `.html` / `/index.html`
   * suffixes so the rendering pipeline sees the canonical pathname.
   */
  /**
   * Strip `.html` / `/index.html` suffixes from the pathname so the
   * rendering pipeline sees the canonical route path. Only applies to
   * page routes where `.html` is framework-injected. Endpoint routes
   * preserve `.html` because any such suffix is user-provided (e.g.
   * from `getStaticPaths` params). Skipped when the matched route
   * itself has an `.html` extension in its definition.
   */
  #stripHtmlExtension() {
    if (this.routeData && this.routeData.type === "page" && !routeHasHtmlExtension(this.routeData)) {
      this.pathname = this.pathname.replace(/\/index\.html$/, "/").replace(/\.html$/, "");
    }
  }
  #resolveRouteData() {
    const pipeline = this.pipeline;
    if (this.routeData) {
      this.#stripHtmlExtension();
      return;
    }
    const matched = pipeline.matchRoute(this.pathname);
    if (matched && matched.prerender && pipeline.manifest.serverLike) {
      if (matched.params.length > 0) {
        const allMatches = pipeline.matchAllRoutes(this.pathname);
        this.routeData = allMatches.find((r) => !r.prerender);
      } else {
        this.routeData = void 0;
      }
    } else {
      this.routeData = matched;
    }
    pipeline.logger.debug("router", "Astro matched the following route for " + this.request.url);
    pipeline.logger.debug("router", "RouteData:\n" + this.routeData);
    if (!this.routeData) {
      const custom404 = getCustom404Route(pipeline.manifestData);
      if (custom404 && !custom404.prerender) {
        this.routeData = custom404;
      }
    }
    if (!this.routeData) {
      pipeline.logger.debug("router", "Astro hasn't found routes that match " + this.request.url);
      pipeline.logger.debug("router", "Here's the available routes:\n", pipeline.manifestData);
      return;
    }
    this.#stripHtmlExtension();
  }
  /**
   * Strips the pipeline's base from the request URL, prepends a forward
   * slash, and decodes the pathname. Falls back to the raw (not decoded)
   * pathname if `decodeURI` throws.
   *
   * Mirrors `BaseApp.removeBase`, including the
   * `collapseDuplicateLeadingSlashes` fix that prevents middleware
   * authorization bypass when the URL starts with `//`.
   */
  #computePathname(url) {
    let pathname = collapseDuplicateLeadingSlashes(url.pathname);
    const base = this.pipeline.manifest.base;
    if (pathname.startsWith(base)) {
      const baseWithoutTrailingSlash = removeTrailingForwardSlash(base);
      pathname = pathname.slice(baseWithoutTrailingSlash.length + 1);
    }
    pathname = prependForwardSlash(pathname);
    try {
      return validateAndDecodePathname(pathname);
    } catch (e) {
      if (e instanceof MultiLevelEncodingError) {
        this.invalidEncoding = true;
        return pathname;
      }
      this.pipeline.logger.error(null, e.toString());
      return pathname;
    }
  }
  /**
   * Reads X-Forwarded-Proto, X-Forwarded-Host, and X-Forwarded-Port
   * from the request headers, validates them against the manifest's
   * `allowedDomains`, and updates `this.url` accordingly. Also resolves
   * `clientAddress` from X-Forwarded-For when the host is trusted.
   *
   * Only called when `allowedDomains` is configured — without it,
   * forwarded headers are never trusted.
   */
  #applyForwardedHeaders() {
    const headers = this.request.headers;
    const allowedDomains = this.pipeline.manifest.allowedDomains;
    const validated = validateForwardedHeaders(
      getFirstForwardedValue$1(headers.get("x-forwarded-proto") ?? void 0),
      getFirstForwardedValue$1(headers.get("x-forwarded-host") ?? void 0),
      getFirstForwardedValue$1(headers.get("x-forwarded-port") ?? void 0),
      allowedDomains
    );
    if (!validated.protocol && !validated.host && !validated.port) return;
    if (validated.protocol) {
      this.url.protocol = validated.protocol + ":";
    }
    if (validated.host) {
      const colonIdx = validated.host.indexOf(":");
      if (colonIdx !== -1) {
        this.url.hostname = validated.host.slice(0, colonIdx);
        this.url.port = validated.host.slice(colonIdx + 1);
      } else {
        this.url.hostname = validated.host;
        this.url.port = "";
      }
    }
    if (validated.port) {
      this.url.port = validated.port;
    }
    const hostTrusted = validated.host !== void 0;
    if (hostTrusted && !this.clientAddress) {
      const forwardedFor = getFirstForwardedValue$1(
        this.request.headers.get("x-forwarded-for") ?? void 0
      );
      if (forwardedFor) {
        this.clientAddress = forwardedFor;
      }
    }
    const oldRequest = this.request;
    this.request = new Request(this.url, oldRequest);
    const app = Reflect.get(oldRequest, appSymbol);
    if (app !== void 0) {
      Reflect.set(this.request, appSymbol, app);
    }
  }
  /**
   * Returns the resolved `props` for this render, computing them lazily
   * from the route + component module on first access. If the
   * `initialProps` already carries user-supplied props (e.g. the
   * container API) those are used verbatim.
   */
  async getProps() {
    if (this.props !== null) return this.props;
    if (Object.keys(this.initialProps).length > 0) {
      this.props = this.initialProps;
      return this.props;
    }
    const pipeline = this.pipeline;
    const mod = await this.loadComponentInstance();
    this.props = await getProps({
      mod,
      routeData: this.routeData,
      routeCache: pipeline.routeCache,
      pathname: this.pathname,
      logger: pipeline.logger,
      serverLike: pipeline.manifest.serverLike,
      base: pipeline.manifest.base,
      trailingSlash: pipeline.manifest.trailingSlash
    });
    return this.props;
  }
  /**
   * Returns the `ActionAPIContext` for this render, creating it lazily.
   * Used by middleware, actions, and page dispatch.
   */
  getActionAPIContext() {
    if (this.actionApiContext !== null) return this.actionApiContext;
    const state = this;
    const ctx = {
      get cookies() {
        return state.cookies;
      },
      routePattern: this.routeData.route,
      isPrerendered: this.routeData.prerender,
      get clientAddress() {
        return state.getClientAddress();
      },
      get currentLocale() {
        return state.computeCurrentLocale();
      },
      generator: ASTRO_GENERATOR,
      get locals() {
        return state.locals;
      },
      set locals(_) {
        throw new AstroError(LocalsReassigned);
      },
      // SAFETY: getActionAPIContext is only called after route resolution,
      // so routeData is always set and the params getter always returns a value.
      params: this.params,
      get preferredLocale() {
        return state.computePreferredLocale();
      },
      get preferredLocaleList() {
        return state.computePreferredLocaleList();
      },
      request: this.request,
      site: this.pipeline.site,
      url: this.url,
      get originPathname() {
        return getOriginPathname(state.request);
      },
      get csp() {
        return state.getCsp();
      },
      get logger() {
        if (!state.pipeline.manifest.experimentalLogger) {
          state.pipeline.logger.warn(
            null,
            "The Astro.logger is available only when experimental.logger is defined."
          );
          return void 0;
        }
        return {
          info(msg) {
            state.pipeline.logger.info(null, msg);
          },
          warn(msg) {
            state.pipeline.logger.warn(null, msg);
          },
          error(msg) {
            state.pipeline.logger.error(null, msg);
          }
        };
      }
    };
    this.defineProviderGetters(ctx);
    this.actionApiContext = ctx;
    return this.actionApiContext;
  }
  /**
   * Returns the `APIContext` for this render, creating it lazily from
   * the memoized props + action context.
   *
   * Callers must ensure `getProps()` has resolved at least once before
   * calling this.
   */
  getAPIContext() {
    if (this.apiContext !== null) return this.apiContext;
    const actionApiContext = this.getActionAPIContext();
    const state = this;
    const redirect = (path, status = 302) => new Response(null, { status, headers: { Location: path } });
    const rewrite = async (reroutePayload) => {
      return await state.rewrite(reroutePayload);
    };
    Reflect.set(actionApiContext, pipelineSymbol, this.pipeline);
    actionApiContext[fetchStateSymbol] = this;
    this.apiContext = Object.assign(actionApiContext, {
      props: this.props,
      redirect,
      rewrite,
      getActionResult: createGetActionResult(actionApiContext.locals),
      callAction: createCallAction(actionApiContext)
    });
    return this.apiContext;
  }
  /**
   * Invalidates the cached `APIContext` so the next `getAPIContext()`
   * call re-derives it from the (possibly mutated) state. Used
   * after an in-flight rewrite swaps the route / request / params.
   */
  invalidateContexts() {
    this.props = null;
    this.actionApiContext = null;
    this.apiContext = null;
  }
}

class ActionHandler {
  /**
   * Run action handling for the current request. Expects the APIContext
   * that is already being used by the render pipeline.
   *
   * Returns a `Response` when the action fully handles the request (RPC),
   * or `undefined` when the caller should continue processing the
   * request (form actions or non-action requests).
   */
  handle(apiContext, state) {
    state.pipeline.usedFeatures |= PipelineFeatures.actions;
    if (apiContext.isPrerendered) {
      return void 0;
    }
    const { action, setActionResult } = getActionContext(apiContext);
    if (!action) {
      return void 0;
    }
    return this.#executeAction(action, setActionResult);
  }
  async #executeAction(action, setActionResult) {
    const actionResult = await action.handler();
    const serialized = serializeActionResult(actionResult);
    if (action.calledFrom === "rpc") {
      if (serialized.type === "empty") {
        return new Response(null, {
          status: serialized.status
        });
      }
      return new Response(serialized.body, {
        status: serialized.status,
        headers: {
          "Content-Type": serialized.contentType
        }
      });
    }
    setActionResult(action.name, serialized);
    return void 0;
  }
}

function prepareResponse(response, { addCookieHeader }) {
  for (const headerName of INTERNAL_RESPONSE_HEADERS) {
    if (response.headers.has(headerName)) {
      response.headers.delete(headerName);
    }
  }
  if (addCookieHeader) {
    for (const setCookieHeaderValue of getSetCookiesFromResponse(response)) {
      response.headers.append("set-cookie", setCookieHeaderValue);
    }
  }
  Reflect.set(response, responseSentSymbol$1, true);
}

function redirectTemplate({
  status,
  absoluteLocation,
  relativeLocation,
  from
}) {
  const delay = status === 302 ? 2 : 0;
  const rel = escape(String(relativeLocation));
  const abs = escape(String(absoluteLocation));
  const fromHtml = from ? `from <code>${escape(from)}</code> ` : "";
  return `<!doctype html>
<title>Redirecting to: ${rel}</title>
<meta http-equiv="refresh" content="${delay};url=${rel}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${abs}">
<body>
	<a href="${rel}">Redirecting ${fromHtml}to <code>${rel}</code></a>
</body>`;
}

class TrailingSlashHandler {
  #app;
  constructor(app) {
    this.#app = app;
  }
  /**
   * Returns a redirect `Response` if the request pathname needs
   * normalization, or `undefined` if no redirect is required.
   */
  handle(state) {
    const url = new URL(state.request.url);
    const redirect = this.#redirectTrailingSlash(url.pathname);
    if (redirect === url.pathname) {
      return void 0;
    }
    const addCookieHeader = state.renderOptions.addCookieHeader;
    const status = state.request.method === "GET" ? 301 : 308;
    const response = new Response(
      redirectTemplate({
        status,
        relativeLocation: url.pathname,
        absoluteLocation: redirect,
        from: state.request.url
      }),
      {
        status,
        headers: {
          location: redirect + url.search
        }
      }
    );
    prepareResponse(response, { addCookieHeader });
    return response;
  }
  #redirectTrailingSlash(pathname) {
    const { trailingSlash } = this.#app.manifest;
    if (pathname === "/" || isInternalPath(pathname)) {
      return pathname;
    }
    const path = collapseDuplicateTrailingSlashes(pathname, trailingSlash !== "never");
    if (path !== pathname) {
      return path;
    }
    if (trailingSlash === "ignore") {
      return pathname;
    }
    if (trailingSlash === "always" && !hasFileExtension(pathname)) {
      return appendForwardSlash(pathname);
    }
    if (trailingSlash === "never") {
      return removeTrailingForwardSlash(pathname);
    }
    return pathname;
  }
}

function defaultSetHeaders(options) {
  const headers = new Headers();
  const directives = [];
  if (options.maxAge !== void 0) {
    directives.push(`max-age=${options.maxAge}`);
  }
  if (options.swr !== void 0) {
    directives.push(`stale-while-revalidate=${options.swr}`);
  }
  if (directives.length > 0) {
    headers.set("CDN-Cache-Control", directives.join(", "));
  }
  if (options.tags && options.tags.length > 0) {
    headers.set("Cache-Tag", options.tags.join(", "));
  }
  if (options.lastModified) {
    headers.set("Last-Modified", options.lastModified.toUTCString());
  }
  if (options.etag) {
    headers.set("ETag", options.etag);
  }
  return headers;
}
function isLiveDataEntry(value) {
  return value != null && typeof value === "object" && "id" in value && "data" in value && "cacheHint" in value;
}

const APPLY_HEADERS = /* @__PURE__ */ Symbol.for("astro:cache:apply");
const IS_ACTIVE = /* @__PURE__ */ Symbol.for("astro:cache:active");
class AstroCache {
  #options = {};
  #tags = /* @__PURE__ */ new Set();
  #disabled = false;
  #provider;
  enabled = true;
  constructor(provider) {
    this.#provider = provider;
  }
  set(input) {
    if (input === false) {
      this.#disabled = true;
      this.#tags.clear();
      this.#options = {};
      return;
    }
    this.#disabled = false;
    let options;
    if (isLiveDataEntry(input)) {
      if (!input.cacheHint) return;
      options = input.cacheHint;
    } else {
      options = input;
    }
    if ("maxAge" in options && options.maxAge !== void 0) this.#options.maxAge = options.maxAge;
    if ("swr" in options && options.swr !== void 0)
      this.#options.swr = options.swr;
    if ("etag" in options && options.etag !== void 0)
      this.#options.etag = options.etag;
    if (options.lastModified !== void 0) {
      if (!this.#options.lastModified || options.lastModified > this.#options.lastModified) {
        this.#options.lastModified = options.lastModified;
      }
    }
    if (options.tags) {
      for (const tag of options.tags) this.#tags.add(tag);
    }
  }
  get tags() {
    return [...this.#tags];
  }
  /**
   * Get the current cache options (read-only snapshot).
   * Includes all accumulated options: maxAge, swr, tags, etag, lastModified.
   */
  get options() {
    return {
      ...this.#options,
      tags: this.tags
    };
  }
  async invalidate(input) {
    if (!this.#provider) {
      throw new AstroError(CacheNotEnabled);
    }
    let options;
    if (isLiveDataEntry(input)) {
      options = { tags: input.cacheHint?.tags ?? [] };
    } else {
      options = input;
    }
    return this.#provider.invalidate(options);
  }
  /** @internal */
  [APPLY_HEADERS](response) {
    if (this.#disabled) return;
    const finalOptions = { ...this.#options, tags: this.tags };
    if (finalOptions.maxAge === void 0 && !finalOptions.tags?.length) return;
    const headers = this.#provider?.setHeaders?.(finalOptions) ?? defaultSetHeaders(finalOptions);
    for (const [key, value] of headers) {
      response.headers.set(key, value);
    }
  }
  /** @internal */
  get [IS_ACTIVE]() {
    return !this.#disabled && (this.#options.maxAge !== void 0 || this.#tags.size > 0);
  }
}
function applyCacheHeaders(cache, response) {
  if (APPLY_HEADERS in cache) {
    cache[APPLY_HEADERS](response);
  }
}

const ROUTE_DYNAMIC_SPLIT = /\[(.+?\(.+?\)|.+?)\]/;
const ROUTE_SPREAD = /^\.{3}.+$/;
function getParts(part, file) {
  const result = [];
  part.split(ROUTE_DYNAMIC_SPLIT).map((str, i) => {
    if (!str) return;
    const dynamic = i % 2 === 1;
    const [, content] = dynamic ? /([^(]+)$/.exec(str) || [null, null] : [null, str];
    if (!content || dynamic && !/^(?:\.\.\.)?[\w$]+$/.test(content)) {
      throw new Error(`Invalid route ${file} \u2014 parameter name must match /^[a-zA-Z0-9_$]+$/`);
    }
    result.push({
      content,
      dynamic,
      spread: dynamic && ROUTE_SPREAD.test(content)
    });
  });
  return result;
}

function compileCacheRoutes(routes, base, trailingSlash) {
  const compiled = Object.entries(routes).map(([path, options]) => {
    const segments = removeLeadingForwardSlash(path).split("/").filter(Boolean).map((s) => getParts(s, path));
    const pattern = getPattern(segments, base, trailingSlash);
    return { pattern, options, segments, route: path };
  });
  compiled.sort(
    (a, b) => routeComparator(
      { segments: a.segments, route: a.route, type: "page" },
      { segments: b.segments, route: b.route, type: "page" }
    )
  );
  return compiled;
}
function matchCacheRoute(pathname, compiledRoutes) {
  for (const route of compiledRoutes) {
    if (route.pattern.test(pathname)) return route.options;
  }
  return null;
}

const CACHE_KEY = "cache";
function provideCache(state) {
  const pipeline = state.pipeline;
  if (!pipeline.cacheConfig) {
    state.provide(CACHE_KEY, {
      create: () => new DisabledAstroCache(pipeline.logger)
    });
    return;
  }
  if (pipeline.runtimeMode === "development") {
    state.provide(CACHE_KEY, {
      create: () => new NoopAstroCache()
    });
    return;
  }
  return provideCacheAsync(state, pipeline);
}
async function provideCacheAsync(state, pipeline) {
  const cacheProvider = await pipeline.getCacheProvider();
  state.provide(CACHE_KEY, {
    create() {
      const cache = new AstroCache(cacheProvider);
      if (pipeline.cacheConfig?.routes) {
        if (!pipeline.compiledCacheRoutes) {
          pipeline.compiledCacheRoutes = compileCacheRoutes(
            pipeline.cacheConfig.routes,
            pipeline.manifest.base,
            pipeline.manifest.trailingSlash
          );
        }
        const matched = matchCacheRoute(state.pathname, pipeline.compiledCacheRoutes);
        if (matched) {
          cache.set(matched);
        }
      }
      return cache;
    }
  });
}
class CacheHandler {
  #app;
  constructor(app) {
    this.#app = app;
  }
  async handle(state, next) {
    this.#app.pipeline.usedFeatures |= PipelineFeatures.cache;
    if (!this.#app.pipeline.cacheProvider) {
      return next();
    }
    const cache = state.resolve(CACHE_KEY);
    const cacheProvider = await this.#app.pipeline.getCacheProvider();
    if (cacheProvider?.onRequest) {
      const response2 = await cacheProvider.onRequest(
        {
          request: state.request,
          url: new URL(state.request.url),
          waitUntil: state.renderOptions.waitUntil
        },
        async () => {
          const res = await next();
          applyCacheHeaders(cache, res);
          return res;
        }
      );
      response2.headers.delete("CDN-Cache-Control");
      response2.headers.delete("Cache-Tag");
      return response2;
    }
    const response = await next();
    applyCacheHeaders(cache, response);
    return response;
  }
}

function isExternalURL(url) {
  return url.startsWith("http://") || url.startsWith("https://") || url.startsWith("//");
}
function redirectIsExternal(redirect) {
  if (typeof redirect === "string") {
    return isExternalURL(redirect);
  } else {
    return isExternalURL(redirect.destination);
  }
}
function computeRedirectStatus(method, redirect, redirectRoute) {
  return redirectRoute && typeof redirect === "object" ? redirect.status : method === "GET" ? 301 : 308;
}
function resolveRedirectTarget(params, redirect, redirectRoute, trailingSlash) {
  if (typeof redirectRoute !== "undefined") {
    const generate = getRouteGenerator(redirectRoute.segments, trailingSlash);
    return generate(params);
  } else if (typeof redirect === "string") {
    if (redirectIsExternal(redirect)) {
      return redirect;
    } else {
      let target = redirect;
      for (const param of Object.keys(params)) {
        const paramValue = params[param];
        target = target.replace(`[${param}]`, paramValue).replace(`[...${param}]`, paramValue);
      }
      return target;
    }
  } else if (typeof redirect === "undefined") {
    return "/";
  }
  return redirect.destination;
}
async function renderRedirect(state) {
  state.pipeline.usedFeatures |= PipelineFeatures.redirects;
  const routeData = state.routeData;
  const { redirect, redirectRoute } = routeData;
  const status = computeRedirectStatus(state.request.method, redirect, redirectRoute);
  const headers = {
    location: encodeURI(
      resolveRedirectTarget(
        state.params,
        redirect,
        redirectRoute,
        state.pipeline.manifest.trailingSlash
      )
    )
  };
  if (redirect && redirectIsExternal(redirect)) {
    if (typeof redirect === "string") {
      return Response.redirect(redirect, status);
    } else {
      return Response.redirect(redirect.destination, status);
    }
  }
  return new Response(null, { status, headers });
}

const PERSIST_SYMBOL = /* @__PURE__ */ Symbol();
const DEFAULT_COOKIE_NAME = "astro-session";
const VALID_COOKIE_REGEX = /^[\w-]+$/;
const unflatten = (parsed, _) => {
  return unflatten$1(parsed, {
    URL: (href) => new URL(href)
  });
};
const stringify = (data, _) => {
  return stringify$1(data, {
    // Support URL objects
    URL: (val) => val instanceof URL && val.href
  });
};
class AstroSession {
  // The cookies object.
  #cookies;
  // The session configuration.
  #config;
  // The cookie config
  #cookieConfig;
  // The cookie name
  #cookieName;
  // The unstorage object for the session driver.
  #storage;
  #data;
  // The session ID. A v4 UUID.
  #sessionID;
  // Sessions to destroy. Needed because we won't have the old session ID after it's destroyed locally.
  #toDestroy = /* @__PURE__ */ new Set();
  // Session keys to delete. Used for partial data sets to avoid overwriting the deleted value.
  #toDelete = /* @__PURE__ */ new Set();
  // Whether the session is dirty and needs to be saved.
  #dirty = false;
  // Whether the session cookie has been set.
  #cookieSet = false;
  // Whether the session ID was sourced from a client cookie rather than freshly generated.
  #sessionIDFromCookie = false;
  // The local data is "partial" if it has not been loaded from storage yet and only
  // contains values that have been set or deleted in-memory locally.
  // We do this to avoid the need to block on loading data when it is only being set.
  // When we load the data from storage, we need to merge it with the local partial data,
  // preserving in-memory changes and deletions.
  #partial = true;
  // The driver factory function provided by the pipeline
  #driverFactory;
  static #sharedStorage = /* @__PURE__ */ new Map();
  constructor({
    cookies,
    config,
    runtimeMode,
    driverFactory,
    mockStorage
  }) {
    if (!config) {
      throw new AstroError({
        ...SessionStorageInitError,
        message: SessionStorageInitError.message(
          "No driver was defined in the session configuration and the adapter did not provide a default driver."
        )
      });
    }
    this.#cookies = cookies;
    this.#driverFactory = driverFactory;
    const { cookie: cookieConfig = DEFAULT_COOKIE_NAME, ...configRest } = config;
    let cookieConfigObject;
    if (typeof cookieConfig === "object") {
      const { name = DEFAULT_COOKIE_NAME, ...rest } = cookieConfig;
      this.#cookieName = name;
      cookieConfigObject = rest;
    } else {
      this.#cookieName = cookieConfig || DEFAULT_COOKIE_NAME;
    }
    this.#cookieConfig = {
      sameSite: "lax",
      secure: runtimeMode === "production",
      path: "/",
      ...cookieConfigObject,
      httpOnly: true
    };
    this.#config = configRest;
    if (mockStorage) {
      this.#storage = mockStorage;
    }
  }
  /**
   * Gets a session value. Returns `undefined` if the session or value does not exist.
   */
  async get(key) {
    return (await this.#ensureData()).get(key)?.data;
  }
  /**
   * Checks if a session value exists.
   */
  async has(key) {
    return (await this.#ensureData()).has(key);
  }
  /**
   * Gets all session values.
   */
  async keys() {
    return (await this.#ensureData()).keys();
  }
  /**
   * Gets all session values.
   */
  async values() {
    return [...(await this.#ensureData()).values()].map((entry) => entry.data);
  }
  /**
   * Gets all session entries.
   */
  async entries() {
    return [...(await this.#ensureData()).entries()].map(([key, entry]) => [key, entry.data]);
  }
  /**
   * Deletes a session value.
   */
  delete(key) {
    this.#data ??= /* @__PURE__ */ new Map();
    this.#data.delete(key);
    if (this.#partial) {
      this.#toDelete.add(key);
    }
    this.#dirty = true;
  }
  /**
   * Sets a session value. The session is created if it does not exist.
   */
  set(key, value, { ttl } = {}) {
    if (!key) {
      throw new AstroError({
        ...SessionStorageSaveError,
        message: "The session key was not provided."
      });
    }
    let cloned;
    try {
      cloned = unflatten(JSON.parse(stringify(value)));
    } catch (err) {
      throw new AstroError(
        {
          ...SessionStorageSaveError,
          message: `The session data for ${key} could not be serialized.`,
          hint: "See the devalue library for all supported types: https://github.com/rich-harris/devalue"
        },
        { cause: err }
      );
    }
    if (!this.#cookieSet) {
      this.#setCookie();
      this.#cookieSet = true;
    }
    this.#data ??= /* @__PURE__ */ new Map();
    const lifetime = ttl ?? this.#config.ttl;
    const expires = typeof lifetime === "number" ? Date.now() + lifetime * 1e3 : lifetime;
    this.#data.set(key, {
      data: cloned,
      expires
    });
    this.#dirty = true;
  }
  /**
   * Destroys the session, clearing the cookie and storage if it exists.
   */
  destroy() {
    const sessionId = this.#sessionID ?? this.#cookies.get(this.#cookieName)?.value;
    if (sessionId) {
      this.#toDestroy.add(sessionId);
    }
    this.#cookies.delete(this.#cookieName, this.#cookieConfig);
    this.#sessionID = void 0;
    this.#data = void 0;
    this.#dirty = true;
  }
  /**
   * Regenerates the session, creating a new session ID. The existing session data is preserved.
   */
  async regenerate() {
    let data = /* @__PURE__ */ new Map();
    try {
      data = await this.#ensureData();
    } catch (err) {
      console.error("Failed to load session data during regeneration:", err);
    }
    const oldSessionId = this.#sessionID;
    this.#sessionID = crypto.randomUUID();
    this.#sessionIDFromCookie = false;
    this.#data = data;
    this.#dirty = true;
    await this.#setCookie();
    if (oldSessionId && this.#storage) {
      this.#storage.removeItem(oldSessionId).catch((err) => {
        console.error("Failed to remove old session data:", err);
      });
    }
  }
  // Persists the session data to storage.
  // This is called automatically at the end of the request.
  // Uses a symbol to prevent users from calling it directly.
  async [PERSIST_SYMBOL]() {
    if (!this.#dirty && !this.#toDestroy.size) {
      return;
    }
    const storage = await this.#ensureStorage();
    if (this.#dirty && this.#data) {
      const data = await this.#ensureData();
      this.#toDelete.forEach((key2) => data.delete(key2));
      const key = this.#ensureSessionID();
      let serialized;
      try {
        serialized = stringify(data);
      } catch (err) {
        throw new AstroError(
          {
            ...SessionStorageSaveError,
            message: SessionStorageSaveError.message(
              "The session data could not be serialized.",
              this.#config.driver
            )
          },
          { cause: err }
        );
      }
      await storage.setItem(key, serialized);
      this.#dirty = false;
    }
    if (this.#toDestroy.size > 0) {
      const cleanupPromises = [...this.#toDestroy].map(
        (sessionId) => storage.removeItem(sessionId).catch((err) => {
          console.error("Failed to clean up session %s:", sessionId, err);
        })
      );
      await Promise.all(cleanupPromises);
      this.#toDestroy.clear();
    }
  }
  get sessionID() {
    return this.#sessionID;
  }
  /**
   * Loads a session from storage with the given ID, and replaces the current session.
   * Any changes made to the current session will be lost.
   * This is not normally needed, as the session is automatically loaded using the cookie.
   * However it can be used to restore a session where the ID has been recorded somewhere
   * else (e.g. in a database).
   */
  async load(sessionID) {
    this.#sessionID = sessionID;
    this.#data = void 0;
    await this.#setCookie();
    await this.#ensureData();
  }
  /**
   * Sets the session cookie.
   */
  async #setCookie() {
    if (!VALID_COOKIE_REGEX.test(this.#cookieName)) {
      throw new AstroError({
        ...SessionStorageSaveError,
        message: "Invalid cookie name. Cookie names can only contain letters, numbers, and dashes."
      });
    }
    const value = this.#ensureSessionID();
    this.#cookies.set(this.#cookieName, value, this.#cookieConfig);
  }
  /**
   * Attempts to load the session data from storage, or creates a new data object if none exists.
   * If there is existing partial data, it will be merged into the new data object.
   */
  async #ensureData() {
    if (this.#data && !this.#partial) {
      return this.#data;
    }
    this.#data ??= /* @__PURE__ */ new Map();
    if (!this.#sessionID && !this.#cookies.get(this.#cookieName)?.value) {
      this.#partial = false;
      return this.#data;
    }
    const storage = await this.#ensureStorage();
    const raw = await storage.get(this.#ensureSessionID());
    if (!raw) {
      if (this.#sessionIDFromCookie) {
        this.#sessionID = crypto.randomUUID();
        this.#sessionIDFromCookie = false;
        if (this.#cookieSet) {
          await this.#setCookie();
        }
      }
      return this.#data;
    }
    try {
      const storedMap = unflatten(raw);
      if (!(storedMap instanceof Map)) {
        await this.destroy();
        throw new AstroError({
          ...SessionStorageInitError,
          message: SessionStorageInitError.message(
            "The session data was an invalid type.",
            this.#config.driver
          )
        });
      }
      const now = Date.now();
      for (const [key, value] of storedMap) {
        const expired = typeof value.expires === "number" && value.expires < now;
        if (!this.#data.has(key) && !this.#toDelete.has(key) && !expired) {
          this.#data.set(key, value);
        }
      }
      this.#partial = false;
      return this.#data;
    } catch (err) {
      await this.destroy();
      if (err instanceof AstroError) {
        throw err;
      }
      throw new AstroError(
        {
          ...SessionStorageInitError,
          message: SessionStorageInitError.message(
            "The session data could not be parsed.",
            this.#config.driver
          )
        },
        { cause: err }
      );
    }
  }
  /**
   * Returns the session ID, generating a new one if it does not exist.
   */
  #ensureSessionID() {
    if (!this.#sessionID) {
      const cookieValue = this.#cookies.get(this.#cookieName)?.value;
      if (cookieValue) {
        this.#sessionID = cookieValue;
        this.#sessionIDFromCookie = true;
      } else {
        this.#sessionID = crypto.randomUUID();
      }
    }
    return this.#sessionID;
  }
  /**
   * Ensures the storage is initialized.
   * This is called automatically when a storage operation is needed.
   */
  async #ensureStorage() {
    if (this.#storage) {
      return this.#storage;
    }
    if (AstroSession.#sharedStorage.has(this.#config.driver)) {
      this.#storage = AstroSession.#sharedStorage.get(this.#config.driver);
      return this.#storage;
    }
    if (!this.#driverFactory) {
      throw new AstroError({
        ...SessionStorageInitError,
        message: SessionStorageInitError.message(
          "Astro could not load the driver correctly. Does it exist?",
          this.#config.driver
        )
      });
    }
    const driver = this.#driverFactory;
    try {
      this.#storage = createStorage({
        driver: {
          ...driver(this.#config.options),
          // Unused methods
          hasItem() {
            return false;
          },
          getKeys() {
            return [];
          }
        }
      });
      AstroSession.#sharedStorage.set(this.#config.driver, this.#storage);
      return this.#storage;
    } catch (err) {
      throw new AstroError(
        {
          ...SessionStorageInitError,
          message: SessionStorageInitError.message("Unknown error", this.#config.driver)
        },
        { cause: err }
      );
    }
  }
}

const SESSION_KEY = "session";
function provideSession(state) {
  state.pipeline.usedFeatures |= PipelineFeatures.sessions;
  const pipeline = state.pipeline;
  const config = pipeline.manifest.sessionConfig;
  if (!config) return;
  return provideSessionAsync(state, config);
}
async function provideSessionAsync(state, config) {
  const pipeline = state.pipeline;
  const driverFactory = await pipeline.getSessionDriver();
  if (!driverFactory) return;
  state.provide(SESSION_KEY, {
    create() {
      const cookies = state.cookies;
      return new AstroSession({
        cookies,
        config,
        runtimeMode: pipeline.runtimeMode,
        driverFactory,
        mockStorage: null
      });
    },
    finalize(session) {
      return session[PERSIST_SYMBOL]();
    }
  });
}

class AstroHandler {
  #app;
  #trailingSlashHandler;
  #actionHandler;
  #astroMiddleware;
  #pagesHandler;
  #cacheHandler;
  /** Bound callback for the middleware chain — created once, reused per request. */
  #renderRouteCallback;
  /**
   * i18n post-processor. Only set when the app has i18n configured and
   * the strategy is not `manual` — for the manual strategy users wire
   * `astro:i18n.middleware(...)` into their own `onRequest`.
   */
  #i18n;
  /** Whether sessions are configured on the manifest. */
  #hasSession;
  constructor(app) {
    this.#app = app;
    this.#trailingSlashHandler = new TrailingSlashHandler(app);
    this.#actionHandler = new ActionHandler();
    this.#astroMiddleware = new AstroMiddleware(app.pipeline);
    this.#pagesHandler = new PagesHandler(app.pipeline);
    this.#cacheHandler = new CacheHandler(app);
    this.#renderRouteCallback = this.#actionsAndPages.bind(this);
    this.#hasSession = !!app.manifest.sessionConfig;
    const i18n = app.manifest.i18n;
    if (i18n && i18n.strategy !== "manual") {
      this.#i18n = new I18n(
        i18n,
        app.manifest.base,
        app.manifest.trailingSlash,
        app.manifest.buildFormat
      );
    }
  }
  /**
   * Runs actions then pages — the callback at the bottom of the
   * middleware chain. Bound once in the constructor to avoid
   * per-request closure allocation.
   */
  #actionsAndPages(state, ctx) {
    if (!state.skipMiddleware) {
      const actionResult = this.#actionHandler.handle(ctx, state);
      if (actionResult) {
        return actionResult.then((response) => response ?? this.#pagesHandler.handle(state, ctx));
      }
    }
    return this.#pagesHandler.handle(state, ctx);
  }
  async handle(state) {
    state.pipeline.usedFeatures |= ALL_PIPELINE_FEATURES;
    if (state.invalidEncoding) {
      return new Response(null, { status: 400, statusText: "Bad Request" });
    }
    const trailingSlashRedirect = this.#trailingSlashHandler.handle(state);
    if (trailingSlashRedirect) {
      return trailingSlashRedirect;
    }
    if (!state.routeData) {
      return this.#app.renderError(state.request, {
        ...state.renderOptions,
        status: 404,
        pathname: state.pathname
      });
    }
    return this.render(state);
  }
  /**
   * Renders a response for the given `FetchState`. Assumes
   * trailing-slash redirects and routeData resolution have already run.
   *
   * User-triggered rewrites (`Astro.rewrite` / `ctx.rewrite`) go through
   * `Rewrites.execute` on the current `FetchState` — they mutate the
   * existing state in place and re-run middleware + page dispatch.
   */
  async render(state) {
    const routeData = state.routeData;
    const pathname = state.pathname;
    const request = state.request;
    const { addCookieHeader } = state.renderOptions;
    const defaultStatus = this.#app.getDefaultStatusCode(routeData, pathname);
    state.status = defaultStatus;
    let response;
    try {
      const sessionP = this.#hasSession ? provideSession(state) : void 0;
      const cacheP = provideCache(state);
      if (sessionP || cacheP) await Promise.all([sessionP, cacheP]);
      state.pipeline.usedFeatures |= PipelineFeatures.sessions;
      if (routeData.type === "redirect") {
        const redirectResponse = await renderRedirect(state);
        this.#app.logThisRequest({
          pathname,
          method: request.method,
          statusCode: redirectResponse.status,
          isRewrite: false,
          timeStart: state.timeStart
        });
        prepareResponse(redirectResponse, { addCookieHeader });
        this.#app.pipeline.logger.flush();
        return redirectResponse;
      }
      if (!this.#app.pipeline.cacheProvider) {
        this.#app.pipeline.usedFeatures |= PipelineFeatures.cache;
        response = await this.#astroMiddleware.handle(state, this.#renderRouteCallback);
        if (this.#i18n) {
          response = await this.#i18n.finalize(state, response);
        }
      } else {
        const runPipeline = async () => {
          let res = await this.#astroMiddleware.handle(state, this.#renderRouteCallback);
          if (this.#i18n) {
            res = await this.#i18n.finalize(state, res);
          }
          return res;
        };
        response = await this.#cacheHandler.handle(state, runPipeline);
      }
      const isRewrite = response.headers.has(REWRITE_DIRECTIVE_HEADER_KEY);
      this.#app.logThisRequest({
        pathname,
        method: request.method,
        statusCode: response.status,
        isRewrite,
        timeStart: state.timeStart
      });
    } catch (err) {
      this.#app.logger.error(null, err.stack || err.message || String(err));
      return this.#app.renderError(request, {
        ...state.renderOptions,
        status: 500,
        error: err,
        pathname: state.pathname
      });
    } finally {
      const finalize = state.finalizeAll();
      if (finalize) await finalize;
    }
    if (REROUTABLE_STATUS_CODES.includes(response.status) && // If the body isn't null, that means the user sets the 404 status
    // but uses the current route to handle the 404
    response.body === null && response.headers.get(REROUTE_DIRECTIVE_HEADER) !== "no") {
      return this.#app.renderError(request, {
        ...state.renderOptions,
        response,
        status: response.status,
        // We don't have an error to report here. Passing null means we pass nothing intentionally
        // while undefined means there's no error
        error: response.status === 500 ? null : void 0,
        pathname: state.pathname
      });
    }
    prepareResponse(response, { addCookieHeader });
    this.#app.pipeline.logger.flush();
    return response;
  }
}

class DefaultFetchHandler {
  #app;
  #handler;
  constructor(app) {
    this.#app = app ?? null;
    this.#handler = app ? new AstroHandler(app) : null;
  }
  /**
   * Fast path: called directly by `BaseApp.render()` with pre-resolved
   * options, avoiding the `Reflect.set/get` round-trip through the request.
   */
  renderWithOptions(request, options) {
    if (!this.#app) {
      const app = Reflect.get(request, appSymbol);
      if (!app) {
        throw new Error("No fetch handler provided.");
      }
      this.#app = app;
      this.#handler = new AstroHandler(app);
    }
    const state = new FetchState(this.#app.pipeline, request, options);
    return this.#handler.handle(state);
  }
  fetch = (request) => {
    if (!this.#app) {
      const app = Reflect.get(request, appSymbol);
      if (!app) {
        throw new Error("No fetch handler provided.");
      }
      this.#app = app;
      this.#handler = new AstroHandler(app);
    }
    const state = new FetchState(this.#app.pipeline, request);
    if (!this.#handler) {
      throw new Error("No fetch handler provided.");
    }
    return this.#handler.handle(state);
  };
}

const fetchable = new DefaultFetchHandler();

class DefaultErrorHandler {
  #app;
  #astroMiddleware;
  #pagesHandler;
  constructor(app) {
    this.#app = app;
    this.#astroMiddleware = new AstroMiddleware(app.pipeline);
    this.#pagesHandler = new PagesHandler(app.pipeline);
  }
  async renderError(request, {
    status,
    response: originalResponse,
    skipMiddleware = false,
    error,
    pathname,
    ...resolvedRenderOptions
  }) {
    const app = this.#app;
    const resolvedPathname = pathname ?? new FetchState(app.pipeline, request).pathname;
    const errorRoutePath = `/${status}${app.manifest.trailingSlash === "always" ? "/" : ""}`;
    const errorRouteData = matchRoute(errorRoutePath, app.manifestData);
    const url = new URL(request.url);
    if (errorRouteData) {
      if (errorRouteData.prerender) {
        const maybeDotHtml = errorRouteData.route.endsWith(`/${status}`) ? ".html" : "";
        const allowedDomains = app.manifest.allowedDomains;
        const validatedHost = validateHost(url.host, url.protocol.replace(":", ""), allowedDomains);
        const safeOrigin = validatedHost ? url.origin : `${url.protocol}//localhost`;
        const statusURL = new URL(
          `${app.baseWithoutTrailingSlash}/${status}${maybeDotHtml}`,
          safeOrigin
        );
        if (statusURL.toString() !== request.url && resolvedRenderOptions.prerenderedErrorPageFetch) {
          try {
            const response2 = await resolvedRenderOptions.prerenderedErrorPageFetch(
              statusURL.toString()
            );
            const override = { status, removeContentEncodingHeaders: true };
            const newResponse = mergeResponses(response2, originalResponse, override);
            prepareResponse(newResponse, resolvedRenderOptions);
            return newResponse;
          } catch {
            const response2 = mergeResponses(new Response(null, { status }), originalResponse);
            prepareResponse(response2, resolvedRenderOptions);
            return response2;
          }
        }
      }
      const mod = await app.pipeline.getComponentByRoute(errorRouteData);
      const errorState = new FetchState(app.pipeline, request);
      errorState.skipMiddleware = skipMiddleware;
      errorState.clientAddress = resolvedRenderOptions.clientAddress;
      errorState.routeData = errorRouteData;
      errorState.pathname = resolvedPathname;
      errorState.status = status;
      errorState.componentInstance = mod;
      errorState.locals = resolvedRenderOptions.locals ?? {};
      errorState.initialProps = { error };
      try {
        await provideSession(errorState);
        const response2 = await this.#astroMiddleware.handle(
          errorState,
          this.#pagesHandler.handle.bind(this.#pagesHandler)
        );
        const newResponse = mergeResponses(response2, originalResponse);
        prepareResponse(newResponse, resolvedRenderOptions);
        return newResponse;
      } catch {
        if (skipMiddleware === false) {
          return this.renderError(request, {
            ...resolvedRenderOptions,
            status,
            response: originalResponse,
            skipMiddleware: true,
            pathname: resolvedPathname
          });
        }
      } finally {
        await errorState.finalizeAll();
      }
    }
    const response = mergeResponses(new Response(null, { status }), originalResponse);
    prepareResponse(response, resolvedRenderOptions);
    return response;
  }
}
function mergeResponses(newResponse, originalResponse, override) {
  let newResponseHeaders = newResponse.headers;
  if (override?.removeContentEncodingHeaders) {
    newResponseHeaders = new Headers(newResponseHeaders);
    newResponseHeaders.delete("Content-Encoding");
    newResponseHeaders.delete("Content-Length");
  }
  if (!originalResponse) {
    if (override !== void 0) {
      return new Response(newResponse.body, {
        status: override.status,
        statusText: newResponse.statusText,
        headers: newResponseHeaders
      });
    }
    return newResponse;
  }
  const status = override?.status ? override.status : originalResponse.status === 200 ? newResponse.status : originalResponse.status;
  try {
    originalResponse.headers.delete("Content-type");
    originalResponse.headers.delete("Content-Length");
    originalResponse.headers.delete("Transfer-Encoding");
  } catch {
  }
  const newHeaders = new Headers();
  const seen = /* @__PURE__ */ new Set();
  for (const [name, value] of originalResponse.headers) {
    newHeaders.append(name, value);
    seen.add(name.toLowerCase());
  }
  for (const [name, value] of newResponseHeaders) {
    if (!seen.has(name.toLowerCase())) {
      newHeaders.append(name, value);
    }
  }
  const mergedResponse = new Response(newResponse.body, {
    status,
    statusText: status === 200 ? newResponse.statusText : originalResponse.statusText,
    // If you're looking at here for possible bugs, it means that it's not a bug.
    // With the middleware, users can meddle with headers, and we should pass to the 404/500.
    // If users see something weird, it's because they are setting some headers they should not.
    //
    // Although, we don't want it to replace the content-type, because the error page must return `text/html`
    headers: newHeaders
  });
  const originalCookies = getCookiesFromResponse(originalResponse);
  const newCookies = getCookiesFromResponse(newResponse);
  if (originalCookies) {
    if (newCookies) {
      for (const cookieValue of newCookies.consume()) {
        originalResponse.headers.append("set-cookie", cookieValue);
      }
    }
    attachCookiesToResponse(mergedResponse, originalCookies);
  } else if (newCookies) {
    attachCookiesToResponse(mergedResponse, newCookies);
  }
  return mergedResponse;
}

class BaseApp {
  manifest;
  manifestData;
  pipeline;
  #adapterLogger;
  baseWithoutTrailingSlash;
  /**
   * The handler that turns incoming `Request` objects into `Response`s.
   * Defaults to a `DefaultFetchHandler` pinned to this app and can be
   * overridden via `setFetchHandler` — typically by the bundled
   * entrypoint after importing `virtual:astro:fetchable`.
   */
  #fetchHandler;
  #errorHandler;
  /**
   * Whether a custom fetch handler (from `src/app.ts`) has been set
   * via `setFetchHandler`. When false, the `DefaultFetchHandler` is
   * in use and all features are implicitly active.
   */
  #hasCustomFetchHandler = false;
  /**
   * Whether the missing-feature check has already run. We only want
   * to warn once — after the first request in dev, or at build end.
   */
  #featureCheckDone = false;
  get logger() {
    return this.pipeline.logger;
  }
  get adapterLogger() {
    const currentOptions = this.logger.options;
    if (!this.#adapterLogger || this.#adapterLogger.options !== currentOptions) {
      this.#adapterLogger = new AstroIntegrationLogger(currentOptions, this.manifest.adapterName);
    }
    return this.#adapterLogger;
  }
  constructor(manifest, streaming = true, ...args) {
    this.manifest = manifest;
    this.baseWithoutTrailingSlash = removeTrailingForwardSlash(manifest.base);
    this.pipeline = this.createPipeline(streaming, manifest, ...args);
    this.manifestData = this.pipeline.manifestData;
    this.#fetchHandler = new DefaultFetchHandler(this);
    this.#errorHandler = this.createErrorHandler();
  }
  /**
   * Override the fetch handler used to dispatch requests. Entrypoints
   * call this with the default export of `virtual:astro:fetchable` to
   * plug in a user-authored handler from `src/app.ts`.
   */
  setFetchHandler(handler) {
    this.#fetchHandler = handler;
    this.#hasCustomFetchHandler = !(handler instanceof DefaultFetchHandler);
  }
  /**
   * Returns the error handler strategy used by this app. Override to
   * provide environment-specific behavior (dev overlay, build-time throws, etc.).
   */
  createErrorHandler() {
    return new DefaultErrorHandler(this);
  }
  /**
   * Resets the cached adapter logger so it picks up a new logger instance.
   * Used by BuildApp when the logger is replaced via setOptions().
   */
  resetAdapterLogger() {
    this.#adapterLogger = void 0;
  }
  getAllowedDomains() {
    return this.manifest.allowedDomains;
  }
  matchesAllowedDomains(forwardedHost, protocol) {
    return BaseApp.validateForwardedHost(forwardedHost, this.manifest.allowedDomains, protocol);
  }
  static validateForwardedHost(forwardedHost, allowedDomains, protocol) {
    if (!allowedDomains || allowedDomains.length === 0) {
      return false;
    }
    try {
      const testUrl = new URL(`${protocol || "https"}://${forwardedHost}`);
      return allowedDomains.some((pattern) => {
        return matchPattern(testUrl, pattern);
      });
    } catch {
      return false;
    }
  }
  set setManifestData(newManifestData) {
    this.manifestData = newManifestData;
    this.pipeline.manifestData = newManifestData;
    this.pipeline.rebuildRouter();
  }
  removeBase(pathname) {
    pathname = collapseDuplicateLeadingSlashes(pathname);
    if (pathname.startsWith(this.manifest.base)) {
      return pathname.slice(this.baseWithoutTrailingSlash.length + 1);
    }
    return pathname;
  }
  /**
   * Decodes a pathname with `decodeURI`, falling back to the raw pathname when it
   * contains an invalid percent-sequence (e.g. `%C0%AF`, an overlong-UTF-8 encoding of
   * `/` commonly sent by path-traversal scanners). A raw `decodeURI()` would throw
   * `URIError: URI malformed`, and because `match()` runs before `render()` that error
   * escapes the adapter's request handler as an uncaught exception (HTTP 500) that user
   * middleware can't catch.
   */
  safeDecodeURI(pathname) {
    try {
      return decodeURI(pathname);
    } catch (e) {
      this.adapterLogger.debug(e.toString());
      return pathname;
    }
  }
  /**
   * Extracts the base-stripped, decoded pathname from a request.
   * Used by adapters to compute the pathname for dev-mode route matching.
   */
  getPathnameFromRequest(request) {
    const url = new URL(request.url);
    const pathname = prependForwardSlash(this.removeBase(url.pathname));
    return this.safeDecodeURI(pathname);
  }
  /**
   * Given a `Request`, it returns the `RouteData` that matches its `pathname`. By default, prerendered
   * routes aren't returned, even if they are matched.
   *
   * When `allowPrerenderedRoutes` is `true`, the function returns matched prerendered routes too.
   * @param request
   * @param allowPrerenderedRoutes
   */
  match(request, allowPrerenderedRoutes = false) {
    const url = new URL(request.url);
    if (this.manifest.assets.has(url.pathname)) return void 0;
    let pathname = this.computePathnameFromDomain(request);
    if (!pathname) {
      pathname = prependForwardSlash(this.removeBase(url.pathname));
    }
    const routeData = this.pipeline.matchRoute(this.safeDecodeURI(pathname));
    if (!routeData) return void 0;
    if (allowPrerenderedRoutes) {
      return routeData;
    }
    if (routeData.prerender) {
      if (routeData.params.length > 0) {
        const allMatches = this.pipeline.matchAllRoutes(this.safeDecodeURI(pathname));
        return allMatches.find((r) => !r.prerender);
      }
      return void 0;
    }
    return routeData;
  }
  /**
   * A matching route function to use in the development server.
   * Contrary to the `.match` function, this function resolves props and params, returning the correct
   * route based on the priority, segments. It also returns the correct, resolved pathname.
   * @param pathname
   */
  devMatch(pathname) {
    return void 0;
  }
  computePathnameFromDomain(request) {
    return computePathnameFromDomain(
      request,
      new URL(request.url),
      this.manifest.i18n,
      this.manifest.base,
      this.manifest.trailingSlash,
      this.logger
    );
  }
  async render(request, {
    addCookieHeader = false,
    clientAddress = Reflect.get(request, clientAddressSymbol),
    locals,
    prerenderedErrorPageFetch = fetch,
    routeData,
    waitUntil
  } = {}) {
    await this.pipeline.getLogger();
    if (routeData) {
      this.logger.debug(
        "router",
        "The adapter " + this.manifest.adapterName + " provided a custom RouteData for ",
        request.url
      );
      this.logger.debug("router", "RouteData");
      this.logger.debug("router", routeData);
    }
    if (locals) {
      if (typeof locals !== "object") {
        const error = new AstroError(LocalsNotAnObject);
        this.logger.error(null, error.stack);
        return this.renderError(request, {
          addCookieHeader,
          clientAddress,
          prerenderedErrorPageFetch,
          // If locals are invalid, we don't want to include them when
          // rendering the error page
          locals: void 0,
          routeData,
          waitUntil,
          status: 500,
          error
        });
      }
    }
    if (!routeData) {
      const domainPathname = this.computePathnameFromDomain(request);
      if (domainPathname) {
        routeData = this.pipeline.matchRoute(this.safeDecodeURI(domainPathname));
      }
    }
    const resolvedOptions = {
      addCookieHeader,
      clientAddress,
      prerenderedErrorPageFetch,
      locals,
      routeData,
      waitUntil
    };
    let response;
    if (this.#fetchHandler instanceof DefaultFetchHandler) {
      Reflect.set(request, appSymbol, this);
      response = await this.#fetchHandler.renderWithOptions(request, resolvedOptions);
    } else {
      setRenderOptions(request, resolvedOptions);
      Reflect.set(request, appSymbol, this);
      response = await this.#fetchHandler.fetch(request);
    }
    this.#warnMissingFeatures();
    if (response.headers.get(ASTRO_ERROR_HEADER)) {
      response.headers.delete(ASTRO_ERROR_HEADER);
      return this.renderError(request, {
        addCookieHeader,
        clientAddress,
        prerenderedErrorPageFetch,
        locals,
        routeData,
        waitUntil,
        response,
        status: response.status,
        error: response.status === 500 ? null : void 0
      });
    }
    return response;
  }
  setCookieHeaders(response) {
    return getSetCookiesFromResponse(response);
  }
  /**
   * Reads all the cookies written by `Astro.cookie.set()` onto the passed response.
   * For example,
   * ```ts
   * for (const cookie_ of App.getSetCookieFromResponse(response)) {
   *     const cookie: string = cookie_
   * }
   * ```
   * @param response The response to read cookies from.
   * @returns An iterator that yields key-value pairs as equal-sign-separated strings.
   */
  static getSetCookieFromResponse = getSetCookiesFromResponse;
  /**
   * If it is a known error code, try sending the according page (e.g. 404.astro / 500.astro).
   * This also handles pre-rendered /404 or /500 routes.
   *
   * Delegates to the app's configured `ErrorHandler`. To customize behavior
   * for a specific environment, override `createErrorHandler()` rather than
   * this method.
   */
  async renderError(request, options) {
    return this.#errorHandler.renderError(request, options);
  }
  /**
   * One-shot check: after the first request with a custom `src/app.ts`,
   * compare `usedFeatures` against the manifest and warn about any
   * configured features the user's pipeline doesn't call.
   */
  #warnMissingFeatures() {
    if (this.#featureCheckDone || !this.#hasCustomFetchHandler) return;
    this.#featureCheckDone = true;
    const manifest = this.manifest;
    const missing = [];
    const used = this.pipeline.usedFeatures;
    if (manifest.routes.some((r) => r.routeData.type === "redirect") && !(used & PipelineFeatures.redirects)) {
      missing.push("redirects");
    }
    if (manifest.sessionConfig && !(used & PipelineFeatures.sessions)) {
      missing.push("sessions");
    }
    if (manifest.actions && !(used & PipelineFeatures.actions)) {
      missing.push("actions");
    }
    if (manifest.middleware && !(used & PipelineFeatures.middleware)) {
      missing.push("middleware");
    }
    if (manifest.i18n && manifest.i18n.strategy !== "manual" && !(used & PipelineFeatures.i18n)) {
      missing.push("i18n");
    }
    if (manifest.cacheConfig && !(used & PipelineFeatures.cache)) {
      missing.push("cache");
    }
    for (const feature of missing) {
      this.logger.warn(
        "router",
        `Your project uses ${feature}, but your custom src/app.ts does not call the ${feature}() handler. This feature will not work unless you add it to your app.ts pipeline.`
      );
    }
  }
  getDefaultStatusCode(routeData, pathname) {
    if (!routeData.pattern.test(pathname)) {
      for (const fallbackRoute of routeData.fallbackRoutes) {
        if (fallbackRoute.pattern.test(pathname)) {
          return 302;
        }
      }
    }
    const route = removeTrailingForwardSlash(routeData.route);
    if (route.endsWith("/404")) return 404;
    if (route.endsWith("/500")) return 500;
    return 200;
  }
  getManifest() {
    return this.pipeline.manifest;
  }
  logThisRequest({
    pathname,
    method,
    statusCode,
    isRewrite,
    timeStart
  }) {
    const timeEnd = performance.now();
    this.logRequest({
      pathname,
      method,
      statusCode,
      isRewrite,
      reqTime: timeEnd - timeStart
    });
  }
}

function getAssetsPrefix(fileExtension, assetsPrefix) {
  let prefix = "";
  if (!assetsPrefix) {
    prefix = "";
  } else if (typeof assetsPrefix === "string") {
    prefix = assetsPrefix;
  } else {
    const dotLessFileExtension = fileExtension.slice(1);
    prefix = assetsPrefix[dotLessFileExtension] || assetsPrefix.fallback;
  }
  return prefix;
}

const URL_PARSE_BASE = "https://astro.build";
function splitAssetPath(path) {
  const parsed = new URL(path, URL_PARSE_BASE);
  const isAbsolute = URL.canParse(path);
  const pathname = !isAbsolute && !path.startsWith("/") ? parsed.pathname.slice(1) : parsed.pathname;
  return {
    pathname,
    suffix: `${parsed.search}${parsed.hash}`
  };
}
function createAssetLink(href, base, assetsPrefix, queryParams) {
  const { pathname, suffix } = splitAssetPath(href);
  let url = "";
  if (assetsPrefix) {
    const pf = getAssetsPrefix(fileExtension(pathname), assetsPrefix);
    url = joinPaths(pf, slash(pathname)) + suffix;
  } else if (base) {
    url = prependForwardSlash(joinPaths(base, slash(pathname))) + suffix;
  } else {
    url = href;
  }
  return url;
}
function createStylesheetElement(stylesheet, base, assetsPrefix, queryParams) {
  if (stylesheet.type === "inline") {
    return {
      props: {},
      children: stylesheet.content
    };
  } else {
    return {
      props: {
        rel: "stylesheet",
        href: createAssetLink(stylesheet.src, base, assetsPrefix)
      },
      children: ""
    };
  }
}
function createStylesheetElementSet(stylesheets, base, assetsPrefix, queryParams) {
  return new Set(
    stylesheets.map((s) => createStylesheetElement(s, base, assetsPrefix))
  );
}
function createModuleScriptElement(script, base, assetsPrefix, queryParams) {
  if (script.type === "external") {
    return createModuleScriptElementWithSrc(script.value, base, assetsPrefix);
  } else {
    return {
      props: {
        type: "module"
      },
      children: script.value
    };
  }
}
function createModuleScriptElementWithSrc(src, base, assetsPrefix, queryParams) {
  return {
    props: {
      type: "module",
      src: createAssetLink(src, base, assetsPrefix)
    },
    children: ""
  };
}

class AppPipeline extends Pipeline {
  getName() {
    return "AppPipeline";
  }
  static create({ manifest, streaming }) {
    const resolve = async function resolve2(specifier) {
      if (!(specifier in manifest.entryModules)) {
        throw new Error(`Unable to resolve [${specifier}]`);
      }
      const bundlePath = manifest.entryModules[specifier];
      if (bundlePath.startsWith("data:") || bundlePath.length === 0) {
        return bundlePath;
      } else {
        return createAssetLink(bundlePath, manifest.base, manifest.assetsPrefix);
      }
    };
    const logger = createConsoleLogger({ level: manifest.logLevel });
    const pipeline = new AppPipeline(
      logger,
      manifest,
      "production",
      manifest.renderers,
      resolve,
      streaming,
      void 0,
      void 0,
      void 0,
      void 0,
      void 0,
      void 0,
      void 0,
      void 0
    );
    return pipeline;
  }
  async headElements(routeData) {
    const { assetsPrefix, base } = this.manifest;
    const routeInfo = this.manifest.routes.find(
      (route) => route.routeData.route === routeData.route
    );
    const links = /* @__PURE__ */ new Set();
    const scripts = /* @__PURE__ */ new Set();
    const styles = createStylesheetElementSet(routeInfo?.styles ?? [], base, assetsPrefix);
    for (const script of routeInfo?.scripts ?? []) {
      if ("stage" in script) {
        if (script.stage === "head-inline") {
          scripts.add({
            props: {},
            children: script.children
          });
        }
      } else {
        scripts.add(createModuleScriptElement(script, base, assetsPrefix));
      }
    }
    return { links, styles, scripts };
  }
  componentMetadata() {
  }
  async getComponentByRoute(routeData) {
    const module = await this.getModuleForRoute(routeData);
    return module.page();
  }
  async getModuleForRoute(route) {
    for (const defaultRoute of this.defaultRoutes) {
      if (route.component === defaultRoute.component) {
        return {
          page: () => Promise.resolve(defaultRoute.instance)
        };
      }
    }
    let routeToProcess = route;
    if (routeIsRedirect(route)) {
      if (route.redirectRoute) {
        routeToProcess = route.redirectRoute;
      } else {
        return RedirectSinglePageBuiltModule;
      }
    } else if (routeIsFallback(route)) {
      routeToProcess = getFallbackRoute(route, this.manifest.routes);
    }
    if (this.manifest.pageMap) {
      const importComponentInstance = this.manifest.pageMap.get(routeToProcess.component);
      if (!importComponentInstance) {
        throw new Error(
          `Unexpectedly unable to find a component instance for route ${route.route}`
        );
      }
      return await importComponentInstance();
    } else if (this.manifest.pageModule) {
      return this.manifest.pageModule;
    }
    throw new Error(
      "Astro couldn't find the correct page to render, probably because it wasn't correctly mapped for SSR usage. This is an internal error, please file an issue."
    );
  }
  async tryRewrite(payload, request) {
    const { newUrl, pathname, routeData } = findRouteToRewrite({
      payload,
      request,
      routes: this.manifest?.routes.map((r) => r.routeData),
      trailingSlash: this.manifest.trailingSlash,
      buildFormat: this.manifest.buildFormat,
      base: this.manifest.base,
      outDir: this.manifest?.serverLike ? this.manifest.buildClientDir : this.manifest.outDir
    });
    const componentInstance = await this.getComponentByRoute(routeData);
    return { newUrl, pathname, componentInstance, routeData };
  }
}

class App extends BaseApp {
  createPipeline(streaming) {
    return AppPipeline.create({
      manifest: this.manifest,
      streaming
    });
  }
  isDev() {
    return false;
  }
  // Should we log something for our users?
  logRequest(_options) {
  }
}

const renderers = [];

const serializedData = [{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"type":"page","component":"_server-islands.astro","params":["name"],"segments":[[{"content":"_server-islands","dynamic":false,"spread":false}],[{"content":"name","dynamic":true,"spread":false}]],"pattern":"^\\/_server-islands\\/([^/]+?)\\/?$","prerender":false,"isIndex":false,"fallbackRoutes":[],"route":"/_server-islands/[name]","origin":"internal","distURL":[],"_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/_image","component":"node_modules/astro/dist/assets/endpoint/generic.js","params":[],"pathname":"/_image","pattern":"^\\/_image\\/?$","segments":[[{"content":"_image","dynamic":false,"spread":false}]],"type":"endpoint","prerender":false,"fallbackRoutes":[],"distURL":[],"isIndex":false,"origin":"internal","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/about","isIndex":false,"type":"page","pattern":"^\\/about\\/?$","segments":[[{"content":"about","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/about.astro","pathname":"/about","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/articles/[id]/purge","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/articles\\/([^/]+?)\\/purge\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"purge","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/articles/[id]/purge.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/articles/[id]/restore","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/articles\\/([^/]+?)\\/restore\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"restore","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/articles/[id]/restore.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/audit","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/audit\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"audit","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/audit.ts","pathname":"/api/admin/audit","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/contact","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/contact\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/contact.ts","pathname":"/api/admin/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/import\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/import.ts","pathname":"/api/admin/import","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import-images/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/import-images\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import-images","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/import-images/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import-images","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/admin\\/import-images\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import-images","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/import-images/index.ts","pathname":"/api/admin/import-images","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import-publish","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/import-publish\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import-publish","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/import-publish.ts","pathname":"/api/admin/import-publish","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/overview","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/overview\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"overview","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/overview.ts","pathname":"/api/admin/overview","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/users/[id]/role","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/users\\/([^/]+?)\\/role\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"role","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/users/[id]/role.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/users/[id]/status","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/users\\/([^/]+?)\\/status\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"status","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/users/[id]/status.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/users","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/admin\\/users\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/users/index.ts","pathname":"/api/admin/users","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/appeal","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/appeal\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"appeal","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/appeal.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/edit","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/edit\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"edit","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/edit.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/media/[mediaId]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/media\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"media","dynamic":false,"spread":false}],[{"content":"mediaId","dynamic":true,"spread":false}]],"params":["id","mediaId"],"component":"src/pages/api/articles/[id]/media/[mediaId].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/media","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/media\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"media","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/media/index.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/submit","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/submit\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"submit","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/submit.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/articles\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/articles/index.ts","pathname":"/api/articles","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/login","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/login\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"login","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/login.ts","pathname":"/api/auth/login","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/logout","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/logout\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"logout","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/logout.ts","pathname":"/api/auth/logout","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/register","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/register\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"register","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/register.ts","pathname":"/api/auth/register","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/session","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/session\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"session","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/session.ts","pathname":"/api/auth/session","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/contact","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/contact\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/contact.ts","pathname":"/api/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/appeals/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/appeals\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"appeals","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/appeals/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/profiles/[userId]/hide","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/profiles\\/([^/]+?)\\/hide\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"profiles","dynamic":false,"spread":false}],[{"content":"userId","dynamic":true,"spread":false}],[{"content":"hide","dynamic":false,"spread":false}]],"params":["userId"],"component":"src/pages/api/moderation/profiles/[userId]/hide.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/profiles/[userId]/restore","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/profiles\\/([^/]+?)\\/restore\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"profiles","dynamic":false,"spread":false}],[{"content":"userId","dynamic":true,"spread":false}],[{"content":"restore","dynamic":false,"spread":false}]],"params":["userId"],"component":"src/pages/api/moderation/profiles/[userId]/restore.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/removal-appeals/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/removal-appeals\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"removal-appeals","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/removal-appeals/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/removals/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/removals\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"removals","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/removals/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/removals","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/moderation\\/removals\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"removals","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/moderation/removals/index.ts","pathname":"/api/moderation/removals","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/[id]/decision","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/([^/]+?)\\/decision\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"decision","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/[id]/decision.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/[id]/rubric","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/([^/]+?)\\/rubric\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"rubric","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/[id]/rubric.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/moderation\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/moderation/index.ts","pathname":"/api/moderation","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/pages/[slug]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/pages\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"pages","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/api/pages/[slug].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/profile/email/[slug]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/profile\\/email\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}],[{"content":"email","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/api/profile/email/[slug].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/profile/group-posts","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/profile\\/group-posts\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}],[{"content":"group-posts","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/profile/group-posts.ts","pathname":"/api/profile/group-posts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/profile","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/profile\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/profile.ts","pathname":"/api/profile","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/removal/appeal","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/removal\\/appeal\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"removal","dynamic":false,"spread":false}],[{"content":"appeal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/removal/appeal.ts","pathname":"/api/removal/appeal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/removal/lookup","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/removal\\/lookup\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"removal","dynamic":false,"spread":false}],[{"content":"lookup","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/removal/lookup.ts","pathname":"/api/removal/lookup","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/removal","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/removal\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"removal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/removal.ts","pathname":"/api/removal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/archive/p/[id]","isIndex":false,"type":"page","pattern":"^\\/archive\\/p\\/([^/]+?)\\/?$","segments":[[{"content":"archive","dynamic":false,"spread":false}],[{"content":"p","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/archive/p/[id].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/archive/r/[slug]","isIndex":false,"type":"page","pattern":"^\\/archive\\/r\\/([^/]+?)\\/?$","segments":[[{"content":"archive","dynamic":false,"spread":false}],[{"content":"r","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/archive/r/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/archive","isIndex":true,"type":"page","pattern":"^\\/archive\\/?$","segments":[[{"content":"archive","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/archive/index.astro","pathname":"/archive","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/authors/[slug]","isIndex":false,"type":"page","pattern":"^\\/authors\\/([^/]+?)\\/?$","segments":[[{"content":"authors","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/authors/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/authors","isIndex":true,"type":"page","pattern":"^\\/authors\\/?$","segments":[[{"content":"authors","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/authors/index.astro","pathname":"/authors","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/admin","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/admin\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/admin.astro","pathname":"/cabinet/admin","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/appeals","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/appeals\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"appeals","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/appeals.astro","pathname":"/cabinet/appeals","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/articles/[id]","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/articles\\/([^/]+?)\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/cabinet/articles/[id].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/audit","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/audit\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"audit","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/audit.astro","pathname":"/cabinet/audit","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/group-posts","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/group-posts\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"group-posts","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/group-posts.astro","pathname":"/cabinet/group-posts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/import","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/import\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"import","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/import.astro","pathname":"/cabinet/import","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/inbox","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/inbox\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"inbox","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/inbox.astro","pathname":"/cabinet/inbox","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/moderation","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/moderation\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/moderation.astro","pathname":"/cabinet/moderation","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/new","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/new\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"new","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/new.astro","pathname":"/cabinet/new","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/pages/[slug]","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/pages\\/([^/]+?)\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"pages","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/cabinet/pages/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/pages","isIndex":true,"type":"page","pattern":"^\\/cabinet\\/pages\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"pages","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/pages/index.astro","pathname":"/cabinet/pages","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/profile","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/profile\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/profile.astro","pathname":"/cabinet/profile","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/removals","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/removals\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"removals","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/removals.astro","pathname":"/cabinet/removals","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/tech","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/tech\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"tech","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/tech.astro","pathname":"/cabinet/tech","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet/users","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/users\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/users.astro","pathname":"/cabinet/users","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/cabinet","isIndex":true,"type":"page","pattern":"^\\/cabinet\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/index.astro","pathname":"/cabinet","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/contact","isIndex":false,"type":"page","pattern":"^\\/contact\\/?$","segments":[[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/contact.astro","pathname":"/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/dev/components","isIndex":false,"type":"page","pattern":"^\\/dev\\/components\\/?$","segments":[[{"content":"dev","dynamic":false,"spread":false}],[{"content":"components","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dev/components.astro","pathname":"/dev/components","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/login","isIndex":false,"type":"page","pattern":"^\\/login\\/?$","segments":[[{"content":"login","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/login.astro","pathname":"/login","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/media/[hash].webp","isIndex":false,"type":"endpoint","pattern":"^\\/media\\/([^/]+?)\\.webp\\/?$","segments":[[{"content":"media","dynamic":false,"spread":false}],[{"content":"hash","dynamic":true,"spread":false},{"content":".webp","dynamic":false,"spread":false}]],"params":["hash"],"component":"src/pages/media/[hash].webp.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/register","isIndex":false,"type":"page","pattern":"^\\/register\\/?$","segments":[[{"content":"register","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/register.astro","pathname":"/register","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/removal/appeal","isIndex":false,"type":"page","pattern":"^\\/removal\\/appeal\\/?$","segments":[[{"content":"removal","dynamic":false,"spread":false}],[{"content":"appeal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/removal/appeal.astro","pathname":"/removal/appeal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/removal","isIndex":false,"type":"page","pattern":"^\\/removal\\/?$","segments":[[{"content":"removal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/removal.astro","pathname":"/removal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/robots.txt","isIndex":false,"type":"endpoint","pattern":"^\\/robots\\.txt$","segments":[[{"content":"robots.txt","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/robots.txt.ts","pathname":"/robots.txt","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/sitemap.xml","isIndex":false,"type":"endpoint","pattern":"^\\/sitemap\\.xml$","segments":[[{"content":"sitemap.xml","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/sitemap.xml.ts","pathname":"/sitemap.xml","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/","isIndex":true,"type":"page","pattern":"^\\/$","segments":[],"params":[],"component":"src/pages/index.astro","pathname":"/","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}}];
				serializedData.map(deserializeRouteInfo);

const _page0 = () => import('./generic_BJTLxSjO.mjs').then(n => n.g);
const _page1 = () => import('./about_BD6D_n9C.mjs');
const _page2 = () => import('./purge_Di2hHC2G.mjs');
const _page3 = () => import('./restore_wZRbT-R_.mjs');
const _page4 = () => import('./audit_DeoZrXS_.mjs');
const _page5 = () => import('./contact_C8_Xdqi7.mjs');
const _page6 = () => import('./import_BbR80H-K.mjs');
const _page7 = () => import('./_id__DTagg9eV.mjs');
const _page8 = () => import('./index_WP8z6iZv.mjs');
const _page9 = () => import('./import-publish_Btg6TUQV.mjs');
const _page10 = () => import('./overview_DULLkbGC.mjs');
const _page11 = () => import('./role_VUzMFy5Y.mjs');
const _page12 = () => import('./status_B6aFto5e.mjs');
const _page13 = () => import('./index__IKE7yy5.mjs');
const _page14 = () => import('./appeal_DTrA4oIt.mjs');
const _page15 = () => import('./edit_By0FCrjq.mjs');
const _page16 = () => import('./_mediaId__DPux1_Xn.mjs');
const _page17 = () => import('./index_1afgEwKx.mjs');
const _page18 = () => import('./submit_DkCFBMEQ.mjs');
const _page19 = () => import('./_id__LpDnBJHw.mjs');
const _page20 = () => import('./index_Bets4hwa.mjs');
const _page21 = () => import('./login_BGjKREak.mjs');
const _page22 = () => import('./logout_DY-s2aNp.mjs');
const _page23 = () => import('./register_rFjs1lIM.mjs');
const _page24 = () => import('./session_DCsfoxIB.mjs');
const _page25 = () => import('./contact_BkprftbO.mjs');
const _page26 = () => import('./_id__P6JK9gTS.mjs');
const _page27 = () => import('./hide_BCVXsLDG.mjs');
const _page28 = () => import('./restore_CTbKz6Ax.mjs');
const _page29 = () => import('./_id__DkMeEYx3.mjs');
const _page30 = () => import('./_id__DSm88a08.mjs');
const _page31 = () => import('./index_Csn_-HaJ.mjs');
const _page32 = () => import('./decision_DTrEnWO6.mjs');
const _page33 = () => import('./rubric_A4aF_ozM.mjs');
const _page34 = () => import('./index_CHFdcBz-.mjs');
const _page35 = () => import('./_slug__BlIOXLzL.mjs');
const _page36 = () => import('./_slug__BuFNEl2_.mjs');
const _page37 = () => import('./group-posts_CCjNM2qi.mjs');
const _page38 = () => import('./profile_Cqx5qUlW.mjs');
const _page39 = () => import('./appeal_CPPvZrWh.mjs');
const _page40 = () => import('./lookup_BatFFGhZ.mjs');
const _page41 = () => import('./removal_BXF3wM8W.mjs');
const _page42 = () => import('./_id__-aM_FF5_.mjs');
const _page43 = () => import('./_slug__BBPJ1EsE.mjs');
const _page44 = () => import('./index_DwXycCdh.mjs');
const _page45 = () => import('./_slug__COZpzpSy.mjs');
const _page46 = () => import('./index_8fGC7KF9.mjs');
const _page47 = () => import('./admin_CYZvYgpx.mjs');
const _page48 = () => import('./appeals_dfDfIEvv.mjs');
const _page49 = () => import('./_id__DvqU4op8.mjs');
const _page50 = () => import('./audit_DQH5kzh_.mjs');
const _page51 = () => import('./group-posts_D9qBRkAY.mjs');
const _page52 = () => import('./import_C9yVRNTU.mjs');
const _page53 = () => import('./inbox_COgCOcX8.mjs');
const _page54 = () => import('./moderation_DNQg-EuG.mjs');
const _page55 = () => import('./new_CHj6KuBw.mjs');
const _page56 = () => import('./_slug__B2ys8sFH.mjs');
const _page57 = () => import('./index_BXV0_zM_.mjs');
const _page58 = () => import('./profile_DLPtJTz2.mjs');
const _page59 = () => import('./removals_CJawmeZu.mjs');
const _page60 = () => import('./tech_DN_1XFOs.mjs');
const _page61 = () => import('./users_DgMqYSQz.mjs');
const _page62 = () => import('./index_Ctwyp27B.mjs');
const _page63 = () => import('./contact_BuyYOVow.mjs');
const _page64 = () => import('./components_DMkNJWS1.mjs');
const _page65 = () => import('./login_CTcb4sYJ.mjs');
const _page66 = () => import('./_hash__Dqx_piwX.mjs');
const _page67 = () => import('./register_BKZwgNXB.mjs');
const _page68 = () => import('./appeal_Bn_RdmlU.mjs');
const _page69 = () => import('./removal_aPtEmc6H.mjs');
const _page70 = () => import('./robots_BwZZwZWh.mjs');
const _page71 = () => import('./sitemap_BVARH18q.mjs');
const _page72 = () => import('./index_AFv7vWdt.mjs');
const pageMap = new Map([
    ["node_modules/astro/dist/assets/endpoint/generic.js", _page0],
    ["src/pages/about.astro", _page1],
    ["src/pages/api/admin/articles/[id]/purge.ts", _page2],
    ["src/pages/api/admin/articles/[id]/restore.ts", _page3],
    ["src/pages/api/admin/audit.ts", _page4],
    ["src/pages/api/admin/contact.ts", _page5],
    ["src/pages/api/admin/import.ts", _page6],
    ["src/pages/api/admin/import-images/[id].ts", _page7],
    ["src/pages/api/admin/import-images/index.ts", _page8],
    ["src/pages/api/admin/import-publish.ts", _page9],
    ["src/pages/api/admin/overview.ts", _page10],
    ["src/pages/api/admin/users/[id]/role.ts", _page11],
    ["src/pages/api/admin/users/[id]/status.ts", _page12],
    ["src/pages/api/admin/users/index.ts", _page13],
    ["src/pages/api/articles/[id]/appeal.ts", _page14],
    ["src/pages/api/articles/[id]/edit.ts", _page15],
    ["src/pages/api/articles/[id]/media/[mediaId].ts", _page16],
    ["src/pages/api/articles/[id]/media/index.ts", _page17],
    ["src/pages/api/articles/[id]/submit.ts", _page18],
    ["src/pages/api/articles/[id].ts", _page19],
    ["src/pages/api/articles/index.ts", _page20],
    ["src/pages/api/auth/login.ts", _page21],
    ["src/pages/api/auth/logout.ts", _page22],
    ["src/pages/api/auth/register.ts", _page23],
    ["src/pages/api/auth/session.ts", _page24],
    ["src/pages/api/contact.ts", _page25],
    ["src/pages/api/moderation/appeals/[id].ts", _page26],
    ["src/pages/api/moderation/profiles/[userId]/hide.ts", _page27],
    ["src/pages/api/moderation/profiles/[userId]/restore.ts", _page28],
    ["src/pages/api/moderation/removal-appeals/[id].ts", _page29],
    ["src/pages/api/moderation/removals/[id].ts", _page30],
    ["src/pages/api/moderation/removals/index.ts", _page31],
    ["src/pages/api/moderation/[id]/decision.ts", _page32],
    ["src/pages/api/moderation/[id]/rubric.ts", _page33],
    ["src/pages/api/moderation/index.ts", _page34],
    ["src/pages/api/pages/[slug].ts", _page35],
    ["src/pages/api/profile/email/[slug].ts", _page36],
    ["src/pages/api/profile/group-posts.ts", _page37],
    ["src/pages/api/profile.ts", _page38],
    ["src/pages/api/removal/appeal.ts", _page39],
    ["src/pages/api/removal/lookup.ts", _page40],
    ["src/pages/api/removal.ts", _page41],
    ["src/pages/archive/p/[id].astro", _page42],
    ["src/pages/archive/r/[slug].astro", _page43],
    ["src/pages/archive/index.astro", _page44],
    ["src/pages/authors/[slug].astro", _page45],
    ["src/pages/authors/index.astro", _page46],
    ["src/pages/cabinet/admin.astro", _page47],
    ["src/pages/cabinet/appeals.astro", _page48],
    ["src/pages/cabinet/articles/[id].astro", _page49],
    ["src/pages/cabinet/audit.astro", _page50],
    ["src/pages/cabinet/group-posts.astro", _page51],
    ["src/pages/cabinet/import.astro", _page52],
    ["src/pages/cabinet/inbox.astro", _page53],
    ["src/pages/cabinet/moderation.astro", _page54],
    ["src/pages/cabinet/new.astro", _page55],
    ["src/pages/cabinet/pages/[slug].astro", _page56],
    ["src/pages/cabinet/pages/index.astro", _page57],
    ["src/pages/cabinet/profile.astro", _page58],
    ["src/pages/cabinet/removals.astro", _page59],
    ["src/pages/cabinet/tech.astro", _page60],
    ["src/pages/cabinet/users.astro", _page61],
    ["src/pages/cabinet/index.astro", _page62],
    ["src/pages/contact.astro", _page63],
    ["src/pages/dev/components.astro", _page64],
    ["src/pages/login.astro", _page65],
    ["src/pages/media/[hash].webp.ts", _page66],
    ["src/pages/register.astro", _page67],
    ["src/pages/removal/appeal.astro", _page68],
    ["src/pages/removal.astro", _page69],
    ["src/pages/robots.txt.ts", _page70],
    ["src/pages/sitemap.xml.ts", _page71],
    ["src/pages/index.astro", _page72]
]);

const _manifest = deserializeManifest(({"rootDir":"file:///home/claude/repo/","cacheDir":"file:///home/claude/repo/node_modules/.astro/","outDir":"file:///home/claude/repo/dist/","srcDir":"file:///home/claude/repo/src/","publicDir":"file:///home/claude/repo/public/","buildClientDir":"file:///home/claude/repo/dist/client/","buildServerDir":"file:///home/claude/repo/dist/server/","adapterName":"@astrojs/vercel","assetsDir":"_astro","routes":[{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"type":"page","component":"_server-islands.astro","params":["name"],"segments":[[{"content":"_server-islands","dynamic":false,"spread":false}],[{"content":"name","dynamic":true,"spread":false}]],"pattern":"^\\/_server-islands\\/([^/]+?)\\/?$","prerender":false,"isIndex":false,"fallbackRoutes":[],"route":"/_server-islands/[name]","origin":"internal","distURL":[],"_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/_image","component":"node_modules/astro/dist/assets/endpoint/generic.js","params":[],"pathname":"/_image","pattern":"^\\/_image\\/?$","segments":[[{"content":"_image","dynamic":false,"spread":false}]],"type":"endpoint","prerender":false,"fallbackRoutes":[],"distURL":[],"isIndex":false,"origin":"internal","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/404","isIndex":false,"type":"page","pattern":"^\\/404\\/?$","segments":[[{"content":"404","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/404.astro","pathname":"/404","prerender":true,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\na:hover{color:inherit}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 28px}.memo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:40px;align-items:start}.clause{margin:0 0 30px}.clause__num{font-family:var(--f-mono);font-size:13px;color:var(--accent)}.clause__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:22px;margin:4px 0 10px}.clause p{font-size:18px;line-height:1.65;margin:0 0 10px;max-width:62ch}.request{background:var(--surface);border:1px solid var(--line);border-top:6px solid var(--stamp);border-radius:6px;padding:28px 30px}.request__head{display:flex;justify-content:space-between;gap:12px;font-family:var(--f-mono);font-size:12px;color:var(--muted);border-bottom:2px solid var(--accent);padding-bottom:10px;margin-bottom:18px}.request__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-size:22px;font-weight:500;margin:0 0 18px}.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}.field__label{font-family:var(--f-mono);font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.field__control{font-family:var(--f-mono);font-size:15px;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);padding:10px 2px;min-height:44px;box-sizing:border-box}textarea.field__control{min-height:88px;resize:vertical}.request__btn{--button-bg:var(--request-bg);--button-fg:var(--request-ink);--button-border:var(--request-bg)}.request__note{font-family:var(--f-mono);font-size:12px;color:var(--muted);margin-top:14px;line-height:1.5}@media(max-width:640px){.page-title{font-size:32px}.request{padding:22px 20px}}.about-edit{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;margin:0 0 20px;text-decoration:none;animation:none}[data-about-body]{overflow-wrap:anywhere}[data-about-body] a{color:var(--accent)}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"}],"routeData":{"route":"/about","isIndex":false,"type":"page","pattern":"^\\/about\\/?$","segments":[[{"content":"about","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/about.astro","pathname":"/about","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/articles/[id]/purge","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/articles\\/([^/]+?)\\/purge\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"purge","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/articles/[id]/purge.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/articles/[id]/restore","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/articles\\/([^/]+?)\\/restore\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"restore","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/articles/[id]/restore.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/audit","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/audit\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"audit","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/audit.ts","pathname":"/api/admin/audit","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/contact","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/contact\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/contact.ts","pathname":"/api/admin/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/import\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/import.ts","pathname":"/api/admin/import","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import-images/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/import-images\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import-images","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/import-images/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import-images","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/admin\\/import-images\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import-images","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/import-images/index.ts","pathname":"/api/admin/import-images","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/import-publish","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/import-publish\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"import-publish","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/import-publish.ts","pathname":"/api/admin/import-publish","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/overview","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/overview\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"overview","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/overview.ts","pathname":"/api/admin/overview","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/users/[id]/role","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/users\\/([^/]+?)\\/role\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"role","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/users/[id]/role.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/users/[id]/status","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/admin\\/users\\/([^/]+?)\\/status\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"status","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/admin/users/[id]/status.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/admin/users","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/admin\\/users\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/admin/users/index.ts","pathname":"/api/admin/users","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/appeal","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/appeal\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"appeal","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/appeal.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/edit","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/edit\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"edit","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/edit.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/media/[mediaId]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/media\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"media","dynamic":false,"spread":false}],[{"content":"mediaId","dynamic":true,"spread":false}]],"params":["id","mediaId"],"component":"src/pages/api/articles/[id]/media/[mediaId].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/media","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/media\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"media","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/media/index.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]/submit","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/submit\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"submit","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id]/submit.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/articles\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/articles/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/articles","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/articles\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/articles/index.ts","pathname":"/api/articles","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/login","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/login\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"login","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/login.ts","pathname":"/api/auth/login","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/logout","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/logout\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"logout","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/logout.ts","pathname":"/api/auth/logout","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/register","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/register\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"register","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/register.ts","pathname":"/api/auth/register","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/auth/session","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/auth\\/session\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"auth","dynamic":false,"spread":false}],[{"content":"session","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/auth/session.ts","pathname":"/api/auth/session","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/contact","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/contact\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/contact.ts","pathname":"/api/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/appeals/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/appeals\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"appeals","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/appeals/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/profiles/[userId]/hide","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/profiles\\/([^/]+?)\\/hide\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"profiles","dynamic":false,"spread":false}],[{"content":"userId","dynamic":true,"spread":false}],[{"content":"hide","dynamic":false,"spread":false}]],"params":["userId"],"component":"src/pages/api/moderation/profiles/[userId]/hide.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/profiles/[userId]/restore","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/profiles\\/([^/]+?)\\/restore\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"profiles","dynamic":false,"spread":false}],[{"content":"userId","dynamic":true,"spread":false}],[{"content":"restore","dynamic":false,"spread":false}]],"params":["userId"],"component":"src/pages/api/moderation/profiles/[userId]/restore.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/removal-appeals/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/removal-appeals\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"removal-appeals","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/removal-appeals/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/removals/[id]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/removals\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"removals","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/removals/[id].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/removals","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/moderation\\/removals\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"removals","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/moderation/removals/index.ts","pathname":"/api/moderation/removals","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/[id]/decision","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/([^/]+?)\\/decision\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"decision","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/[id]/decision.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation/[id]/rubric","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/moderation\\/([^/]+?)\\/rubric\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}],[{"content":"rubric","dynamic":false,"spread":false}]],"params":["id"],"component":"src/pages/api/moderation/[id]/rubric.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/moderation","isIndex":true,"type":"endpoint","pattern":"^\\/api\\/moderation\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/moderation/index.ts","pathname":"/api/moderation","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/pages/[slug]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/pages\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"pages","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/api/pages/[slug].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/profile/email/[slug]","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/profile\\/email\\/([^/]+?)\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}],[{"content":"email","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/api/profile/email/[slug].ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/profile/group-posts","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/profile\\/group-posts\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}],[{"content":"group-posts","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/profile/group-posts.ts","pathname":"/api/profile/group-posts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/profile","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/profile\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/profile.ts","pathname":"/api/profile","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/removal/appeal","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/removal\\/appeal\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"removal","dynamic":false,"spread":false}],[{"content":"appeal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/removal/appeal.ts","pathname":"/api/removal/appeal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/removal/lookup","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/removal\\/lookup\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"removal","dynamic":false,"spread":false}],[{"content":"lookup","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/removal/lookup.ts","pathname":"/api/removal/lookup","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/api/removal","isIndex":false,"type":"endpoint","pattern":"^\\/api\\/removal\\/?$","segments":[[{"content":"api","dynamic":false,"spread":false}],[{"content":"removal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/api/removal.ts","pathname":"/api/removal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/media.DjBq2FYL.css"},{"type":"inline","content":"a:hover{color:inherit}.case{position:relative;margin-top:40px;padding-top:34px}.case__tab{position:absolute;top:0;left:32px;background:var(--case-tab-bg);color:var(--case-tab-ink);font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.14em;font-size:15px;padding:8px 22px;border-radius:10px 10px 0 0}.case__folder{background:var(--kraft);border-radius:6px;padding:14px}.case__sheet{position:relative;background:var(--surface);border-radius:4px;padding:40px 48px 56px;box-shadow:0 1px #00000014}.case__stamp{position:absolute;top:28px;right:36px;font-size:26px;animation-delay:.15s}.form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));border:1px solid var(--line);margin:0 0 36px;max-width:820px}.form__cell{border:1px solid var(--line);padding:10px 14px;margin:-1px 0 0 -1px}.form__label{display:block;font-family:var(--f-mono);font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:4px}.form__value{font-family:var(--f-mono);font-size:15px;margin:0;overflow-wrap:anywhere}.form__value a{color:var(--ink);border-bottom:0}.post__title{font-family:var(--f-body);font-weight:700;font-size:40px;line-height:1.2;margin:0 0 28px;max-width:22ch;view-transition-name:post-title}.prose{max-width:68ch;font-size:19px;line-height:1.65}.prose p{margin:0 0 1.1em}.prose p:first-child:first-letter{font-family:var(--f-mark);float:left;font-size:3.4em;line-height:.9;padding:6px 10px 0 0;color:var(--accent)}.figure{margin:32px 0;max-width:68ch}.figure__ph{aspect-ratio:16/9;border:1px solid var(--line);background:repeating-linear-gradient(45deg,var(--bg) 0 10px,var(--surface) 10px 20px);display:flex;align-items:center;justify-content:center;font-family:var(--f-mono);font-size:14px;color:var(--muted);text-align:center;padding:16px}.figure__cap{font-family:var(--f-mono);font-size:13px;color:var(--muted);margin-top:8px}.case__sign{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;border-top:1px dashed var(--line);margin-top:40px;padding-top:18px;font-family:var(--f-mono);font-size:13px;color:var(--muted)}.prevnext{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:24px;margin-top:40px}.prevnext__link{display:block;text-decoration:none;border:1px solid var(--line);background:var(--surface);border-radius:6px;padding:18px 22px;transition:transform var(--m150) var(--ease-out)}.prevnext__link:hover{transform:translateY(-2px)}.prevnext__dir{font-family:var(--f-mono);font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.prevnext__title{font-family:var(--f-body);font-weight:700;font-size:19px;margin-top:6px}@media(max-width:640px){.case__sheet{padding:28px 20px 40px}.post__title{font-size:28px}.case__stamp{position:static;display:inline-block;margin-bottom:16px}.case__tab{left:16px}}@media(prefers-reduced-motion:reduce){.prevnext__link:hover{transform:none}}.staff-strip{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 12px;margin:0 0 14px;padding:7px 10px;border:1px dashed var(--kraft);font:12px/1.4 var(--f-mono);max-width:820px;box-sizing:border-box}.staff-strip span{letter-spacing:.08em;color:var(--muted);font-weight:600}.staff-strip a{display:inline-flex;align-items:center;min-height:32px;color:var(--ink);text-decoration:underline}.case__return{margin:var(--space-2) 0;font:var(--type-meta)}.case__return a{display:inline-flex;align-items:center;min-height:44px;color:var(--ink)}.case__return+.case{margin-top:var(--space-2)}@media(max-width:640px){.case{margin-top:var(--space-4)}.case__folder{padding:var(--space-2)}.case__sheet{padding:var(--space-4) var(--space-3) var(--space-6)}.case .form{grid-template-columns:repeat(2,minmax(0,1fr));margin-bottom:var(--space-4)}.case .form__cell{padding:var(--space-2)}.case .form__value{font-size:13px}.case .post__title{margin-bottom:var(--space-4)}}\n"},{"type":"external","src":"_astro/profile.D1XwoDXC.css"}],"routeData":{"route":"/archive/p/[id]","isIndex":false,"type":"page","pattern":"^\\/archive\\/p\\/([^/]+?)\\/?$","segments":[[{"content":"archive","dynamic":false,"spread":false}],[{"content":"p","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/archive/p/[id].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.archive-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:var(--space-5)}.post-card{position:relative;display:block;text-decoration:none;background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:20px 24px 36px;background-image:repeating-linear-gradient(to bottom,transparent 0 31px,color-mix(in srgb,var(--line) 70%,transparent) 31px 32px);background-position:0 56px;transition:transform var(--m150) var(--ease-out),box-shadow var(--m150) var(--ease-out);animation:card-in var(--m200) var(--ease-out) both;animation-delay:calc(var(--i,0) * 30ms)}.post-card:after{content:\"\";position:absolute;left:50%;bottom:12px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--bg);box-shadow:inset 0 1px 2px #00000040}.post-card:hover{transform:translateY(-2px) rotate(-.6deg);box-shadow:0 6px 18px #00000014}.post-card:hover .post-card__title{color:var(--accent)}.post-card:focus-visible{outline:3px solid var(--color-focus);outline-offset:3px}.post-card__head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-3);font-family:var(--f-mono);font-size:var(--text-xs);color:var(--muted);padding-bottom:10px;border-bottom:2px solid var(--accent);margin-bottom:14px}.post-card__title{font-family:var(--f-body);font-weight:700;font-size:22px;line-height:1.3;margin:0 0 10px;transition:color var(--m150) var(--ease-out)}.post-card__excerpt{font-size:var(--text-md);line-height:1.6;margin:0 0 var(--space-4);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.post-card__photo{position:relative;margin:0 0 14px;aspect-ratio:16/9;overflow:hidden;border-radius:4px;border:1px solid var(--line);background:var(--bg)}.post-card__photo img{display:block;width:100%;height:100%;object-fit:cover}.post-card__photos{position:absolute;right:8px;bottom:8px;padding:4px 8px;border-radius:3px;background:#121614c7;color:#efe6d2;font:600 12px/1 var(--f-mono);letter-spacing:.04em}.post-card__meta{font-family:var(--f-mono);font-size:13px;color:var(--muted);display:flex;gap:var(--space-2);flex-wrap:wrap;align-items:center}@media(prefers-reduced-motion:reduce){.post-card{animation:none}.post-card:hover{transform:none}}.ui-search-submit--terminal{--button-bg:var(--term-ink);--button-border:var(--term-ink);--button-fg:#121614}.ui-search-submit{flex-shrink:0}\n.ui-segmented{border:0;padding:0;margin:0;min-width:0}.ui-segmented__legend{font:var(--type-meta);padding:0;margin-bottom:var(--space-2)}.ui-segmented__options{display:flex;flex-wrap:wrap;gap:var(--space-1)}.ui-segmented__option{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);color:var(--ink);background:var(--surface);font:var(--type-meta);text-decoration:none;cursor:pointer}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{border-color:var(--ink);font-weight:700}.ui-segmented__option:focus-within,.ui-segmented__option:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-segmented__option input{accent-color:var(--ink)}.ui-segmented--stacked .ui-segmented__options{display:grid}.ui-segmented--stacked .ui-segmented__option{justify-content:flex-start;text-align:left;overflow-wrap:break-word}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{background:var(--ink);color:var(--bg)}.ui-segmented__option input{flex:none}.ui-segmented__option:has(:checked) input{accent-color:var(--bg)}\n.ui-folder-tab{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-bottom:0;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--kraft) 25%,var(--surface));color:var(--ink);font:var(--type-meta);text-decoration:none;text-align:center;overflow-wrap:anywhere}.ui-folder-tab--active{background:var(--surface);position:relative;z-index:1;box-shadow:0 1px 0 var(--surface);font-weight:700}.ui-folder-tab:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-folder__tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:var(--space-1);border-bottom:1px solid var(--control-border)}.ui-folder__sheet{padding:var(--space-4);border:1px solid var(--line);border-top:0;background:var(--surface)}.ui-folder{min-width:0}.ui-folder__tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr));align-items:stretch}@media(max-width:640px){.ui-folder__sheet{padding:var(--space-3)}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\na:hover{color:inherit}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 6px}.filter-bar{display:flex;flex-wrap:wrap;gap:16px 24px;align-items:flex-end;background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:20px 24px;margin:28px 0 12px}.result-line{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-family:var(--f-mono);font-size:14px;color:var(--muted);padding:8px 0 20px}@media(max-width:640px){.page-title{font-size:32px}}.archive-folder{margin-block:var(--space-4)}.archive-folder .ui-folder__tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr))}.archive-search.filter-bar{margin:0 0 var(--space-3);padding:0;border:0;background:transparent;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-2);align-items:end}.archive-search__query{grid-column:1;grid-row:1;min-width:0}.archive-search__extra{grid-column:1/-1;grid-row:2;min-width:0}.archive-search__extra summary{font:var(--type-meta);cursor:pointer;min-height:44px;display:flex;align-items:center}.archive-search__extra summary:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.archive-search__filters{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-2)}.archive-search .ui-search-submit{grid-row:1;grid-column:2}@media(min-width:1024px){.archive-search.filter-bar{grid-template-columns:minmax(150px,1fr) minmax(0,auto) auto}.archive-search__extra{grid-column:2;grid-row:1}.archive-search__extra summary{display:none}.archive-search__filters{grid-template-columns:100px auto;align-items:end}.archive-search .ui-search-submit{grid-column:3}}.archive-folder .post-card__excerpt{line-height:1.6;background-size:100% 1.6em}.archive-folder .ui-folder__tabs{display:block}.archive-rubrics__tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr));gap:var(--space-1)}.archive-rubrics summary{cursor:pointer;min-height:44px;padding:var(--space-3);font:var(--type-meta);color:var(--ink)}.archive-rubrics summary:focus-visible,#archive-results:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}#archive-results{scroll-margin-block-start:var(--space-5)}.result-line{margin:0}@media(min-width:641px){.archive-rubrics summary{display:none}}@media(min-width:1024px){.archive-search.filter-bar{align-items:start}.archive-search__filters{align-items:start;grid-template-columns:minmax(150px,185px) auto}.archive-search .ui-search-submit{margin-top:calc(var(--space-2) + var(--text-xs) * 1.5)}}@media(max-width:640px){.archive-rubrics__tabs .ui-folder-tab{padding-inline:var(--space-2)}.result-line{padding-block:var(--space-2) var(--space-3)}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"}],"routeData":{"route":"/archive/r/[slug]","isIndex":false,"type":"page","pattern":"^\\/archive\\/r\\/([^/]+?)\\/?$","segments":[[{"content":"archive","dynamic":false,"spread":false}],[{"content":"r","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/archive/r/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.archive-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:var(--space-5)}.post-card{position:relative;display:block;text-decoration:none;background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:20px 24px 36px;background-image:repeating-linear-gradient(to bottom,transparent 0 31px,color-mix(in srgb,var(--line) 70%,transparent) 31px 32px);background-position:0 56px;transition:transform var(--m150) var(--ease-out),box-shadow var(--m150) var(--ease-out);animation:card-in var(--m200) var(--ease-out) both;animation-delay:calc(var(--i,0) * 30ms)}.post-card:after{content:\"\";position:absolute;left:50%;bottom:12px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--bg);box-shadow:inset 0 1px 2px #00000040}.post-card:hover{transform:translateY(-2px) rotate(-.6deg);box-shadow:0 6px 18px #00000014}.post-card:hover .post-card__title{color:var(--accent)}.post-card:focus-visible{outline:3px solid var(--color-focus);outline-offset:3px}.post-card__head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-3);font-family:var(--f-mono);font-size:var(--text-xs);color:var(--muted);padding-bottom:10px;border-bottom:2px solid var(--accent);margin-bottom:14px}.post-card__title{font-family:var(--f-body);font-weight:700;font-size:22px;line-height:1.3;margin:0 0 10px;transition:color var(--m150) var(--ease-out)}.post-card__excerpt{font-size:var(--text-md);line-height:1.6;margin:0 0 var(--space-4);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.post-card__photo{position:relative;margin:0 0 14px;aspect-ratio:16/9;overflow:hidden;border-radius:4px;border:1px solid var(--line);background:var(--bg)}.post-card__photo img{display:block;width:100%;height:100%;object-fit:cover}.post-card__photos{position:absolute;right:8px;bottom:8px;padding:4px 8px;border-radius:3px;background:#121614c7;color:#efe6d2;font:600 12px/1 var(--f-mono);letter-spacing:.04em}.post-card__meta{font-family:var(--f-mono);font-size:13px;color:var(--muted);display:flex;gap:var(--space-2);flex-wrap:wrap;align-items:center}@media(prefers-reduced-motion:reduce){.post-card{animation:none}.post-card:hover{transform:none}}.ui-search-submit--terminal{--button-bg:var(--term-ink);--button-border:var(--term-ink);--button-fg:#121614}.ui-search-submit{flex-shrink:0}\n.ui-segmented{border:0;padding:0;margin:0;min-width:0}.ui-segmented__legend{font:var(--type-meta);padding:0;margin-bottom:var(--space-2)}.ui-segmented__options{display:flex;flex-wrap:wrap;gap:var(--space-1)}.ui-segmented__option{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);color:var(--ink);background:var(--surface);font:var(--type-meta);text-decoration:none;cursor:pointer}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{border-color:var(--ink);font-weight:700}.ui-segmented__option:focus-within,.ui-segmented__option:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-segmented__option input{accent-color:var(--ink)}.ui-segmented--stacked .ui-segmented__options{display:grid}.ui-segmented--stacked .ui-segmented__option{justify-content:flex-start;text-align:left;overflow-wrap:break-word}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{background:var(--ink);color:var(--bg)}.ui-segmented__option input{flex:none}.ui-segmented__option:has(:checked) input{accent-color:var(--bg)}\n.ui-folder-tab{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-bottom:0;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--kraft) 25%,var(--surface));color:var(--ink);font:var(--type-meta);text-decoration:none;text-align:center;overflow-wrap:anywhere}.ui-folder-tab--active{background:var(--surface);position:relative;z-index:1;box-shadow:0 1px 0 var(--surface);font-weight:700}.ui-folder-tab:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-folder__tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:var(--space-1);border-bottom:1px solid var(--control-border)}.ui-folder__sheet{padding:var(--space-4);border:1px solid var(--line);border-top:0;background:var(--surface)}.ui-folder{min-width:0}.ui-folder__tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr));align-items:stretch}@media(max-width:640px){.ui-folder__sheet{padding:var(--space-3)}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\na:hover{color:inherit}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 6px}.filter-bar{display:flex;flex-wrap:wrap;gap:16px 24px;align-items:flex-end;background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:20px 24px;margin:28px 0 12px}.result-line{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px;font-family:var(--f-mono);font-size:14px;color:var(--muted);padding:8px 0 20px}@media(max-width:640px){.page-title{font-size:32px}}.archive-folder{margin-block:var(--space-4)}.archive-folder .ui-folder__tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr))}.archive-search.filter-bar{margin:0 0 var(--space-3);padding:0;border:0;background:transparent;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:var(--space-2);align-items:end}.archive-search__query{grid-column:1;grid-row:1;min-width:0}.archive-search__extra{grid-column:1/-1;grid-row:2;min-width:0}.archive-search__extra summary{font:var(--type-meta);cursor:pointer;min-height:44px;display:flex;align-items:center}.archive-search__extra summary:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.archive-search__filters{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--space-2)}.archive-search .ui-search-submit{grid-row:1;grid-column:2}@media(min-width:1024px){.archive-search.filter-bar{grid-template-columns:minmax(150px,1fr) minmax(0,auto) auto}.archive-search__extra{grid-column:2;grid-row:1}.archive-search__extra summary{display:none}.archive-search__filters{grid-template-columns:100px auto;align-items:end}.archive-search .ui-search-submit{grid-column:3}}.archive-folder .post-card__excerpt{line-height:1.6;background-size:100% 1.6em}.archive-folder .ui-folder__tabs{display:block}.archive-rubrics__tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr));gap:var(--space-1)}.archive-rubrics summary{cursor:pointer;min-height:44px;padding:var(--space-3);font:var(--type-meta);color:var(--ink)}.archive-rubrics summary:focus-visible,#archive-results:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}#archive-results{scroll-margin-block-start:var(--space-5)}.result-line{margin:0}@media(min-width:641px){.archive-rubrics summary{display:none}}@media(min-width:1024px){.archive-search.filter-bar{align-items:start}.archive-search__filters{align-items:start;grid-template-columns:minmax(150px,185px) auto}.archive-search .ui-search-submit{margin-top:calc(var(--space-2) + var(--text-xs) * 1.5)}}@media(max-width:640px){.archive-rubrics__tabs .ui-folder-tab{padding-inline:var(--space-2)}.result-line{padding-block:var(--space-2) var(--space-3)}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"}],"routeData":{"route":"/archive","isIndex":true,"type":"page","pattern":"^\\/archive\\/?$","segments":[[{"content":"archive","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/archive/index.astro","pathname":"/archive","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\na:hover{color:inherit}.dossier{display:flex;gap:32px;align-items:flex-start;flex-wrap:wrap;background:var(--surface);border:1px solid var(--line);border-left:14px solid var(--kraft);border-radius:6px;padding:32px 36px;margin:28px 0 40px}.dossier__mono{width:96px;height:96px;border:4px double var(--stamp);color:var(--stamp);border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:var(--f-sign);font-size:32px;transform:rotate(-6deg);animation:stamp-hit var(--m-stamp) var(--ease-out) both}.dossier__name{font-family:var(--f-body);font-weight:700;font-size:40px;line-height:1.15;margin:6px 0 18px}.form{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));border:1px solid var(--line);max-width:720px}.form__cell{border:1px solid var(--line);padding:10px 14px;margin:-1px 0 0 -1px}.form__label{display:block;font-family:var(--f-mono);font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em;margin-bottom:4px}.form__value{font-family:var(--f-mono);font-size:15px;margin:0}@media(max-width:640px){.dossier{padding:22px 20px;gap:18px}.dossier__name{font-size:28px}.dossier__mono{width:72px;height:72px;font-size:24px}}@media(prefers-reduced-motion:reduce){.dossier__mono{animation:none}}\n"},{"type":"external","src":"_astro/profile.D1XwoDXC.css"}],"routeData":{"route":"/authors/[slug]","isIndex":false,"type":"page","pattern":"^\\/authors\\/([^/]+?)\\/?$","segments":[[{"content":"authors","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/authors/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":"a:hover{color:inherit}.author-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:var(--space-5)}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 6px}.page-lead{font-size:18px;line-height:1.6;color:var(--muted);max-width:60ch;margin:0 0 32px}.letters{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 28px}.letters__btn{font-family:var(--f-mono);font-size:15px;min-width:44px;min-height:44px;border:1px solid var(--line);background:var(--surface);color:var(--ink);cursor:pointer}.letters__btn--active{border-color:var(--ink);background:var(--ink);color:var(--bg)}.letters__btn:disabled{color:var(--line);cursor:default}.author-card{position:relative;display:flex;gap:18px;align-items:flex-start;text-decoration:none;background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:22px 24px;transition:transform var(--m150) var(--ease-out),box-shadow var(--m150) var(--ease-out);animation:card-in var(--m200) var(--ease-out) both;animation-delay:calc(var(--i,0) * 30ms)}.author-card:hover{transform:translateY(-2px) rotate(-.6deg);box-shadow:0 6px 18px #00000014}.author-card:hover .author-card__name{color:var(--accent)}.author-card__mono{flex:0 0 auto;width:56px;height:56px;border:3px double var(--stamp);color:var(--stamp);border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:var(--f-sign);font-size:20px;letter-spacing:.06em;transform:rotate(-6deg)}.author-card__name{font-family:var(--f-body);font-weight:700;font-size:21px;margin:2px 0 6px;transition:color var(--m150) var(--ease-out)}.author-card__meta{font-family:var(--f-mono);font-size:13px;color:var(--muted);line-height:1.6}@media(max-width:640px){.page-title{font-size:32px}}@media(prefers-reduced-motion:reduce){.author-card{animation:none}.author-card:hover{transform:none}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/profile.D1XwoDXC.css"}],"routeData":{"route":"/authors","isIndex":true,"type":"page","pattern":"^\\/authors\\/?$","segments":[[{"content":"authors","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/authors/index.astro","pathname":"/authors","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"}],"routeData":{"route":"/cabinet/admin","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/admin\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"admin","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/admin.astro","pathname":"/cabinet/admin","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"}],"routeData":{"route":"/cabinet/appeals","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/appeals\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"appeals","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/appeals.astro","pathname":"/cabinet/appeals","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-select-field select{max-width:100%}\n.ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/media.DjBq2FYL.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".edit-diff[data-astro-cid-gbpv5int]{min-width:0;overflow-wrap:anywhere;margin-block:1rem}.edit-diff[data-astro-cid-gbpv5int] h3[data-astro-cid-gbpv5int]{margin-top:1.2rem}.edit-diff__field[data-astro-cid-gbpv5int]{border-bottom:1px solid currentColor;padding:.5rem 0}.edit-diff__field[data-astro-cid-gbpv5int] dt[data-astro-cid-gbpv5int]{font-weight:700}.edit-diff__field[data-astro-cid-gbpv5int] dd[data-astro-cid-gbpv5int]{margin:0}.edit-diff__change[data-astro-cid-gbpv5int]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;margin:.6rem 0}.edit-diff__change[data-astro-cid-gbpv5int]>div[data-astro-cid-gbpv5int]{border:1px solid currentColor;padding:.6rem;min-width:0}.edit-diff__change[data-astro-cid-gbpv5int] strong[data-astro-cid-gbpv5int],.edit-diff__change[data-astro-cid-gbpv5int] del[data-astro-cid-gbpv5int],.edit-diff__change[data-astro-cid-gbpv5int] ins[data-astro-cid-gbpv5int]{display:block;white-space:pre-wrap}.edit-diff[data-astro-cid-gbpv5int] del[data-astro-cid-gbpv5int]{background:#b23a2e20;text-decoration:line-through}.edit-diff[data-astro-cid-gbpv5int] ins[data-astro-cid-gbpv5int]{background:#27824a20;text-decoration:none}.edit-diff__same[data-astro-cid-gbpv5int]{white-space:pre-wrap;opacity:.8}.edit-diff__media[data-astro-cid-gbpv5int]{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:.6rem}.edit-diff__media[data-astro-cid-gbpv5int] figure[data-astro-cid-gbpv5int]{margin:0;min-width:0}.edit-diff__media[data-astro-cid-gbpv5int] img[data-astro-cid-gbpv5int]{width:100%;max-height:140px;object-fit:contain}@media(max-width:600px){.edit-diff__change[data-astro-cid-gbpv5int]{grid-template-columns:1fr}}\n.article-edit-actions[data-astro-cid-ks4hhu5i]{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;margin-block:.5rem;min-width:0}.article-edit-actions[data-astro-cid-ks4hhu5i] p[data-astro-cid-ks4hhu5i]{margin:0;overflow-wrap:anywhere}.article-edit-actions[data-astro-cid-ks4hhu5i] button[data-astro-cid-ks4hhu5i]{white-space:normal;overflow-wrap:normal;word-break:normal;max-width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i]{display:flex;flex-direction:column;align-items:flex-start;gap:0;margin:0;width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i] p[data-astro-cid-ks4hhu5i],.article-edit-actions--compact[data-astro-cid-ks4hhu5i] span[data-astro-cid-ks4hhu5i]{max-width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i] [data-astro-cid-ks4hhu5i][data-edit-status]:empty{display:none}\n"}],"routeData":{"route":"/cabinet/articles/[id]","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/articles\\/([^/]+?)\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"articles","dynamic":false,"spread":false}],[{"content":"id","dynamic":true,"spread":false}]],"params":["id"],"component":"src/pages/cabinet/articles/[id].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-select-field select{max-width:100%}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"}],"routeData":{"route":"/cabinet/audit","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/audit\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"audit","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/audit.astro","pathname":"/cabinet/audit","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.group-posts__heading{font:600 18px/1.3 var(--f-body);margin:0 0 12px;display:flex;align-items:baseline;gap:10px}.group-posts__count{font:13px/1 var(--f-mono);color:var(--muted)}.group-posts__link{display:grid;gap:14px;max-width:640px}.group-posts__actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.group-posts__list{list-style:none;margin:14px 0 0;padding:0;display:grid}.group-posts__item{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 0;border-top:1px solid var(--line);min-width:0}.group-posts__text{min-width:0}.group-posts__title{overflow-wrap:anywhere}.group-posts__meta{margin:4px 0 0;font:13px/1.5 var(--f-mono);color:var(--muted);overflow-wrap:anywhere}.group-posts__buttons{display:flex;gap:8px;flex:none}@media(max-width:640px){.group-posts__item{flex-direction:column;align-items:stretch}.group-posts__buttons .ui-button{flex:1}.group-posts__actions .ui-button{width:100%}}.group-posts__bulk{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 16px;padding:14px 18px;border:1px solid var(--line);border-left:4px solid var(--signal);border-radius:6px;background:var(--surface)}.group-posts__bulk p{margin:0}.group-posts__bulk[hidden],.group-posts__group[hidden],.group-posts__buttons .ui-button[hidden]{display:none}@media(max-width:640px){.group-posts__bulk .ui-button{width:100%}}\n"}],"routeData":{"route":"/cabinet/group-posts","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/group-posts\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"group-posts","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/group-posts.astro","pathname":"/cabinet/group-posts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-segmented{border:0;padding:0;margin:0;min-width:0}.ui-segmented__legend{font:var(--type-meta);padding:0;margin-bottom:var(--space-2)}.ui-segmented__options{display:flex;flex-wrap:wrap;gap:var(--space-1)}.ui-segmented__option{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);color:var(--ink);background:var(--surface);font:var(--type-meta);text-decoration:none;cursor:pointer}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{border-color:var(--ink);font-weight:700}.ui-segmented__option:focus-within,.ui-segmented__option:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-segmented__option input{accent-color:var(--ink)}.ui-segmented--stacked .ui-segmented__options{display:grid}.ui-segmented--stacked .ui-segmented__option{justify-content:flex-start;text-align:left;overflow-wrap:break-word}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{background:var(--ink);color:var(--bg)}.ui-segmented__option input{flex:none}.ui-segmented__option:has(:checked) input{accent-color:var(--bg)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"},{"type":"external","src":"_astro/import.BqmPSjb0.css"}],"routeData":{"route":"/cabinet/import","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/import\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"import","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/import.astro","pathname":"/cabinet/import","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.inbox-item__preview[data-astro-cid-yad344sa]{color:var(--muted);font-size:13px;overflow-wrap:anywhere}.inbox-dot[data-astro-cid-yad344sa]{color:var(--accent);margin-inline-end:6px;font-size:10px;vertical-align:2px}.inbox-unread[data-astro-cid-yad344sa]{color:var(--accent)}.inbox-body[data-astro-cid-yad344sa]{white-space:pre-wrap;overflow-wrap:anywhere}.inbox-contact[data-astro-cid-yad344sa]{overflow-wrap:anywhere}\n"}],"routeData":{"route":"/cabinet/inbox","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/inbox\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"inbox","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/inbox.astro","pathname":"/cabinet/inbox","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/media.DjBq2FYL.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".edit-diff[data-astro-cid-gbpv5int]{min-width:0;overflow-wrap:anywhere;margin-block:1rem}.edit-diff[data-astro-cid-gbpv5int] h3[data-astro-cid-gbpv5int]{margin-top:1.2rem}.edit-diff__field[data-astro-cid-gbpv5int]{border-bottom:1px solid currentColor;padding:.5rem 0}.edit-diff__field[data-astro-cid-gbpv5int] dt[data-astro-cid-gbpv5int]{font-weight:700}.edit-diff__field[data-astro-cid-gbpv5int] dd[data-astro-cid-gbpv5int]{margin:0}.edit-diff__change[data-astro-cid-gbpv5int]{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;margin:.6rem 0}.edit-diff__change[data-astro-cid-gbpv5int]>div[data-astro-cid-gbpv5int]{border:1px solid currentColor;padding:.6rem;min-width:0}.edit-diff__change[data-astro-cid-gbpv5int] strong[data-astro-cid-gbpv5int],.edit-diff__change[data-astro-cid-gbpv5int] del[data-astro-cid-gbpv5int],.edit-diff__change[data-astro-cid-gbpv5int] ins[data-astro-cid-gbpv5int]{display:block;white-space:pre-wrap}.edit-diff[data-astro-cid-gbpv5int] del[data-astro-cid-gbpv5int]{background:#b23a2e20;text-decoration:line-through}.edit-diff[data-astro-cid-gbpv5int] ins[data-astro-cid-gbpv5int]{background:#27824a20;text-decoration:none}.edit-diff__same[data-astro-cid-gbpv5int]{white-space:pre-wrap;opacity:.8}.edit-diff__media[data-astro-cid-gbpv5int]{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:.6rem}.edit-diff__media[data-astro-cid-gbpv5int] figure[data-astro-cid-gbpv5int]{margin:0;min-width:0}.edit-diff__media[data-astro-cid-gbpv5int] img[data-astro-cid-gbpv5int]{width:100%;max-height:140px;object-fit:contain}@media(max-width:600px){.edit-diff__change[data-astro-cid-gbpv5int]{grid-template-columns:1fr}}\n"}],"routeData":{"route":"/cabinet/moderation","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/moderation\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"moderation","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/moderation.astro","pathname":"/cabinet/moderation","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-editor-toolbar{position:static;display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-3);padding:var(--space-4);border-top:1px solid var(--line);background:var(--surface)}@media(max-width:640px){.ui-editor-toolbar .ui-button{flex:1 1 auto}}\n.ui-segmented{border:0;padding:0;margin:0;min-width:0}.ui-segmented__legend{font:var(--type-meta);padding:0;margin-bottom:var(--space-2)}.ui-segmented__options{display:flex;flex-wrap:wrap;gap:var(--space-1)}.ui-segmented__option{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);color:var(--ink);background:var(--surface);font:var(--type-meta);text-decoration:none;cursor:pointer}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{border-color:var(--ink);font-weight:700}.ui-segmented__option:focus-within,.ui-segmented__option:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-segmented__option input{accent-color:var(--ink)}.ui-segmented--stacked .ui-segmented__options{display:grid}.ui-segmented--stacked .ui-segmented__option{justify-content:flex-start;text-align:left;overflow-wrap:break-word}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{background:var(--ink);color:var(--bg)}.ui-segmented__option input{flex:none}.ui-segmented__option:has(:checked) input{accent-color:var(--bg)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-select-field select{max-width:100%}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/media.DjBq2FYL.css"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.article-edit-actions[data-astro-cid-ks4hhu5i]{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;margin-block:.5rem;min-width:0}.article-edit-actions[data-astro-cid-ks4hhu5i] p[data-astro-cid-ks4hhu5i]{margin:0;overflow-wrap:anywhere}.article-edit-actions[data-astro-cid-ks4hhu5i] button[data-astro-cid-ks4hhu5i]{white-space:normal;overflow-wrap:normal;word-break:normal;max-width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i]{display:flex;flex-direction:column;align-items:flex-start;gap:0;margin:0;width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i] p[data-astro-cid-ks4hhu5i],.article-edit-actions--compact[data-astro-cid-ks4hhu5i] span[data-astro-cid-ks4hhu5i]{max-width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i] [data-astro-cid-ks4hhu5i][data-edit-status]:empty{display:none}\n"}],"routeData":{"route":"/cabinet/new","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/new\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"new","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/new.astro","pathname":"/cabinet/new","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-editor-toolbar{position:static;display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-3);padding:var(--space-4);border-top:1px solid var(--line);background:var(--surface)}@media(max-width:640px){.ui-editor-toolbar .ui-button{flex:1 1 auto}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.page-editor-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px}.page-preview{overflow-wrap:anywhere;min-width:0}.page-preview .clause,.page-preview p,[data-page-history] p{overflow-wrap:anywhere}.page-preview .clause__num,[data-page-history] .clause__num{color:var(--accent);font-family:var(--f-mono)}.page-preview .clause__title,[data-page-history] .clause__title{font-family:var(--f-sign);font-size:20px}[data-page-history] details{border-bottom:1px solid var(--line);padding:12px 0;overflow-wrap:anywhere}[data-page-history] summary{cursor:pointer;min-height:44px}[data-page-history] a,.page-preview a{color:var(--accent)}@media(max-width:900px){.page-editor-grid{grid-template-columns:1fr}}\n"}],"routeData":{"route":"/cabinet/pages/[slug]","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/pages\\/([^/]+?)\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"pages","dynamic":false,"spread":false}],[{"content":"slug","dynamic":true,"spread":false}]],"params":["slug"],"component":"src/pages/cabinet/pages/[slug].astro","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"}],"routeData":{"route":"/cabinet/pages","isIndex":true,"type":"page","pattern":"^\\/cabinet\\/pages\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"pages","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/pages/index.astro","pathname":"/cabinet/pages","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-editor-toolbar{position:static;display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-3);padding:var(--space-4);border-top:1px solid var(--line);background:var(--surface)}@media(max-width:640px){.ui-editor-toolbar .ui-button{flex:1 1 auto}}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n.ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"external","src":"_astro/profile.D1XwoDXC.css"}],"routeData":{"route":"/cabinet/profile","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/profile\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"profile","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/profile.astro","pathname":"/cabinet/profile","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"}],"routeData":{"route":"/cabinet/removals","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/removals\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"removals","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/removals.astro","pathname":"/cabinet/removals","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.tech-grid[data-astro-cid-4pjoj3bo]{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:var(--space-4)}.tech-refresh[data-astro-cid-4pjoj3bo]{grid-column:1/-1;display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-2);margin:0;color:var(--muted);font:var(--type-meta);align-items:center}.tech-panel[data-astro-cid-4pjoj3bo]{background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:var(--space-4);min-width:0;overflow-wrap:anywhere}.tech-overview[data-astro-cid-4pjoj3bo]{grid-column:1/-1}.tech-overview__values[data-astro-cid-4pjoj3bo]{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--space-3);margin:0}.tech-overview__values[data-astro-cid-4pjoj3bo] div[data-astro-cid-4pjoj3bo]{min-width:0;border-inline-start:2px solid var(--line);padding-inline-start:var(--space-2)}.tech-overview__values[data-astro-cid-4pjoj3bo] dt[data-astro-cid-4pjoj3bo]{font:var(--type-meta)}.tech-overview__values[data-astro-cid-4pjoj3bo] dd[data-astro-cid-4pjoj3bo]{margin:var(--space-1) 0 0;font:var(--type-section);font-variant-numeric:tabular-nums}@media(max-width:767px){.tech-overview__values[data-astro-cid-4pjoj3bo]{grid-template-columns:repeat(2,minmax(0,1fr))}}.tech-panel[data-astro-cid-4pjoj3bo] h2[data-astro-cid-4pjoj3bo],.tech-counts[data-astro-cid-4pjoj3bo] summary[data-astro-cid-4pjoj3bo]{font:var(--type-section);margin:0 0 var(--space-3)}.tech-values[data-astro-cid-4pjoj3bo]{display:grid;gap:var(--space-2);margin:0}.tech-values[data-astro-cid-4pjoj3bo] div[data-astro-cid-4pjoj3bo]{display:grid;gap:var(--space-1);grid-template-columns:minmax(0,1fr) minmax(0,1fr);border-bottom:1px solid var(--line);padding-block:var(--space-2);align-items:baseline}.tech-values[data-astro-cid-4pjoj3bo] dt[data-astro-cid-4pjoj3bo]{font:var(--type-meta);color:var(--muted)}.tech-values[data-astro-cid-4pjoj3bo] dd[data-astro-cid-4pjoj3bo]{margin:0;text-align:end;font-variant-numeric:tabular-nums}.tech-counts[data-astro-cid-4pjoj3bo]{grid-column:1/-1}.tech-counts[data-astro-cid-4pjoj3bo] summary[data-astro-cid-4pjoj3bo]{margin:0;cursor:pointer;min-height:44px;align-content:center}.tech-table-list[data-astro-cid-4pjoj3bo]{grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:var(--space-2) var(--space-5)}.tech-table-list[data-astro-cid-4pjoj3bo] div[data-astro-cid-4pjoj3bo]{grid-template-columns:minmax(0,1fr) auto}.tech-note[data-astro-cid-4pjoj3bo]{font:var(--type-meta);color:var(--muted);margin:var(--space-3) 0 var(--space-2)}.tech-links[data-astro-cid-4pjoj3bo]{display:flex;flex-wrap:wrap;gap:var(--space-2) var(--space-3);margin-top:var(--space-2)}.tech-errors[data-astro-cid-4pjoj3bo]{list-style:none;margin:var(--space-3) 0 0;padding:0;display:grid;gap:var(--space-2)}.tech-errors[data-astro-cid-4pjoj3bo] li[data-astro-cid-4pjoj3bo]{border-bottom:1px solid var(--line);padding-block:var(--space-2);display:grid;gap:var(--space-1)}.tech-errors__head[data-astro-cid-4pjoj3bo]{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-2);font:var(--type-meta);color:var(--muted)}.tech-errors__what[data-astro-cid-4pjoj3bo]{overflow-wrap:anywhere}.tech-meter[data-astro-cid-4pjoj3bo]{display:block;font:var(--type-meta);color:var(--muted);margin-top:var(--space-3)}.tech-meter[data-astro-cid-4pjoj3bo] meter[data-astro-cid-4pjoj3bo]{display:block;width:100%;margin-top:var(--space-1)}\n"}],"routeData":{"route":"/cabinet/tech","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/tech\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"tech","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/tech.astro","pathname":"/cabinet/tech","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-segmented{border:0;padding:0;margin:0;min-width:0}.ui-segmented__legend{font:var(--type-meta);padding:0;margin-bottom:var(--space-2)}.ui-segmented__options{display:flex;flex-wrap:wrap;gap:var(--space-1)}.ui-segmented__option{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);color:var(--ink);background:var(--surface);font:var(--type-meta);text-decoration:none;cursor:pointer}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{border-color:var(--ink);font-weight:700}.ui-segmented__option:focus-within,.ui-segmented__option:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-segmented__option input{accent-color:var(--ink)}.ui-segmented--stacked .ui-segmented__options{display:grid}.ui-segmented--stacked .ui-segmented__option{justify-content:flex-start;text-align:left;overflow-wrap:break-word}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{background:var(--ink);color:var(--bg)}.ui-segmented__option input{flex:none}.ui-segmented__option:has(:checked) input{accent-color:var(--bg)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.cabinet-user-list[data-astro-cid-p5cq6ffq] [data-astro-cid-p5cq6ffq][data-user-results][hidden]{display:none}@media(max-width:767px){.cabinet-user-list[data-astro-cid-p5cq6ffq] td[data-astro-cid-p5cq6ffq][data-label=Действия]{grid-template-columns:minmax(0,1fr)}.cabinet-user-list[data-astro-cid-p5cq6ffq] .cabinet-user-actions[data-astro-cid-p5cq6ffq]{min-width:0}}.user-presence-recent[data-astro-cid-p5cq6ffq]:before{content:\"\";display:inline-block;inline-size:.55em;block-size:.55em;margin-inline-end:.4em;border-radius:50%;background:var(--presence-indicator, #42734e)}\n"}],"routeData":{"route":"/cabinet/users","isIndex":false,"type":"page","pattern":"^\\/cabinet\\/users\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}],[{"content":"users","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/users.astro","pathname":"/cabinet/users","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-folder-tab{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-bottom:0;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--kraft) 25%,var(--surface));color:var(--ink);font:var(--type-meta);text-decoration:none;text-align:center;overflow-wrap:anywhere}.ui-folder-tab--active{background:var(--surface);position:relative;z-index:1;box-shadow:0 1px 0 var(--surface);font-weight:700}.ui-folder-tab:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-folder__tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:var(--space-1);border-bottom:1px solid var(--control-border)}.ui-folder__sheet{padding:var(--space-4);border:1px solid var(--line);border-top:0;background:var(--surface)}.ui-folder{min-width:0}.ui-folder__tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr));align-items:stretch}@media(max-width:640px){.ui-folder__sheet{padding:var(--space-3)}}\n.article-edit-actions[data-astro-cid-ks4hhu5i]{display:flex;flex-wrap:wrap;align-items:center;gap:.6rem;margin-block:.5rem;min-width:0}.article-edit-actions[data-astro-cid-ks4hhu5i] p[data-astro-cid-ks4hhu5i]{margin:0;overflow-wrap:anywhere}.article-edit-actions[data-astro-cid-ks4hhu5i] button[data-astro-cid-ks4hhu5i]{white-space:normal;overflow-wrap:normal;word-break:normal;max-width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i]{display:flex;flex-direction:column;align-items:flex-start;gap:0;margin:0;width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i] p[data-astro-cid-ks4hhu5i],.article-edit-actions--compact[data-astro-cid-ks4hhu5i] span[data-astro-cid-ks4hhu5i]{max-width:100%}.article-edit-actions--compact[data-astro-cid-ks4hhu5i] [data-astro-cid-ks4hhu5i][data-edit-status]:empty{display:none}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n"},{"type":"external","src":"_astro/CabinetLayout.d1itq6k3.css"},{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"}],"routeData":{"route":"/cabinet","isIndex":true,"type":"page","pattern":"^\\/cabinet\\/?$","segments":[[{"content":"cabinet","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/cabinet/index.astro","pathname":"/cabinet","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"inline","content":"a:hover{color:inherit}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 28px}.memo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:40px;align-items:start}.clause{margin:0 0 30px}.clause__num{font-family:var(--f-mono);font-size:13px;color:var(--accent)}.clause__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:22px;margin:4px 0 10px}.clause p{font-size:18px;line-height:1.65;margin:0 0 10px;max-width:62ch}.request{background:var(--surface);border:1px solid var(--line);border-top:6px solid var(--stamp);border-radius:6px;padding:28px 30px}.request__head{display:flex;justify-content:space-between;gap:12px;font-family:var(--f-mono);font-size:12px;color:var(--muted);border-bottom:2px solid var(--accent);padding-bottom:10px;margin-bottom:18px}.request__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-size:22px;font-weight:500;margin:0 0 18px}.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}.field__label{font-family:var(--f-mono);font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.field__control{font-family:var(--f-mono);font-size:15px;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);padding:10px 2px;min-height:44px;box-sizing:border-box}textarea.field__control{min-height:88px;resize:vertical}.request__btn{--button-bg:var(--request-bg);--button-fg:var(--request-ink);--button-border:var(--request-bg)}.request__note{font-family:var(--f-mono);font-size:12px;color:var(--muted);margin-top:14px;line-height:1.5}@media(max-width:640px){.page-title{font-size:32px}.request{padding:22px 20px}}.about-edit{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;margin:0 0 20px;text-decoration:none;animation:none}[data-about-body]{overflow-wrap:anywhere}[data-about-body] a{color:var(--accent)}\n.form-controls[data-astro-cid-uw5kdbxl]{border:0;margin:0;padding:0;min-inline-size:0;display:grid;gap:14px}[data-astro-cid-uw5kdbxl][data-contact-done]{border-top:1px solid var(--line);margin-block-start:20px}[data-astro-cid-uw5kdbxl][data-contact-done][hidden]{display:none}\n"}],"routeData":{"route":"/contact","isIndex":false,"type":"page","pattern":"^\\/contact\\/?$","segments":[[{"content":"contact","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/contact.astro","pathname":"/contact","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"inline","content":".ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n.ui-folder-tab{box-sizing:border-box;display:flex;align-items:center;justify-content:center;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-bottom:0;border-radius:6px 6px 0 0;background:color-mix(in srgb,var(--kraft) 25%,var(--surface));color:var(--ink);font:var(--type-meta);text-decoration:none;text-align:center;overflow-wrap:anywhere}.ui-folder-tab--active{background:var(--surface);position:relative;z-index:1;box-shadow:0 1px 0 var(--surface);font-weight:700}.ui-folder-tab:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-folder__tabs{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,120px),1fr));gap:var(--space-1);border-bottom:1px solid var(--control-border)}.ui-folder__sheet{padding:var(--space-4);border:1px solid var(--line);border-top:0;background:var(--surface)}.ui-folder{min-width:0}.ui-folder__tabs{grid-template-columns:repeat(auto-fit,minmax(min(100%,104px),1fr));align-items:stretch}@media(max-width:640px){.ui-folder__sheet{padding:var(--space-3)}}\n.ui-segmented{border:0;padding:0;margin:0;min-width:0}.ui-segmented__legend{font:var(--type-meta);padding:0;margin-bottom:var(--space-2)}.ui-segmented__options{display:flex;flex-wrap:wrap;gap:var(--space-1)}.ui-segmented__option{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);color:var(--ink);background:var(--surface);font:var(--type-meta);text-decoration:none;cursor:pointer}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{border-color:var(--ink);font-weight:700}.ui-segmented__option:focus-within,.ui-segmented__option:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-segmented__option input{accent-color:var(--ink)}.ui-segmented--stacked .ui-segmented__options{display:grid}.ui-segmented--stacked .ui-segmented__option{justify-content:flex-start;text-align:left;overflow-wrap:break-word}.ui-segmented__option:has(:checked),.ui-segmented__option[aria-current=page]{background:var(--ink);color:var(--bg)}.ui-segmented__option input{flex:none}.ui-segmented__option:has(:checked) input{accent-color:var(--bg)}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-state{padding:var(--space-5);border:1px solid var(--line);background:var(--surface)}.ui-empty{text-align:center}.ui-state__title{font:var(--type-section);margin:0 0 var(--space-3)}.ui-state p{font:var(--type-body);margin:0}.ui-state p+*{margin-block-start:var(--space-3)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n.ui-editor-toolbar{position:static;display:flex;flex-wrap:wrap;align-items:center;gap:var(--space-3);padding:var(--space-4);border-top:1px solid var(--line);background:var(--surface)}@media(max-width:640px){.ui-editor-toolbar .ui-button{flex:1 1 auto}}\n.component-showcase[data-astro-cid-djddrerc]{display:grid;gap:24px;padding-block:32px}.component-showcase__row[data-astro-cid-djddrerc]{display:flex;flex-wrap:wrap;gap:12px;margin-block:16px}.component-showcase__fields[data-astro-cid-djddrerc]{display:grid;gap:16px;max-width:640px}\n.ui-select-field select{max-width:100%}\n"}],"routeData":{"route":"/dev/components","isIndex":false,"type":"page","pattern":"^\\/dev\\/components\\/?$","segments":[[{"content":"dev","dynamic":false,"spread":false}],[{"content":"components","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/dev/components.astro","pathname":"/dev/components","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n.ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"}],"routeData":{"route":"/login","isIndex":false,"type":"page","pattern":"^\\/login\\/?$","segments":[[{"content":"login","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/login.astro","pathname":"/login","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/media/[hash].webp","isIndex":false,"type":"endpoint","pattern":"^\\/media\\/([^/]+?)\\.webp\\/?$","segments":[[{"content":"media","dynamic":false,"spread":false}],[{"content":"hash","dynamic":true,"spread":false},{"content":".webp","dynamic":false,"spread":false}]],"params":["hash"],"component":"src/pages/media/[hash].webp.ts","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-form-status{font:var(--type-meta);color:var(--form-status-fg,var(--ink));margin:0;overflow-wrap:anywhere}.ui-form-status[role=alert]{color:var(--form-alert-fg,var(--accent))}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-text-link{color:var(--text-link-fg,var(--ink));text-decoration:none;text-underline-offset:3px}.ui-text-link:hover,.ui-text-link:focus-visible{text-decoration:none;color:var(--accent)}.ui-text-link:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}@media(max-width:767px){.ui-text-link--target{display:inline-flex;align-items:center;min-height:44px;max-width:100%;overflow-wrap:anywhere}}\n.ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n"},{"type":"external","src":"_astro/account.S15eYHr9.css"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"inline","content":".registration-controls[data-astro-cid-qraosrxq]{border:0;margin:0;padding:0;min-inline-size:0}\n"}],"routeData":{"route":"/register","isIndex":false,"type":"page","pattern":"^\\/register\\/?$","segments":[[{"content":"register","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/register.astro","pathname":"/register","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\na:hover{color:inherit}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 28px}.memo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:40px;align-items:start}.clause{margin:0 0 30px}.clause__num{font-family:var(--f-mono);font-size:13px;color:var(--accent)}.clause__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:22px;margin:4px 0 10px}.clause p{font-size:18px;line-height:1.65;margin:0 0 10px;max-width:62ch}.request{background:var(--surface);border:1px solid var(--line);border-top:6px solid var(--stamp);border-radius:6px;padding:28px 30px}.request__head{display:flex;justify-content:space-between;gap:12px;font-family:var(--f-mono);font-size:12px;color:var(--muted);border-bottom:2px solid var(--accent);padding-bottom:10px;margin-bottom:18px}.request__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-size:22px;font-weight:500;margin:0 0 18px}.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}.field__label{font-family:var(--f-mono);font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.field__control{font-family:var(--f-mono);font-size:15px;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);padding:10px 2px;min-height:44px;box-sizing:border-box}textarea.field__control{min-height:88px;resize:vertical}.request__btn{--button-bg:var(--request-bg);--button-fg:var(--request-ink);--button-border:var(--request-bg)}.request__note{font-family:var(--f-mono);font-size:12px;color:var(--muted);margin-top:14px;line-height:1.5}@media(max-width:640px){.page-title{font-size:32px}.request{padding:22px 20px}}.about-edit{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;margin:0 0 20px;text-decoration:none;animation:none}[data-about-body]{overflow-wrap:anywhere}[data-about-body] a{color:var(--accent)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"inline","content":".ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n.form-controls[data-astro-cid-mxfbjkc4]{border:0;margin:0;padding:0;min-inline-size:0}[data-astro-cid-mxfbjkc4][data-claim-appeal]{border-top:1px solid var(--line);padding-block-start:12px}\n"}],"routeData":{"route":"/removal/appeal","isIndex":false,"type":"page","pattern":"^\\/removal\\/appeal\\/?$","segments":[[{"content":"removal","dynamic":false,"spread":false}],[{"content":"appeal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/removal/appeal.astro","pathname":"/removal/appeal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.ui-field-hint{margin:0;color:var(--field-hint-fg,var(--muted));font:var(--type-meta)}\n.ui-field-error{margin:0;color:var(--field-error-fg,var(--accent));font:var(--type-meta)}\n.ui-field{display:grid;gap:var(--space-2);min-width:0}.ui-field__label{font:var(--type-meta);color:var(--ink)}.ui-field__control{box-sizing:border-box;min-width:0;width:100%;min-height:44px;padding:var(--space-2) var(--space-3);border:1px solid var(--control-border);border-radius:3px;background:var(--bg);color:var(--ink);font:var(--type-body)}.ui-field__control::placeholder{color:var(--muted);opacity:1}.ui-field__control:focus-visible{outline:2px solid var(--color-focus);outline-offset:2px}.ui-field__control[aria-invalid=true]{border-color:var(--accent)}textarea.ui-field__control{resize:vertical;min-height:160px}\n"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"},{"type":"inline","content":"a:hover{color:inherit}.page-title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:44px;margin:10px 0 28px}.memo{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:40px;align-items:start}.clause{margin:0 0 30px}.clause__num{font-family:var(--f-mono);font-size:13px;color:var(--accent)}.clause__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-weight:500;font-size:22px;margin:4px 0 10px}.clause p{font-size:18px;line-height:1.65;margin:0 0 10px;max-width:62ch}.request{background:var(--surface);border:1px solid var(--line);border-top:6px solid var(--stamp);border-radius:6px;padding:28px 30px}.request__head{display:flex;justify-content:space-between;gap:12px;font-family:var(--f-mono);font-size:12px;color:var(--muted);border-bottom:2px solid var(--accent);padding-bottom:10px;margin-bottom:18px}.request__title{font-family:var(--f-sign);text-transform:uppercase;letter-spacing:.08em;font-size:22px;font-weight:500;margin:0 0 18px}.field{display:flex;flex-direction:column;gap:6px;margin-bottom:16px}.field__label{font-family:var(--f-mono);font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.field__control{font-family:var(--f-mono);font-size:15px;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);padding:10px 2px;min-height:44px;box-sizing:border-box}textarea.field__control{min-height:88px;resize:vertical}.request__btn{--button-bg:var(--request-bg);--button-fg:var(--request-ink);--button-border:var(--request-bg)}.request__note{font-family:var(--f-mono);font-size:12px;color:var(--muted);margin-top:14px;line-height:1.5}@media(max-width:640px){.page-title{font-size:32px}.request{padding:22px 20px}}.about-edit{min-height:44px;box-sizing:border-box;display:inline-flex;align-items:center;margin:0 0 20px;text-decoration:none;animation:none}[data-about-body]{overflow-wrap:anywhere}[data-about-body] a{color:var(--accent)}\n.request-paths[data-astro-cid-m4ecwycu]{display:flex;flex-wrap:wrap;gap:12px}.request-paths__hint[data-astro-cid-m4ecwycu]{margin-block:12px 26px}.form-controls[data-astro-cid-m4ecwycu]{border:0;margin:0;padding:0;min-inline-size:0}[data-astro-cid-m4ecwycu][data-removal-receipt]{border-top:1px solid var(--line);margin-block-start:20px}.receipt-values[data-astro-cid-m4ecwycu]{display:grid;gap:12px}.receipt-values[data-astro-cid-m4ecwycu] dd[data-astro-cid-m4ecwycu]{margin:4px 0 8px;overflow-wrap:anywhere}\n"}],"routeData":{"route":"/removal","isIndex":false,"type":"page","pattern":"^\\/removal\\/?$","segments":[[{"content":"removal","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/removal.astro","pathname":"/removal","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/robots.txt","isIndex":false,"type":"endpoint","pattern":"^\\/robots\\.txt$","segments":[[{"content":"robots.txt","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/robots.txt.ts","pathname":"/robots.txt","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[],"routeData":{"route":"/sitemap.xml","isIndex":false,"type":"endpoint","pattern":"^\\/sitemap\\.xml$","segments":[[{"content":"sitemap.xml","dynamic":false,"spread":false}]],"params":[],"component":"src/pages/sitemap.xml.ts","pathname":"/sitemap.xml","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}},{"file":"","links":[],"scripts":[],"styles":[{"type":"inline","content":".ui-button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:var(--space-2);min-height:44px;padding:var(--space-2) var(--space-4);border:1px solid var(--button-border,var(--ink));border-radius:3px;background:var(--button-bg,var(--ink));color:var(--button-fg,var(--bg));font:var(--type-control);letter-spacing:.08em;text-transform:uppercase;text-decoration:none;text-align:center;cursor:pointer;white-space:normal;word-break:normal;overflow-wrap:normal;max-width:100%}.ui-button--sm{min-height:40px;padding:var(--space-1) var(--space-3)}.ui-button--secondary{background:transparent;color:var(--button-border,var(--ink))}.ui-button--ghost{background:transparent;border-color:transparent;color:var(--button-border,var(--ink))}.ui-button--danger{background:var(--accent);color:var(--bg);border-color:var(--accent)}.ui-button:hover:not(:disabled):not([aria-disabled=true]){text-decoration:none;filter:brightness(1.08)}.ui-button:focus-visible{outline:2px solid var(--color-focus);outline-offset:3px}.ui-button:disabled,.ui-button[aria-disabled=true]{opacity:.53;cursor:not-allowed}.ui-button[hidden]{display:none}@media(max-width:767px){.ui-button--sm{min-height:44px}}\n.archive-card-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:var(--space-5)}.post-card{position:relative;display:block;text-decoration:none;background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:20px 24px 36px;background-image:repeating-linear-gradient(to bottom,transparent 0 31px,color-mix(in srgb,var(--line) 70%,transparent) 31px 32px);background-position:0 56px;transition:transform var(--m150) var(--ease-out),box-shadow var(--m150) var(--ease-out);animation:card-in var(--m200) var(--ease-out) both;animation-delay:calc(var(--i,0) * 30ms)}.post-card:after{content:\"\";position:absolute;left:50%;bottom:12px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:var(--bg);box-shadow:inset 0 1px 2px #00000040}.post-card:hover{transform:translateY(-2px) rotate(-.6deg);box-shadow:0 6px 18px #00000014}.post-card:hover .post-card__title{color:var(--accent)}.post-card:focus-visible{outline:3px solid var(--color-focus);outline-offset:3px}.post-card__head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:var(--space-3);font-family:var(--f-mono);font-size:var(--text-xs);color:var(--muted);padding-bottom:10px;border-bottom:2px solid var(--accent);margin-bottom:14px}.post-card__title{font-family:var(--f-body);font-weight:700;font-size:22px;line-height:1.3;margin:0 0 10px;transition:color var(--m150) var(--ease-out)}.post-card__excerpt{font-size:var(--text-md);line-height:1.6;margin:0 0 var(--space-4);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.post-card__photo{position:relative;margin:0 0 14px;aspect-ratio:16/9;overflow:hidden;border-radius:4px;border:1px solid var(--line);background:var(--bg)}.post-card__photo img{display:block;width:100%;height:100%;object-fit:cover}.post-card__photos{position:absolute;right:8px;bottom:8px;padding:4px 8px;border-radius:3px;background:#121614c7;color:#efe6d2;font:600 12px/1 var(--f-mono);letter-spacing:.04em}.post-card__meta{font-family:var(--f-mono);font-size:13px;color:var(--muted);display:flex;gap:var(--space-2);flex-wrap:wrap;align-items:center}@media(prefers-reduced-motion:reduce){.post-card{animation:none}.post-card:hover{transform:none}}.ui-search-submit--terminal{--button-bg:var(--term-ink);--button-border:var(--term-ink);--button-fg:#121614}.ui-search-submit{flex-shrink:0}\n"},{"type":"external","src":"_astro/index.CChXjkR1.css"},{"type":"external","src":"_astro/BaseLayout.DqDftlw6.css"}],"routeData":{"route":"/","isIndex":true,"type":"page","pattern":"^\\/$","segments":[],"params":[],"component":"src/pages/index.astro","pathname":"/","prerender":false,"fallbackRoutes":[],"distURL":[],"origin":"project","_meta":{"trailingSlash":"ignore"}}}],"serverLike":true,"middlewareMode":"classic","site":"https://example.invalid","base":"/","trailingSlash":"ignore","compressHTML":true,"experimentalQueuedRendering":{"enabled":false,"poolSize":0,"contentCache":false},"componentMetadata":[["/home/claude/repo/src/pages/404.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/archive/index.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/archive/r/[slug].astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/admin.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/appeals.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/articles/[id].astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/audit.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/group-posts.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/import.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/inbox.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/index.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/moderation.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/new.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/pages/[slug].astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/pages/index.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/profile.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/removals.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/tech.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/cabinet/users.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/about.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/archive/p/[id].astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/authors/[slug].astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/authors/index.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/contact.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/dev/components.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/index.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/login.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/register.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/removal.astro",{"propagation":"none","containsHead":true}],["/home/claude/repo/src/pages/removal/appeal.astro",{"propagation":"none","containsHead":true}]],"renderers":[],"clientDirectives":[["idle","(()=>{var l=(n,t)=>{let i=async()=>{await(await n())()},e=typeof t.value==\"object\"?t.value:void 0,s={timeout:e==null?void 0:e.timeout};\"requestIdleCallback\"in window?window.requestIdleCallback(i,s):setTimeout(i,s.timeout||200)};(self.Astro||(self.Astro={})).idle=l;window.dispatchEvent(new Event(\"astro:idle\"));})();"],["load","(()=>{var e=async t=>{await(await t())()};(self.Astro||(self.Astro={})).load=e;window.dispatchEvent(new Event(\"astro:load\"));})();"],["media","(()=>{var n=(a,t)=>{let i=async()=>{await(await a())()};if(t.value){let e=matchMedia(t.value);e.matches?i():e.addEventListener(\"change\",i,{once:!0})}};(self.Astro||(self.Astro={})).media=n;window.dispatchEvent(new Event(\"astro:media\"));})();"],["only","(()=>{var e=async t=>{await(await t())()};(self.Astro||(self.Astro={})).only=e;window.dispatchEvent(new Event(\"astro:only\"));})();"],["visible","(()=>{var a=(s,i,o)=>{let r=async()=>{await(await s())()},t=typeof i.value==\"object\"?i.value:void 0,c={rootMargin:t==null?void 0:t.rootMargin},n=new IntersectionObserver(e=>{for(let l of e)if(l.isIntersecting){n.disconnect(),r();break}},c);for(let e of o.children)n.observe(e)};(self.Astro||(self.Astro={})).visible=a;window.dispatchEvent(new Event(\"astro:visible\"));})();"]],"entryModules":{"\u0000virtual:astro:actions/noop-entrypoint":"chunks/noop-entrypoint_BOlrdqWF.mjs","\u0000virtual:astro:middleware":"virtual_astro_middleware.mjs","\u0000virtual:astro:session-driver":"chunks/_virtual_astro_session-driver_DYx9Bb3p.mjs","\u0000virtual:astro:server-island-manifest":"chunks/_virtual_astro_server-island-manifest_CQQ1F5PF.mjs","\u0000virtual:astro:page:src/pages/404@_@astro":"chunks/404_CO-8cP9L.mjs","astro/entrypoints/prerender":"prerender-entry.A-Kh_qKA.mjs","@astrojs/vercel/entrypoint":"entry.mjs","\u0000virtual:astro:page:src/pages/about@_@astro":"chunks/about_BD6D_n9C.mjs","\u0000virtual:astro:page:src/pages/api/admin/articles/[id]/purge@_@ts":"chunks/purge_Di2hHC2G.mjs","\u0000virtual:astro:page:src/pages/api/admin/articles/[id]/restore@_@ts":"chunks/restore_wZRbT-R_.mjs","\u0000virtual:astro:page:src/pages/api/admin/audit@_@ts":"chunks/audit_DeoZrXS_.mjs","\u0000virtual:astro:page:src/pages/api/admin/contact@_@ts":"chunks/contact_C8_Xdqi7.mjs","\u0000virtual:astro:page:src/pages/api/admin/import@_@ts":"chunks/import_BbR80H-K.mjs","\u0000virtual:astro:page:src/pages/api/admin/import-images/[id]@_@ts":"chunks/_id__DTagg9eV.mjs","\u0000virtual:astro:page:src/pages/api/admin/import-images/index@_@ts":"chunks/index_WP8z6iZv.mjs","\u0000virtual:astro:page:src/pages/api/admin/import-publish@_@ts":"chunks/import-publish_Btg6TUQV.mjs","\u0000virtual:astro:page:src/pages/api/admin/overview@_@ts":"chunks/overview_DULLkbGC.mjs","\u0000virtual:astro:page:src/pages/api/admin/users/[id]/role@_@ts":"chunks/role_VUzMFy5Y.mjs","\u0000virtual:astro:page:src/pages/api/admin/users/[id]/status@_@ts":"chunks/status_B6aFto5e.mjs","\u0000virtual:astro:page:src/pages/api/admin/users/index@_@ts":"chunks/index__IKE7yy5.mjs","\u0000virtual:astro:page:src/pages/api/articles/[id]/appeal@_@ts":"chunks/appeal_DTrA4oIt.mjs","\u0000virtual:astro:page:src/pages/api/articles/[id]/edit@_@ts":"chunks/edit_By0FCrjq.mjs","\u0000virtual:astro:page:src/pages/api/articles/[id]/media/[mediaId]@_@ts":"chunks/_mediaId__DPux1_Xn.mjs","\u0000virtual:astro:page:src/pages/api/articles/[id]/media/index@_@ts":"chunks/index_1afgEwKx.mjs","\u0000virtual:astro:page:src/pages/api/articles/[id]/submit@_@ts":"chunks/submit_DkCFBMEQ.mjs","\u0000virtual:astro:page:src/pages/api/articles/[id]@_@ts":"chunks/_id__LpDnBJHw.mjs","\u0000virtual:astro:page:src/pages/api/articles/index@_@ts":"chunks/index_Bets4hwa.mjs","\u0000virtual:astro:page:src/pages/api/auth/login@_@ts":"chunks/login_BGjKREak.mjs","\u0000virtual:astro:page:src/pages/api/auth/logout@_@ts":"chunks/logout_DY-s2aNp.mjs","\u0000virtual:astro:page:src/pages/api/auth/register@_@ts":"chunks/register_rFjs1lIM.mjs","\u0000virtual:astro:page:src/pages/api/auth/session@_@ts":"chunks/session_DCsfoxIB.mjs","\u0000virtual:astro:page:src/pages/api/contact@_@ts":"chunks/contact_BkprftbO.mjs","\u0000virtual:astro:page:src/pages/api/moderation/appeals/[id]@_@ts":"chunks/_id__P6JK9gTS.mjs","\u0000virtual:astro:page:src/pages/api/moderation/profiles/[userId]/hide@_@ts":"chunks/hide_BCVXsLDG.mjs","\u0000virtual:astro:page:src/pages/api/moderation/profiles/[userId]/restore@_@ts":"chunks/restore_CTbKz6Ax.mjs","\u0000virtual:astro:page:src/pages/api/moderation/removal-appeals/[id]@_@ts":"chunks/_id__DkMeEYx3.mjs","\u0000virtual:astro:page:src/pages/api/moderation/removals/[id]@_@ts":"chunks/_id__DSm88a08.mjs","\u0000virtual:astro:page:src/pages/api/moderation/removals/index@_@ts":"chunks/index_Csn_-HaJ.mjs","\u0000virtual:astro:page:src/pages/api/moderation/[id]/decision@_@ts":"chunks/decision_DTrEnWO6.mjs","\u0000virtual:astro:page:src/pages/api/moderation/[id]/rubric@_@ts":"chunks/rubric_A4aF_ozM.mjs","\u0000virtual:astro:page:src/pages/api/moderation/index@_@ts":"chunks/index_CHFdcBz-.mjs","\u0000virtual:astro:page:src/pages/api/pages/[slug]@_@ts":"chunks/_slug__BlIOXLzL.mjs","\u0000virtual:astro:page:src/pages/api/profile/email/[slug]@_@ts":"chunks/_slug__BuFNEl2_.mjs","\u0000virtual:astro:page:src/pages/api/profile/group-posts@_@ts":"chunks/group-posts_CCjNM2qi.mjs","\u0000virtual:astro:page:src/pages/api/profile@_@ts":"chunks/profile_Cqx5qUlW.mjs","\u0000virtual:astro:page:src/pages/api/removal/appeal@_@ts":"chunks/appeal_CPPvZrWh.mjs","\u0000virtual:astro:page:src/pages/api/removal/lookup@_@ts":"chunks/lookup_BatFFGhZ.mjs","\u0000virtual:astro:page:src/pages/api/removal@_@ts":"chunks/removal_BXF3wM8W.mjs","\u0000virtual:astro:page:src/pages/archive/p/[id]@_@astro":"chunks/_id__-aM_FF5_.mjs","\u0000virtual:astro:page:src/pages/archive/r/[slug]@_@astro":"chunks/_slug__BBPJ1EsE.mjs","\u0000virtual:astro:page:src/pages/archive/index@_@astro":"chunks/index_DwXycCdh.mjs","\u0000virtual:astro:page:src/pages/authors/[slug]@_@astro":"chunks/_slug__COZpzpSy.mjs","\u0000virtual:astro:page:src/pages/authors/index@_@astro":"chunks/index_8fGC7KF9.mjs","\u0000virtual:astro:page:src/pages/cabinet/admin@_@astro":"chunks/admin_CYZvYgpx.mjs","\u0000virtual:astro:page:src/pages/cabinet/appeals@_@astro":"chunks/appeals_dfDfIEvv.mjs","\u0000virtual:astro:page:src/pages/cabinet/articles/[id]@_@astro":"chunks/_id__DvqU4op8.mjs","\u0000virtual:astro:page:src/pages/cabinet/audit@_@astro":"chunks/audit_DQH5kzh_.mjs","\u0000virtual:astro:page:src/pages/cabinet/group-posts@_@astro":"chunks/group-posts_D9qBRkAY.mjs","\u0000virtual:astro:page:src/pages/cabinet/import@_@astro":"chunks/import_C9yVRNTU.mjs","\u0000virtual:astro:page:src/pages/cabinet/inbox@_@astro":"chunks/inbox_COgCOcX8.mjs","\u0000virtual:astro:page:src/pages/cabinet/moderation@_@astro":"chunks/moderation_DNQg-EuG.mjs","\u0000virtual:astro:page:src/pages/cabinet/new@_@astro":"chunks/new_CHj6KuBw.mjs","\u0000virtual:astro:page:src/pages/cabinet/pages/[slug]@_@astro":"chunks/_slug__B2ys8sFH.mjs","\u0000virtual:astro:page:src/pages/cabinet/pages/index@_@astro":"chunks/index_BXV0_zM_.mjs","\u0000virtual:astro:page:src/pages/cabinet/profile@_@astro":"chunks/profile_DLPtJTz2.mjs","\u0000virtual:astro:page:src/pages/cabinet/removals@_@astro":"chunks/removals_CJawmeZu.mjs","\u0000virtual:astro:page:src/pages/cabinet/tech@_@astro":"chunks/tech_DN_1XFOs.mjs","\u0000virtual:astro:page:src/pages/cabinet/users@_@astro":"chunks/users_DgMqYSQz.mjs","\u0000virtual:astro:page:src/pages/cabinet/index@_@astro":"chunks/index_Ctwyp27B.mjs","\u0000virtual:astro:page:src/pages/contact@_@astro":"chunks/contact_BuyYOVow.mjs","\u0000virtual:astro:page:src/pages/dev/components@_@astro":"chunks/components_DMkNJWS1.mjs","\u0000virtual:astro:page:src/pages/login@_@astro":"chunks/login_CTcb4sYJ.mjs","\u0000virtual:astro:page:src/pages/media/[hash].webp@_@ts":"chunks/_hash__Dqx_piwX.mjs","\u0000virtual:astro:page:src/pages/register@_@astro":"chunks/register_BKZwgNXB.mjs","\u0000virtual:astro:page:src/pages/removal/appeal@_@astro":"chunks/appeal_Bn_RdmlU.mjs","\u0000virtual:astro:page:src/pages/removal@_@astro":"chunks/removal_aPtEmc6H.mjs","\u0000virtual:astro:page:src/pages/robots.txt@_@ts":"chunks/robots_BwZZwZWh.mjs","\u0000virtual:astro:page:src/pages/sitemap.xml@_@ts":"chunks/sitemap_BVARH18q.mjs","\u0000virtual:astro:page:src/pages/index@_@astro":"chunks/index_AFv7vWdt.mjs","/home/claude/repo/node_modules/astro/dist/assets/services/sharp.js":"chunks/sharp_CgkBFsC1.mjs","/home/claude/repo/node_modules/astro/components/ClientRouter.astro?astro&type=script&index=0&lang.ts":"_astro/ClientRouter.astro_astro_type_script_index_0_lang.BNzrhtr9.js","/home/claude/repo/src/components/ArchiveCatalogue.astro?astro&type=script&index=0&lang.ts":"_astro/ArchiveCatalogue.astro_astro_type_script_index_0_lang.BWjqY46K.js","/home/claude/repo/src/components/ArticleBody.astro?astro&type=script&index=0&lang.ts":"_astro/ArticleBody.astro_astro_type_script_index_0_lang.Dkebl_wo.js","/home/claude/repo/src/components/ArticleFormEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/ArticleFormEnhancer.astro_astro_type_script_index_0_lang.CZflmxEU.js","/home/claude/repo/src/components/AuthCaretEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/AuthCaretEnhancer.astro_astro_type_script_index_0_lang.COyBAXH5.js","/home/claude/repo/src/components/AuthFormEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/AuthFormEnhancer.astro_astro_type_script_index_0_lang.sUY-UQem.js","/home/claude/repo/src/components/AuthorDossier.astro?astro&type=script&index=0&lang.ts":"_astro/AuthorDossier.astro_astro_type_script_index_0_lang.DKoikBxb.js","/home/claude/repo/src/components/CabinetNav.astro?astro&type=script&index=0&lang.ts":"_astro/CabinetNav.astro_astro_type_script_index_0_lang.Odz4fDTN.js","/home/claude/repo/src/components/EditActions.astro?astro&type=script&index=0&lang.ts":"_astro/EditActions.astro_astro_type_script_index_0_lang.aHIfPcx0.js","/home/claude/repo/src/components/MediaEditor.astro?astro&type=script&index=0&lang.ts":"_astro/MediaEditor.astro_astro_type_script_index_0_lang.Dqu0XpNs.js","/home/claude/repo/src/components/ModerationEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/ModerationEnhancer.astro_astro_type_script_index_0_lang.ZrtQkmMI.js","/home/claude/repo/src/components/ProfileFormEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/ProfileFormEnhancer.astro_astro_type_script_index_0_lang.BmedSTAa.js","/home/claude/repo/src/components/RemovalEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/RemovalEnhancer.astro_astro_type_script_index_0_lang.DrehD3Ia.js","/home/claude/repo/src/components/RoleManagementEnhancer.astro?astro&type=script&index=0&lang.ts":"_astro/RoleManagementEnhancer.astro_astro_type_script_index_0_lang.D71QcMik.js","/home/claude/repo/src/components/TerminalSearchField/TerminalSearchField.astro?astro&type=script&index=0&lang.ts":"_astro/TerminalSearchField.astro_astro_type_script_index_0_lang.B6sy2nLH.js","/home/claude/repo/src/layouts/BaseLayout.astro?astro&type=script&index=0&lang.ts":"_astro/BaseLayout.astro_astro_type_script_index_0_lang.BMn-ty-e.js","/home/claude/repo/src/pages/authors/[slug].astro?astro&type=script&index=0&lang.ts":"_astro/_slug_.astro_astro_type_script_index_0_lang.D_Ecc6my.js","/home/claude/repo/src/pages/cabinet/appeals.astro?astro&type=script&index=0&lang.ts":"_astro/appeals.astro_astro_type_script_index_0_lang.DoZ6Nn2v.js","/home/claude/repo/src/pages/cabinet/articles/[id].astro?astro&type=script&index=0&lang.ts":"_astro/_id_.astro_astro_type_script_index_0_lang.B_E-TddO.js","/home/claude/repo/src/pages/cabinet/audit.astro?astro&type=script&index=0&lang.ts":"_astro/audit.astro_astro_type_script_index_0_lang.BepMPF2s.js","/home/claude/repo/src/pages/cabinet/group-posts.astro?astro&type=script&index=0&lang.ts":"_astro/group-posts.astro_astro_type_script_index_0_lang.BBX7f2aQ.js","/home/claude/repo/src/pages/cabinet/import.astro?astro&type=script&index=0&lang.ts":"_astro/import.astro_astro_type_script_index_0_lang.B4HSTClx.js","/home/claude/repo/src/pages/cabinet/inbox.astro?astro&type=script&index=0&lang.ts":"_astro/inbox.astro_astro_type_script_index_0_lang.BqcNmUhM.js","/home/claude/repo/src/pages/cabinet/pages/[slug].astro?astro&type=script&index=0&lang.ts":"_astro/_slug_.astro_astro_type_script_index_0_lang.BmDdTOtb.js","/home/claude/repo/src/pages/cabinet/removals.astro?astro&type=script&index=0&lang.ts":"_astro/removals.astro_astro_type_script_index_0_lang.BBv9eeu9.js","/home/claude/repo/src/pages/cabinet/users.astro?astro&type=script&index=0&lang.ts":"_astro/users.astro_astro_type_script_index_0_lang.e73Vkf0W.js","/home/claude/repo/src/pages/contact.astro?astro&type=script&index=0&lang.ts":"_astro/contact.astro_astro_type_script_index_0_lang.BYOP2LuU.js","/home/claude/repo/src/pages/removal/appeal.astro?astro&type=script&index=0&lang.ts":"_astro/appeal.astro_astro_type_script_index_0_lang.D0GTn73d.js","astro:scripts/before-hydration.js":""},"inlinedScripts":[["/home/claude/repo/src/components/ArchiveCatalogue.astro?astro&type=script&index=0&lang.ts","function r(t,i,s=!1){const e=document.querySelector(t);if(!e||e.dataset.bound)return;e.dataset.bound=\"true\";const a=matchMedia(`(min-width:${i}px)`),n=()=>{e.open=a.matches||s&&e.dataset.active===\"true\"};n(),a.addEventListener(\"change\",n),document.addEventListener(\"astro:before-swap\",()=>a.removeEventListener(\"change\",n),{once:!0})}function c(){if(r(\"[data-archive-extra]\",1024,!0),r(\"[data-archive-rubrics]\",641),location.hash===\"#archive-results\"){const t=document.querySelector('#live-year[aria-invalid=\"true\"]');t?t.focus():document.getElementById(\"archive-results\")?.focus({preventScroll:!0})}}document.addEventListener(\"astro:page-load\",c);c();"],["/home/claude/repo/src/components/ArticleBody.astro?astro&type=script&index=0&lang.ts","function w(){document.querySelectorAll(\"[data-article-viewer]\").forEach(t=>{if(t.dataset.viewerBound)return;const l=t.querySelector(\"dialog\"),d=t.querySelector(\"[data-viewer-image]\"),h=t.querySelector(\"[data-viewer-number]\"),p=t.querySelector(\"[data-viewer-caption]\"),s=t.querySelector(\"[data-viewer-close]\"),u=t.querySelector(\"[data-viewer-prev]\"),y=t.querySelector(\"[data-viewer-next]\"),c=Array.from(t.querySelectorAll(\"a[data-figure]\"));if(!l||!d||!h||!p||!s||!u||!y||!c.length||typeof l.showModal!=\"function\")return;t.dataset.viewerBound=\"1\";let r=0,f=null,n=null;const o=e=>{r=Math.max(0,Math.min(c.length-1,e));const a=c[r];d.src=a.href,d.alt=a.querySelector(\"img\")?.alt??\"\",h.textContent=\"Рис. \"+(r+1)+\" из \"+c.length,p.textContent=a.dataset.caption??\"\",u.disabled=r===0,y.disabled=r===c.length-1};c.forEach((e,a)=>e.addEventListener(\"click\",i=>{i.button!==0||i.ctrlKey||i.metaKey||i.shiftKey||i.altKey||(i.preventDefault(),f=e,o(a),l.showModal(),s.focus())})),s.addEventListener(\"click\",()=>l.close()),u.addEventListener(\"click\",()=>o(r-1)),y.addEventListener(\"click\",()=>o(r+1)),l.addEventListener(\"keydown\",e=>{(e.key===\"ArrowLeft\"||e.key===\"ArrowRight\")&&(e.preventDefault(),o(r+(e.key===\"ArrowLeft\"?-1:1)))}),l.addEventListener(\"close\",()=>{n=null,f?.focus(),f=null}),d.addEventListener(\"pointerdown\",e=>{e.pointerType===\"touch\"&&(n=e.isPrimary?{x:e.clientX,y:e.clientY,id:e.pointerId}:null)}),d.addEventListener(\"pointercancel\",()=>{n=null}),d.addEventListener(\"pointerup\",e=>{if(!n||e.pointerId!==n.id)return;const a=e.clientX-n.x,i=e.clientY-n.y;n=null,Math.abs(a)>=50&&Math.abs(a)>Math.abs(i)*1.5&&o(r+(a<0?1:-1))})})}document.addEventListener(\"astro:page-load\",w);w();"],["/home/claude/repo/src/components/AuthCaretEnhancer.astro?astro&type=script&index=0&lang.ts","function m(){document.querySelectorAll(\"[data-auth-caret-field]\").forEach(n=>{if(n.dataset.authCaretReady===\"true\")return;const t=n.querySelector(\"input[data-auth-caret-input]\"),o=n.querySelector(\"[data-auth-caret]\");if(!t||!o)return;const r=document.createElement(\"canvas\").getContext(\"2d\");if(!r)return;n.dataset.authCaretReady=\"true\";const s=()=>{const e=document.activeElement===t,c=t.selectionStart,u=t.selectionEnd;if(!e||c===null||u===null||c!==u){o.hidden=!0;return}o.hidden=!1;const a=getComputedStyle(t);r.font=a.font;const f=t.type===\"password\"?\"•\".repeat(c):t.value.substring(0,c),g=parseFloat(a.letterSpacing),h=r.measureText(f).width+(Number.isFinite(g)?f.length*g:0),d=n.getBoundingClientRect(),l=t.getBoundingClientRect(),p=l.left-d.left+(parseFloat(a.paddingLeft)||0),v=l.right-d.left-(parseFloat(a.paddingRight)||0)-10,b=l.left-d.left+(parseFloat(a.paddingLeft)||0);o.style.left=`${Math.max(b,Math.min(v,p+h-t.scrollLeft))}px`};for(const e of[\"focus\",\"blur\",\"input\",\"click\",\"keyup\",\"select\",\"scroll\",\"compositionend\"])t.addEventListener(e,s);const i=new AbortController;if(document.addEventListener(\"selectionchange\",()=>{document.activeElement===t&&s()},{signal:i.signal}),document.addEventListener(\"astro:before-swap\",()=>i.abort(),{once:!0,signal:i.signal}),typeof ResizeObserver<\"u\"){const e=new ResizeObserver(s);e.observe(t),document.addEventListener(\"astro:before-swap\",()=>e.disconnect(),{once:!0})}t.classList.add(\"auth-caret-enhanced\"),s()})}document.addEventListener(\"astro:page-load\",m);m();"],["/home/claude/repo/src/components/AuthFormEnhancer.astro?astro&type=script&index=0&lang.ts","function h(){document.querySelectorAll(\"form[data-auth-api]\").forEach(e=>{if(e.dataset.authBound===\"true\")return;const o=e.dataset.authApi,s=e.parentElement?.querySelector(\"[data-auth-status]\"),a=e.querySelector('button[type=\"submit\"]');if(!o||!s||!a)return;const u=e.querySelector(\"[data-auth-readiness]\"),l=e.querySelector(\"[data-auth-registration-controls]\"),c=n=>{n.removeAttribute(\"aria-invalid\");const t=document.getElementById(n.id+\"-error\");t&&(t.textContent=\"\",t.hidden=!0)};e.querySelectorAll(\"input[id]\").forEach(n=>n.addEventListener(\"input\",()=>c(n))),e.addEventListener(\"submit\",async n=>{if(n.preventDefault(),!a.disabled){s.textContent=\"\",e.querySelectorAll(\"input[id]\").forEach(c),a.disabled=!0;try{const t=Object.fromEntries(new FormData(e).entries()),p=await fetch(o,{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({username:t.username,...o.endsWith(\"/register\")?{email:t.email,passwordConfirm:t.password_confirm}:{},password:t.password})}),i=await p.json();if(!p.ok){const f=i.field===\"passwordConfirm\"?\"password_confirm\":i.field,r=Array.from(e.querySelectorAll(\"input[id]\")).find(y=>y.name===f),d=r&&document.getElementById(r.id+\"-error\");r&&d?(d.textContent=i.error??\"Проверь это поле.\",d.hidden=!1,r.setAttribute(\"aria-invalid\",\"true\"),r.focus()):s.textContent=i.error??\"Не удалось выполнить действие.\";return}window.location.assign(\"/cabinet\")}catch{s.textContent=\"Соединение недоступно. Попробуйте позже.\"}finally{a.disabled=!1}}}),e.dataset.authBound=\"true\",e.dataset.authRegistrationEnabled===\"true\"&&l&&u&&(l.disabled=!1,a.disabled=!1,u.hidden=!0)})}document.addEventListener(\"astro:page-load\",h);h();"],["/home/claude/repo/src/components/AuthorDossier.astro?astro&type=script&index=0&lang.ts","function l(){document.querySelectorAll(\"[data-reveal-email]\").forEach(e=>{e.dataset.bound===\"true\"||e.disabled||(e.dataset.bound=\"true\",e.addEventListener(\"click\",async()=>{const n=e.dataset.slug;if(!n)return;e.disabled=!0;const a=e.parentElement?.querySelector(\"[data-email-result]\");try{const i=await fetch(\"/api/profile/email/\"+encodeURIComponent(n),{credentials:\"omit\",cache:\"no-store\"});if(!i.ok)throw new Error(\"unavailable\");const t=await i.json();if(!t.email)throw new Error(\"unavailable\");const r=document.createElement(\"a\");r.href=\"mailto:\"+encodeURIComponent(t.email).replace(/%40/gi,\"@\"),r.textContent=t.email,a&&a.replaceChildren(r),e.hidden=!0}catch{a&&(a.textContent=\"Почта временно недоступна.\"),e.disabled=!1}}))})}document.addEventListener(\"astro:page-load\",l);l();"],["/home/claude/repo/src/components/CabinetNav.astro?astro&type=script&index=0&lang.ts","function l(){document.querySelectorAll(\"[data-cabinet-folders]\").forEach(a=>{if(a.dataset.bound===\"true\")return;a.dataset.bound=\"true\";const r=[...a.querySelectorAll(\"[data-folder-tab]\")],n=[...a.querySelectorAll(\"[data-folder-sheet]\")];r.forEach(d=>d.addEventListener(\"click\",e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.button!==0)return;e.preventDefault();const c=d.dataset.folderTab;r.forEach(t=>t.setAttribute(\"aria-expanded\",String(t===d))),n.forEach(t=>{t.hidden=t.dataset.folderSheet!==c})}))})}document.addEventListener(\"astro:page-load\",l);l();"],["/home/claude/repo/src/components/EditActions.astro?astro&type=script&index=0&lang.ts","function r(){document.querySelectorAll(\"[data-edit-actions]\").forEach(e=>{e.dataset.bound||(e.dataset.bound=\"true\",e.querySelectorAll(\"[data-edit-action]\").forEach(a=>a.addEventListener(\"click\",async()=>{const t=a.dataset.editAction,n=e.dataset.id,d=e.querySelector(\"[data-edit-status]\");if(!(!n||!t||!d||a.disabled)&&!(t===\"discard\"&&!confirm(\"Отменить правку? Неопубликованные изменения будут потеряны.\"))){a.disabled=!0,d.textContent=\"Сохраняем…\";try{const i=await fetch(\"/api/articles/\"+encodeURIComponent(n)+\"/edit\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({action:t,editId:e.dataset.editId,version:Number(t===\"withdrawArticle\"?e.dataset.version:e.dataset.editVersion)})}),s=await i.json();if(!i.ok)throw new Error(s.error??\"Действие не выполнено.\");t===\"open\"||t===\"withdraw\"||t===\"withdrawArticle\"?window.location.assign(\"/cabinet/new?id=\"+encodeURIComponent(n)):window.location.assign(\"/cabinet/articles/\"+encodeURIComponent(n))}catch(i){d.textContent=i instanceof Error?i.message:\"Не удалось выполнить действие.\"}finally{a.disabled=!1}}})))})}document.addEventListener(\"astro:page-load\",r);r();"],["/home/claude/repo/src/components/ModerationEnhancer.astro?astro&type=script&index=0&lang.ts","function u(){document.querySelectorAll(\"[data-review-form]\").forEach(t=>{if(t.dataset.bound===\"true\")return;t.dataset.bound=\"true\";const o=t.querySelector(\"[data-review-status]\"),s=Array.from(t.querySelectorAll(\"button[type=submit]\"));let a=!1;t.addEventListener(\"submit\",async r=>{if(r.preventDefault(),!o||a||!(r.submitter instanceof HTMLButtonElement))return;const i=t.dataset.articleId,l=Number(t.dataset.version),n=r.submitter.value,m=t.querySelector(\"textarea[name=reason]\")?.value??\"\",d=t.querySelector(\"input[name=rightsConfirmed]\")?.checked===!0;if(!(!i||!n)){if(n===\"rejected\"){const e=document.getElementById(\"moderation-confirm\");if(!(e instanceof HTMLDialogElement)||!await new Promise(f=>{e.addEventListener(\"close\",()=>f(e.returnValue===\"confirm\"),{once:!0}),e.showModal()}))return}if(n===\"approved\"&&!d){o.textContent=\"Подтверди, что права на публикацию проверены.\";return}a=!0,s.forEach(e=>{e.disabled=!0}),o.textContent=\"Сохранение решения…\";try{const e=await fetch(\"/api/moderation/\"+encodeURIComponent(i)+\"/decision\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({version:l,action:n,reason:m,rightsConfirmed:d,edit:t.dataset.reviewEdit===\"true\"})}),c=await e.json();if(!e.ok){o.textContent=c.error??\"Решение отклонено.\";return}window.location.assign(n===\"take\"?\"/cabinet/moderation?item=\"+encodeURIComponent(i):\"/cabinet/moderation?done=\"+encodeURIComponent(n))}catch{o.textContent=\"Соединение недоступно.\"}finally{a=!1,s.forEach(e=>{e.disabled=!1})}}})})}document.addEventListener(\"astro:page-load\",u);u();"],["/home/claude/repo/src/components/RoleManagementEnhancer.astro?astro&type=script&index=0&lang.ts","function u(){document.querySelectorAll(\"[data-role-form]\").forEach(t=>{if(t.dataset.bound)return;t.dataset.bound=\"true\";const n=t.querySelector(\"[data-role-status]\"),s=t.querySelector(\"button[type=submit]\");t.addEventListener(\"submit\",async i=>{if(i.preventDefault(),!n||!s||s.disabled)return;const r=t.dataset.userId,a=t.dataset.currentRole,o=new FormData(t).get(\"role\");if(!(!r||!a||typeof o!=\"string\"||!o)){n.textContent=\"Изменение роли…\",s.disabled=!0;try{const e=await fetch(\"/api/admin/users/\"+encodeURIComponent(r)+\"/role\",{method:\"PATCH\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({expectedRole:a,nextRole:o})}),d=await e.json();if(!e.ok){n.textContent=d.error??\"Изменение отклонено.\";return}window.location.reload()}catch{n.textContent=\"Соединение недоступно.\"}finally{s.disabled=!1}}})})}function c(){document.querySelectorAll(\"[data-user-status-form]\").forEach(t=>{if(t.dataset.bound)return;t.dataset.bound=\"true\";const n=t.querySelector(\"button[type=submit]\"),s=t.querySelector(\"[data-user-status-message]\");t.addEventListener(\"submit\",async i=>{if(i.preventDefault(),!n||!s||n.disabled)return;const r=t.dataset.userId,a=t.dataset.currentStatus;if(!r||a!==\"active\"&&a!==\"suspended\")return;const o=a===\"active\"?\"suspended\":\"active\";if(o===\"suspended\"){const e=document.getElementById(\"user-status-confirm\");if(!(e instanceof HTMLDialogElement)||!await new Promise(l=>{e.addEventListener(\"close\",()=>l(e.returnValue===\"confirm\"),{once:!0}),e.showModal()}))return}n.disabled=!0,s.textContent=\"Сохранение состояния…\";try{const e=await fetch(\"/api/admin/users/\"+encodeURIComponent(r)+\"/status\",{method:\"PATCH\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({expectedStatus:a,nextStatus:o})}),d=await e.json();if(!e.ok){s.textContent=d.error??\"Изменение отклонено.\";return}window.location.reload()}catch{s.textContent=\"Соединение недоступно.\"}finally{n.disabled=!1}})})}document.addEventListener(\"astro:page-load\",c);c();document.addEventListener(\"astro:page-load\",u);u();"],["/home/claude/repo/src/components/TerminalSearchField/TerminalSearchField.astro?astro&type=script&index=0&lang.ts","function g(){for(const i of document.querySelectorAll(\"[data-terminal-field]\")){if(i.dataset.initialized===\"true\")continue;const e=i.querySelector(\".terminal__input\"),o=i.querySelector(\"[data-terminal-caret]\"),s=i.querySelector(\"[data-terminal-clear]\");if(!e||!o||!s)continue;i.dataset.initialized=\"true\";const c=document.createElement(\"canvas\").getContext(\"2d\");if(!c)continue;const t=()=>{const n=e.value;s.hidden=n.length===0;const f=document.activeElement===e,a=e.selectionStart??n.length,E=e.selectionEnd??a;if(o.hidden=!f||a!==E,!f)return;const r=getComputedStyle(e);c.font=r.font;const m=n.slice(0,a),v=Number.parseFloat(r.letterSpacing),p=c.measureText(m).width+(Number.isFinite(v)?m.length*v:0),l=i.getBoundingClientRect(),d=e.getBoundingClientRect(),L=d.left-l.left+(Number.parseFloat(r.paddingLeft)||0)+p-e.scrollLeft,b=d.right-l.left-(s.hidden?11:30),h=d.left-l.left;o.style.left=`${Math.max(h,Math.min(b,L))}px`};e.classList.add(\"terminal__input--enhanced\"),e.addEventListener(\"input\",t),e.addEventListener(\"focus\",t),e.addEventListener(\"blur\",t),e.addEventListener(\"keyup\",t),e.addEventListener(\"click\",t),e.addEventListener(\"scroll\",t),e.addEventListener(\"select\",t),e.addEventListener(\"compositionend\",t),s.addEventListener(\"click\",()=>{e.value=\"\",e.dispatchEvent(new Event(\"input\",{bubbles:!0})),e.focus(),e.setSelectionRange(0,0),t()}),document.addEventListener(\"selectionchange\",()=>{document.activeElement===e&&t()},{signal:(()=>{const n=new AbortController;return document.addEventListener(\"astro:before-swap\",()=>n.abort(),{once:!0,signal:n.signal}),n.signal})()});const u=new ResizeObserver(t);u.observe(e),document.addEventListener(\"astro:before-swap\",()=>u.disconnect(),{once:!0}),t()}}document.addEventListener(\"astro:page-load\",g);g();"],["/home/claude/repo/src/layouts/BaseLayout.astro?astro&type=script&index=0&lang.ts","function o(){return document.documentElement.getAttribute(\"data-theme\")===\"dark\"?\"dark\":\"light\"}function r(){const t=o();document.querySelectorAll(\"[data-theme-toggle]\").forEach(e=>{e.setAttribute(\"aria-pressed\",String(t===\"dark\"))})}function c(t){document.documentElement.setAttribute(\"data-theme\",t);try{localStorage.setItem(\"iznakurnozh-theme\",t)}catch{}r()}document.addEventListener(\"click\",t=>{const e=t.target;if(!(e instanceof Element)||!e.closest(\"[data-theme-toggle]\"))return;const a=o()===\"dark\"?\"light\":\"dark\";window.matchMedia(\"(prefers-reduced-motion: reduce)\").matches||!document.startViewTransition?c(a):document.startViewTransition(()=>c(a))});document.addEventListener(\"astro:before-swap\",t=>{const e=t.newDocument;if(!e)return;let n=null;try{n=localStorage.getItem(\"iznakurnozh-theme\")}catch{}const a=n===\"dark\"||n===\"light\"?n:o();e.documentElement.setAttribute(\"data-theme\",a)});document.addEventListener(\"astro:page-load\",r);document.addEventListener(\"astro:after-swap\",r);r();"],["/home/claude/repo/src/pages/authors/[slug].astro?astro&type=script&index=0&lang.ts","function i(){document.querySelectorAll(\"[data-profile-moderate]\").forEach(e=>{e.dataset.bound!==\"true\"&&(e.dataset.bound=\"true\",e.addEventListener(\"submit\",async r=>{r.preventDefault();const a=e.dataset.userId,o=e.dataset.action,d=e.elements.namedItem(\"reason\")?.value??\"\",t=e.querySelector(\"[data-profile-moderate-status]\");if(!a||!o)return;const n=e.querySelector('button[type=\"submit\"]');n&&(n.disabled=!0);try{const s=await fetch(\"/api/moderation/profiles/\"+encodeURIComponent(a)+\"/\"+o,{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({reason:d})}),u=await s.json();if(!s.ok){t&&(t.textContent=u.error??\"Ошибка\");return}window.location.reload()}catch{t&&(t.textContent=\"Соединение недоступно.\")}finally{n&&(n.disabled=!1)}}))})}document.addEventListener(\"astro:page-load\",i);i();"],["/home/claude/repo/src/pages/cabinet/appeals.astro?astro&type=script&index=0&lang.ts","function d(){document.querySelectorAll(\"[data-appeal-decision]\").forEach(t=>{if(t.dataset.bound)return;t.dataset.bound=\"true\";let a=!1;t.addEventListener(\"submit\",async n=>{if(n.preventDefault(),a||!(n.submitter instanceof HTMLButtonElement))return;const e=t.querySelector(\"[data-appeal-status]\");if(!e)return;const i=n.submitter.value,o=new FormData(t);a=!0,e.textContent=\"Сохраняем решение…\";try{const s=await fetch(\"/api/moderation/appeals/\"+encodeURIComponent(t.dataset.id??\"\"),{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({decision:i,response:o.get(\"response\"),rightsConfirmed:o.get(\"rightsConfirmed\")===\"true\"})}),r=await s.json();if(!s.ok){e.textContent=r.error??\"Решение не принято.\";return}window.location.assign(\"/cabinet/appeals\")}catch{e.textContent=\"Сервис недоступен.\"}finally{a=!1}})})}document.addEventListener(\"astro:page-load\",d);d();function c(){document.querySelectorAll(\"[data-removal-appeal-decision]\").forEach(t=>{if(t.dataset.bound)return;t.dataset.bound=\"true\";let a=!1;t.addEventListener(\"submit\",async n=>{if(n.preventDefault(),a||!(n.submitter instanceof HTMLButtonElement))return;const e=t.querySelector(\"[data-removal-appeal-status]\");if(!e)return;const i=n.submitter.value,o=t.querySelector(\"textarea[name=response]\")?.value;a=!0,e.textContent=\"Сохраняем…\";try{const s=await fetch(\"/api/moderation/removal-appeals/\"+encodeURIComponent(t.dataset.id??\"\"),{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({decision:i,response:o})}),r=await s.json();if(!s.ok){e.textContent=r.error??\"Решение не принято.\";return}window.location.assign(\"/cabinet/appeals\")}catch{e.textContent=\"Сервис недоступен.\"}finally{a=!1}})})}document.addEventListener(\"astro:page-load\",c);c();"],["/home/claude/repo/src/pages/cabinet/articles/[id].astro?astro&type=script&index=0&lang.ts","function i(){document.querySelectorAll(\"[data-case-api]\").forEach(t=>{t.dataset.bound||(t.dataset.bound=\"true\",t.addEventListener(\"submit\",async o=>{o.preventDefault();const e=t.querySelector(\"[data-case-status]\"),n=t.querySelector(\"button[type=submit]\");if(!e||!n||n.disabled)return;const a=Object.fromEntries(new FormData(t));if(!(t.dataset.dangerous!==void 0&&!window.confirm(\"Безвозвратно удалить материал из базы? Это действие нельзя отменить.\"))){n.disabled=!0,e.textContent=\"Сохраняем…\";try{const s=await fetch(t.dataset.caseApi??\"\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({...a,version:a.version?Number(a.version):void 0,rightsConfirmed:a.rightsConfirmed===\"true\"})}),r=await s.json();if(!s.ok){e.textContent=r.error??\"Действие не выполнено.\";return}window.location.assign(t.dataset.dangerous!==void 0?\"/cabinet\":\"/cabinet/articles/\"+encodeURIComponent(location.pathname.split(\"/\").pop()??\"\"))}catch{e.textContent=\"Не удалось связаться с сервером.\"}finally{n.disabled=!1}}}))})}document.addEventListener(\"astro:page-load\",i);i();"],["/home/claude/repo/src/pages/cabinet/audit.astro?astro&type=script&index=0&lang.ts","function d(){const e=document.getElementById(\"audit-type\"),t=document.getElementById(\"audit-actor\");if(!(e instanceof HTMLSelectElement)||!(t instanceof HTMLInputElement)||e.dataset.bound)return;e.dataset.bound=\"true\";function a(){if(!(e instanceof HTMLSelectElement)||!(t instanceof HTMLInputElement))return;const o=t.value.toLocaleLowerCase(\"ru-RU\").trim();document.querySelectorAll(\"[data-audit-row]\").forEach(n=>{n.hidden=!!(e.value&&n.dataset.type!==e.value||!(n.dataset.actor??\"\").includes(o))})}e.addEventListener(\"change\",a),t.addEventListener(\"input\",a)}document.addEventListener(\"astro:page-load\",d);d();"],["/home/claude/repo/src/pages/cabinet/group-posts.astro?astro&type=script&index=0&lang.ts","const y=async(e,o)=>{o&&(o.textContent=\"Сохраняю…\",o.removeAttribute(\"data-error\"));try{const r=await fetch(\"/api/profile/group-posts\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(e)}),t=await r.json().catch(()=>({}));if(!r.ok)throw new Error(typeof t.error==\"string\"?t.error:\"Не удалось сохранить. Попробуй ещё раз.\");return location.reload(),!0}catch(r){return o&&(o.textContent=r instanceof Error?r.message:\"Не удалось сохранить.\",o.setAttribute(\"data-error\",\"\")),!1}},d=document.querySelector(\"[data-group-link]\"),s=document.querySelector(\"#group-facebook-url\"),i=document.querySelector(\"[data-group-link-status]\"),c=document.querySelector(\"#group-facebook-url-error\"),u=async e=>{const o=d?.querySelectorAll(\"button\")??[];o.forEach(t=>t.disabled=!0),c&&(c.hidden=!0,c.textContent=\"\"),s?.removeAttribute(\"aria-invalid\"),await y({facebookUrl:e},i)||(o.forEach(t=>t.disabled=!1),c&&i&&(c.textContent=i.textContent??\"\",c.hidden=!1,i.textContent=\"\"),s?.setAttribute(\"aria-invalid\",\"true\"),s?.focus())};d?.addEventListener(\"submit\",e=>{e.preventDefault(),u(s?.value??\"\")});document.querySelector(\"[data-group-link-clear]\")?.addEventListener(\"click\",()=>{u(\"\")});const n=document.querySelector(\"[data-claim-status]\"),f=async(e,o)=>{const r=await fetch(\"/api/profile/group-posts\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({articleId:e,decision:o})}),t=await r.json().catch(()=>({}));if(!r.ok)throw new Error(typeof t.error==\"string\"?t.error:\"Не удалось сохранить. Попробуй ещё раз.\")},l=e=>document.querySelector(`[data-group=\"${e}\"]`),p=()=>{for(const r of document.querySelectorAll(\"[data-group]\")){const t=r.querySelectorAll(\"[data-claim-item]\").length;r.querySelector(\"[data-group-count]\").textContent=String(t),r.hidden=!t}const e=l(\"pending\")?.querySelectorAll(\"[data-claim-item]\").length??0,o=document.querySelector(\".group-posts__bulk\");o&&e<2&&(o.hidden=!0)},m=(e,o)=>{l(o===\"mine\"?\"mine\":\"notMine\")?.querySelector(\"ul\")?.prepend(e);for(const t of e.querySelectorAll(\"[data-claim]\"))t.hidden=t.dataset.decision===o,t.disabled=!1;p()};for(const e of document.querySelectorAll(\"[data-claim]\"))e.addEventListener(\"click\",async()=>{const o=e.closest(\"[data-claim-item]\"),r=o.querySelectorAll(\"button\");r.forEach(t=>t.disabled=!0),n&&(n.textContent=\"Сохраняю…\",n.removeAttribute(\"data-error\"));try{await f(e.dataset.claim,e.dataset.decision),m(o,e.dataset.decision),n&&(n.textContent=e.dataset.decision===\"mine\"?\"Отмечено: моё.\":\"Отмечено: не моё.\")}catch(t){r.forEach(a=>a.disabled=!1),n&&(n.textContent=t instanceof Error?t.message:\"Не удалось сохранить.\",n.setAttribute(\"data-error\",\"\"))}});document.querySelector(\"[data-claim-all]\")?.addEventListener(\"click\",async e=>{const o=e.currentTarget;o.disabled=!0;const r=[...l(\"pending\")?.querySelectorAll(\"[data-claim-item]\")??[]];let t=0;try{for(const a of r)n&&(n.textContent=`Отмечаю ${t+1} из ${r.length}…`),await f(a.dataset.claimItem,\"mine\"),m(a,\"mine\"),t++;n&&(n.textContent=`Отмечено как моё: ${t}.`)}catch(a){o.disabled=!1,n&&(n.textContent=(a instanceof Error?a.message:\"Не удалось сохранить.\")+` Отмечено: ${t}.`,n.setAttribute(\"data-error\",\"\"))}});"],["/home/claude/repo/src/pages/cabinet/inbox.astro?astro&type=script&index=0&lang.ts","const d=async(t,n)=>{const o=await fetch(\"/api/admin/contact\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({id:t,action:n})}),e=await o.json().catch(()=>({}));if(!o.ok)throw new Error(typeof e.error==\"string\"?e.error:\"Не удалось сохранить. Повтори позже.\")},i=document.querySelector(\"[data-inbox-detail]\");if(i?.dataset.unread===\"true\"){const t=i.dataset.inboxDetail;d(t,\"read\").then(()=>{i.removeAttribute(\"data-unread\");const n=document.querySelector(`[data-inbox-item=\"${t}\"]`);n?.removeAttribute(\"data-unread\"),n?.querySelector(\".inbox-dot\")?.remove();const o=document.querySelectorAll(\"[data-inbox-item][data-unread]\").length,e=document.querySelector(\"[data-inbox-unread]\");e&&(o?e.textContent=\" · новых \"+o:e.remove())}).catch(()=>{})}const r=document.querySelector(\"[data-inbox-delete]\"),a=document.querySelector(\"[data-inbox-status]\");r?.addEventListener(\"click\",async()=>{const t=document.getElementById(\"inbox-confirm\");if(!(t instanceof HTMLDialogElement))return;const n=t.querySelector(\"[data-inbox-confirm-title]\");if(n&&(n.textContent=\"Удалить сообщение от «\"+(r.dataset.sender??\"\")+\"»?\"),!!await new Promise(e=>{t.addEventListener(\"close\",()=>e(t.returnValue===\"confirm\"),{once:!0}),t.showModal()})){r.disabled=!0,a&&(a.textContent=\"Удаляю…\",a.removeAttribute(\"data-error\"));try{await d(r.dataset.inboxDelete,\"delete\"),location.href=\"/cabinet/inbox\"}catch(e){r.disabled=!1,a&&(a.textContent=e instanceof Error?e.message:\"Не удалось удалить.\",a.setAttribute(\"data-error\",\"\"))}}});"],["/home/claude/repo/src/pages/cabinet/removals.astro?astro&type=script&index=0&lang.ts","function d(){document.querySelectorAll(\"[data-removal-review]\").forEach(t=>{if(t.dataset.bound===\"true\")return;t.dataset.bound=\"true\";const n=t.querySelector(\"[data-removal-review-status]\"),a=Array.from(t.querySelectorAll(\"button[type=submit]\"));t.addEventListener(\"submit\",async o=>{if(o.preventDefault(),!(o.submitter instanceof HTMLButtonElement)||!n||a.some(e=>e.disabled))return;const r=o.submitter.value,i=t.querySelector(\"textarea[name=explanation]\")?.value??\"\";if(i.trim().length<5){n.textContent=\"Напиши причину решения (не меньше 5 символов).\";return}if(r===\"hide\"){const e=document.getElementById(\"removal-confirm\");if(!(e instanceof HTMLDialogElement)||!await new Promise(l=>{e.addEventListener(\"close\",()=>l(e.returnValue===\"confirm\"),{once:!0}),e.showModal()}))return}a.forEach(e=>{e.disabled=!0}),n.textContent=\"Сохраняем решение…\";try{const e=await fetch(\"/api/moderation/removals/\"+encodeURIComponent(t.dataset.requestId??\"\"),{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify({decision:r,explanation:i})}),s=await e.json();if(!e.ok){n.textContent=s.error??\"Не удалось сохранить решение.\";return}window.location.assign(\"/cabinet/removals\")}catch{n.textContent=\"Соединение недоступно.\"}finally{a.forEach(e=>{e.disabled=!1})}})})}document.addEventListener(\"astro:page-load\",d);d();"],["/home/claude/repo/src/pages/cabinet/users.astro?astro&type=script&index=0&lang.ts","function u(){const t=document.querySelector(\"[data-user-list]\"),s=t?.querySelector(\"#users-search\");if(t&&s&&!s.dataset.bound){s.dataset.bound=\"true\";const e=t.querySelectorAll(\"[data-user-row]\"),a=t.querySelector(\"[data-user-search-status]\"),n=t.querySelector(\"[data-user-results]\"),o=()=>{const l=s.value.trim().toLocaleLowerCase(\"ru-RU\");let r=0;e.forEach(c=>{const d=(c.dataset.login??\"\").includes(l);c.hidden=!d,d&&r++}),n&&(n.hidden=r===0),a&&(a.textContent=r===0?\"Пользователи не найдены. Проверьте логин или очистите поиск.\":\"\")};s.addEventListener(\"input\",o),o()}document.querySelectorAll(\"[data-role-cancel]\").forEach(e=>{e.dataset.bound||(e.dataset.bound=\"true\",e.addEventListener(\"click\",()=>{const a=e.closest(\"details\");a&&(a.open=!1)}))})}document.addEventListener(\"astro:page-load\",u);u();"],["/home/claude/repo/src/pages/contact.astro?astro&type=script&index=0&lang.ts","const e=document.querySelector(\"[data-contact-form]\"),o=e?.querySelector(\"[data-contact-controls]\"),t=e?.querySelector(\"[data-contact-message]\"),a=e?.querySelector(\"[data-contact-done]\"),r=e?.querySelector(\"#c-body\"),n=e?.querySelector(\"#c-body-error\"),l=i=>{n&&(n.textContent=i,n.hidden=!1),r?.setAttribute(\"aria-invalid\",\"true\")},f=()=>{n&&(n.hidden=!0,n.textContent=\"\"),r?.removeAttribute(\"aria-invalid\")};e&&o&&e.dataset.formEnabled===\"true\"&&(o.disabled=!1,r?.addEventListener(\"input\",f),e.addEventListener(\"submit\",async i=>{if(i.preventDefault(),(r?.value??\"\").trim().length<Number(r?.minLength||10)){l(\"Напишите хотя бы пару слов (от \"+(r?.minLength||10)+\" знаков).\"),r?.focus();return}f();const u=Object.fromEntries(new FormData(e).entries());o.disabled=!0,t&&(t.textContent=\"Отправляю…\",t.removeAttribute(\"data-error\"));try{const s=await fetch(\"/api/contact\",{method:\"POST\",credentials:\"same-origin\",headers:{\"Content-Type\":\"application/json\"},body:JSON.stringify(u)}),c=await s.json().catch(()=>({}));if(!s.ok){const d=typeof c.error==\"string\"?c.error:s.status===429?\"Слишком много сообщений подряд. Попробуйте через час.\":\"Не удалось отправить. Попробуйте позже.\";c.field===\"body\"?(l(d),r?.focus(),t&&(t.textContent=\"\")):t&&(t.textContent=d,t.setAttribute(\"data-error\",\"\")),o.disabled=!1;return}e.reset(),o.hidden=!0,t&&(t.textContent=\"\"),a&&(a.hidden=!1,a.querySelector(\"[data-contact-done-title]\")?.focus())}catch{t&&(t.textContent=\"Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.\",t.setAttribute(\"data-error\",\"\")),o.disabled=!1}}),e.querySelector(\"[data-contact-again]\")?.addEventListener(\"click\",()=>{a&&(a.hidden=!0),o.hidden=!1,o.disabled=!1,r?.focus()}));"]],"assets":["/_astro/ArticleFormEnhancer.astro_astro_type_script_index_0_lang.CZflmxEU.js","/_astro/ClientRouter.astro_astro_type_script_index_0_lang.BNzrhtr9.js","/_astro/MediaEditor.astro_astro_type_script_index_0_lang.Dqu0XpNs.js","/_astro/ProfileFormEnhancer.astro_astro_type_script_index_0_lang.BmedSTAa.js","/_astro/RemovalEnhancer.astro_astro_type_script_index_0_lang.DrehD3Ia.js","/_astro/_slug_.astro_astro_type_script_index_0_lang.BmDdTOtb.js","/_astro/appeal.astro_astro_type_script_index_0_lang.D0GTn73d.js","/_astro/compress-media.ClAZxjig.js","/_astro/editor-client.BF2fSi7v.js","/_astro/focus-restore.DlijYSjA.js","/_astro/import.astro_astro_type_script_index_0_lang.B4HSTClx.js","/_astro/media.CcsFr_ma.js","/_astro/404.DA2S0_j-.css","/_astro/ruslan-display-cyrillic-400-normal.CrNaAs1F.woff2","/_astro/ruslan-display-cyrillic-400-normal.EbEJim7_.woff","/_astro/oswald-cyrillic-400-normal.Dakd8U79.woff2","/_astro/oswald-cyrillic-400-normal.BUD0W5Zj.woff","/_astro/oswald-cyrillic-500-normal.Dz4ZC46J.woff2","/_astro/oswald-cyrillic-500-normal.CjKr_ZfC.woff","/_astro/oswald-cyrillic-600-normal.OIkAk3Qq.woff2","/_astro/oswald-cyrillic-600-normal.B7zyAoGs.woff","/_astro/pt-serif-cyrillic-400-normal.B-euljER.woff2","/_astro/pt-serif-cyrillic-400-normal.D8jOFnDU.woff","/_astro/pt-serif-cyrillic-400-italic.Bicg0I0x.woff2","/_astro/pt-serif-cyrillic-400-italic.CGr2MaNX.woff","/_astro/pt-serif-cyrillic-700-normal.DvVvs_4R.woff2","/_astro/pt-serif-cyrillic-700-normal.BeN6CUoB.woff","/_astro/pt-mono-cyrillic-400-normal.CteInIPE.woff2","/_astro/pt-mono-cyrillic-400-normal.CL2xZ6Bq.woff","/_astro/media.DjBq2FYL.css","/_astro/BaseLayout.DqDftlw6.css","/_astro/CabinetLayout.d1itq6k3.css","/_astro/account.S15eYHr9.css","/_astro/profile.D1XwoDXC.css","/_astro/import.BqmPSjb0.css","/_astro/index.CChXjkR1.css","/404.html"],"buildFormat":"directory","checkOrigin":true,"actionBodySizeLimit":1048576,"serverIslandBodySizeLimit":1048576,"allowedDomains":[],"key":"a1vmyb8IG6MUL3HIZPGAL9UlEZ4P6Vk8K2/Sjorswjc=","image":{},"devToolbar":{"enabled":false,"debugInfoOutput":""},"logLevel":"info","shouldInjectCspMetaTags":false}));
					const manifestRoutes = _manifest.routes;
					
					const manifest = Object.assign(_manifest, {
					  renderers,
					  actions: () => import('./noop-entrypoint_BOlrdqWF.mjs'),
					  middleware: () => import('../virtual_astro_middleware.mjs'),
					  sessionDriver: () => import('./_virtual_astro_session-driver_DYx9Bb3p.mjs'),
					  
					  serverIslandMappings: () => import('./_virtual_astro_server-island-manifest_CQQ1F5PF.mjs'),
					  routes: manifestRoutes,
					  pageMap,
					});

const createApp$1 = ({ streaming } = {}) => {
  const app = new App(manifest, streaming);
  app.setFetchHandler(fetchable);
  return app;
};

const createApp = createApp$1;

function getFirstForwardedValue(multiValueHeader) {
  return multiValueHeader?.toString()?.split(",").map((e) => e.trim())?.[0];
}
const IP_RE = /^[0-9a-fA-F.:]{1,45}$/;
function isValidIpAddress(value) {
  return IP_RE.test(value);
}
function getValidatedIpFromHeader(headerValue) {
  const raw = getFirstForwardedValue(headerValue);
  if (raw && isValidIpAddress(raw)) {
    return raw;
  }
  return void 0;
}
function getClientIpAddress(request) {
  return getValidatedIpFromHeader(request.headers.get("x-forwarded-for"));
}

const app = createApp();
var entrypoint_default = {
  async fetch(request) {
    const url = new URL(request.url);
    const middlewareSecretHeader = request.headers.get(ASTRO_MIDDLEWARE_SECRET_HEADER);
    const hasValidMiddlewareSecret = middlewareSecretHeader === middlewareSecret;
    let realPath = void 0;
    if (hasValidMiddlewareSecret) {
      realPath = request.headers.get(ASTRO_PATH_HEADER);
    } else if (request.headers.get("x-vercel-isr") === "1") {
      realPath = url.searchParams.get(ASTRO_PATH_PARAM);
    }
    if (typeof realPath === "string") {
      url.pathname = realPath;
      request = new Request(url.toString(), {
        method: request.method,
        headers: request.headers,
        ...request.body ? { body: request.body, duplex: "half" } : {}
      });
    }
    const routeData = app.match(request);
    let locals = {};
    const astroLocalsHeader = request.headers.get(ASTRO_LOCALS_HEADER);
    if (astroLocalsHeader) {
      if (!hasValidMiddlewareSecret) {
        return new Response("Forbidden", { status: 403 });
      }
      locals = JSON.parse(astroLocalsHeader);
    }
    if (hasValidMiddlewareSecret) {
      request.headers.delete(ASTRO_MIDDLEWARE_SECRET_HEADER);
    }
    const response = await app.render(request, {
      routeData,
      clientAddress: getClientIpAddress(request),
      locals
    });
    if (app.setCookieHeaders) {
      for (const setCookieHeader of app.setCookieHeaders(response)) {
        response.headers.append("Set-Cookie", setCookieHeader);
      }
    }
    return response;
  }
};

export { types as a, entrypoint_default as e, isRemoteAllowed as i, renderComponent as r, spreadAttributes as s, typeHandlers as t };
