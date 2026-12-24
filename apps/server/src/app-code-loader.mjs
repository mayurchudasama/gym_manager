// Lets Node load the shared business rules (packages/domain/src, imported as @gym/domain/...) as-is: they are
// written React Native style, with imports without file extensions, so "./foo" is resolved to "./foo.ts" there.
// Node finds the package through the workspace link and loads it from its real path, so type stripping works.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';

const DOMAIN_SRC = '/packages/domain/src/';
const hasExtension = specifier => /\.[cm]?[jt]sx?$|\.json$/.test(specifier);

export async function resolve(specifier, context, next) {
  const fromDomain = context.parentURL?.includes(DOMAIN_SRC);
  if (fromDomain && (specifier.startsWith('./') || specifier.startsWith('../')) && !hasExtension(specifier)) {
    for (const suffix of ['.ts', '/index.ts']) {
      const url = new URL(specifier + suffix, context.parentURL);
      if (fs.existsSync(fileURLToPath(url))) return next(url.href, context);
    }
  }
  return next(specifier, context);
}
