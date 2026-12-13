import { bindings } from './cloudflare.mjs';
import { refresh } from '../src/report.js';

try {
  console.log(await refresh(bindings(process.env), Date.now(), fetch, true));
} catch {
  console.error('First run failed. Check Cloudflare API access and public GitHub availability.');
  process.exitCode = 1;
}
