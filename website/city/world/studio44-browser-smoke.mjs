import { pathToFileURL } from 'node:url';
await import(pathToFileURL(process.cwd() + '/tests/studio44-smoke.mjs').href);
