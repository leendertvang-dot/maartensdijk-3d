import { Motor } from '../src/motor.js';
import { Rit } from '../src/rit.js';
import { EigenFiets } from '../src/eigenfiets.js';
import { start } from './werkplaats.js';
start(Motor, Rit, EigenFiets).catch((e) => {
  document.querySelector('output').textContent = 'Laden mislukt. ' + e.message;
  console.error(e);
});
