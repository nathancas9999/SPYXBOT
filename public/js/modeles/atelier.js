// Tâche de fond : modèle les habitants sans figer le jeu.
import { corps, tete } from './morpho.js';
onmessage = ({ data: { cle, genre, o } }) => { const b = genre === 'corps' ? corps(o) : tete(o); postMessage({ cle, genre, b }, [b.pos, b.nor, b.cou, b.ind, b.si, b.sw, b.zones, b.mix, b.tei, b.bou].filter(Boolean).map(a => a.buffer)); };
