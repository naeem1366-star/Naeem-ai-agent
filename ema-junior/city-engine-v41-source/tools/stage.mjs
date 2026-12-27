// Launch an isolated local test preset using only synthetic residents.
import { launch } from '../server/main.mjs';
const stage = process.argv[2];
if (!/^[0-4]$/.test(stage)) throw Error('node tools/stage.mjs 0|1|2|3|4');
const port = 5200 + Number(stage);
const service = launch({ IMA_MODE: 'demo', IMA_DB: `data/lab-${stage}.sqlite`, IMA_LIFE: stage });
service.listen(port, '127.0.0.1', () =>
  console.log(`EMA Junior | TEST ${stage} | http://127.0.0.1:${port}/`),
);
