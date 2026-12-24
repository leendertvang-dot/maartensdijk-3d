// Op de telefoon speel je liefst liggend. Waar de browser het toelaat gaat de pagina op volledig scherm en wordt de stand
// vastgezet. Kan dat niet, zoals op de iPhone, dan vraagt het blokje #draai om de telefoon te draaien.
const telefoon = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;

/** aanroepen vanuit een tik van de speler, anders weigert de browser */
export async function zetLiggend() {
  if (!telefoon) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await screen.orientation.lock('landscape');
  } catch {}
}
const blok = document.querySelector('#draai');
blok.querySelector('button').onclick = () => (blok.hidden = true);
