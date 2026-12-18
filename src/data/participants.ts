// Solo dati pubblici: nomi e foto. Credenziali e abbinamenti stanno nel database (D1).
import antonio from '../assets/participants/Antonio.jpg';
import daniela from '../assets/participants/Daniela.jpg';
import enrico from '../assets/participants/Enrico.jpg';
import francesca from '../assets/participants/Francesca.jpg';
import ilaria from '../assets/participants/Ilaria.jpg';
import luca from '../assets/participants/Luca.jpg';
import rosa from '../assets/participants/Rosa.jpg';

export type ParticipantId =
  | 'luca'
  | 'francesca'
  | 'daniela'
  | 'ilaria'
  | 'rosa'
  | 'antonio'
  | 'enrico';

export const photos: Record<ParticipantId, string> = {
  luca,
  francesca,
  daniela,
  ilaria,
  rosa,
  antonio,
  enrico,
};
