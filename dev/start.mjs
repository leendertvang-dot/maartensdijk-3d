import { context } from 'esbuild';
import { bouwopties } from './bouwopties.mjs';

const bouw = await context(bouwopties);
const { port } = await bouw.serve({
  host: '127.0.0.1',
  port: Number(process.env.DEV_POORT || 8081),
  servedir: 'public',
});
console.log('Werkplaats op http://127.0.0.1:' + port + '/dev/');
