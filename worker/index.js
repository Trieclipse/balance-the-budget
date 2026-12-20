import { handleOgMeta } from "./og-meta.js";
import { renderOgImage } from "./og-image.js";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/og-image") {
      return renderOgImage(request, ctx);
    }

    if (path === "/" || path === "/index.html") {
      return handleOgMeta(request, env);
    }

    return env.ASSETS.fetch(request);
  }
};
