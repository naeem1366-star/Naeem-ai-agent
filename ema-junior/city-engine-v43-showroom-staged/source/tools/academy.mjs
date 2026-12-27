import { launch } from '../server/main.mjs';
const port = Number(process.env.PORT || 5280),
  host = process.env.HOST || '127.0.0.1';
launch({ IMA_LIFE: 4, IMA_MODE: 'demo', IMA_ACADEMY: '1', IMA_DB: ':memory:' }).listen(port, host, () =>
  console.log(`Academy preview http://${host}:${port}/`),
);
