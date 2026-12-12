import { existsSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { fileURLToPath } from 'node:url';

// Node 24 strips our TypeScript directly. Resolve extensionless project imports
// without transpiling dependencies through tsx (which breaks Undici's private
// constructor symbols in this pinned CLI combination).
const projectRoot = new URL('../', import.meta.url).href;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      specifier.startsWith('@/') &&
      context.parentURL?.startsWith(projectRoot) &&
      !context.parentURL.includes('/node_modules/')
    ) {
      return nextResolve(new URL(`src/${specifier.slice(2)}.ts`, projectRoot).href, context);
    }
    try {
      return nextResolve(specifier, context);
    } catch (error) {
      if (
        error.code !== 'ERR_MODULE_NOT_FOUND' ||
        !specifier.startsWith('.') ||
        !context.parentURL?.startsWith(projectRoot) ||
        context.parentURL.includes('/node_modules/')
      )
        throw error;
      const candidate = new URL(`${specifier}.ts`, context.parentURL);
      if (!existsSync(fileURLToPath(candidate))) throw error;
      return nextResolve(candidate.href, context);
    }
  },
});
