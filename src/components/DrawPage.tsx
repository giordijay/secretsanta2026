import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Zoom from '@mui/material/Zoom';
import CasinoIcon from '@mui/icons-material/Casino';
import DeleteIcon from '@mui/icons-material/Delete';
import LogoutIcon from '@mui/icons-material/Logout';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';
import QuestionMarkIcon from '@mui/icons-material/QuestionMark';
import { clearDraw, startDraw, type Draw, type Person } from '../api';
import { photos } from '../data/participants';

interface Props {
  onLogout: () => void;
}

type Phase =
  | { name: 'start' }
  | { name: 'turn'; order: Person[]; index: number; revealed: boolean; expiresAt: number }
  | { name: 'bye'; expiresAt: number };

const PHOTO = 160;

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

export function DrawPage({ onLogout }: Props) {
  const [phase, setPhase] = useState<Phase>({ name: 'start' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const launch = () =>
    run(async () => {
      // Se esiste già un ordine ancora valido il server restituisce quello: il sorteggio non cambia
      const draw: Draw = await startDraw();
      if (!draw.order || !draw.expiresAt) throw new Error('Nessun ordine disponibile');
      setPhase({ name: 'turn', order: draw.order, index: 0, revealed: false, expiresAt: draw.expiresAt });
    });

  const discard = () =>
    run(async () => {
      await clearDraw();
      setPhase({ name: 'start' });
    });

  let body;
  if (phase.name === 'start') {
    body = (
      <>
        <Stack spacing={0.5}>
          <Typography fontSize={48} lineHeight={1} aria-hidden>
            🎅
          </Typography>
          <Typography variant="h4" component="h1" color="primary">
            Chi consegna per primo?
          </Typography>
          <Typography color="text.secondary">
            Scopriamo uno alla volta l'ordine di consegna dei regali. Ricorda: si vede solo chi consegna, non a chi!
          </Typography>
        </Stack>
        <Button
          variant="contained"
          color="secondary"
          size="large"
          startIcon={<CasinoIcon />}
          onClick={launch}
          disabled={busy}
          sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
        >
          Lancia il sorteggio
        </Button>
      </>
    );
  } else if (phase.name === 'turn') {
    const { order, index, revealed, expiresAt } = phase;
    const person = order[index];
    const last = index === order.length - 1;
    body = (
      <>
        <Stack spacing={1} width="100%">
          <Typography color="text.secondary">
            Consegna {index + 1} di {order.length}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={((index + (revealed ? 1 : 0)) / order.length) * 100}
            aria-label="Avanzamento"
          />
        </Stack>

        {revealed ? (
          <Zoom in key={person.id}>
            <Stack alignItems="center" spacing={1.5}>
              <Avatar
                src={photos[person.id]}
                alt=""
                sx={{ width: PHOTO, height: PHOTO, border: 6, borderColor: 'secondary.main', boxShadow: 4 }}
              />
              <Typography variant="h3" component="p" color="secondary" data-testid="giver-name">
                {person.name}
              </Typography>
              <Typography color="text.secondary">è il momento di consegnare il regalo! 🎁</Typography>
            </Stack>
          </Zoom>
        ) : (
          <Stack alignItems="center" spacing={1.5}>
            <Avatar sx={{ width: PHOTO, height: PHOTO, bgcolor: 'grey.300', boxShadow: 4 }}>
              <QuestionMarkIcon sx={{ fontSize: 80, color: 'grey.600' }} />
            </Avatar>
            <Typography color="text.secondary">Chi sarà il prossimo a consegnare?</Typography>
          </Stack>
        )}

        {revealed ? (
          <Button
            variant="contained"
            size="large"
            endIcon={<NavigateNextIcon />}
            onClick={() =>
              setPhase(last ? { name: 'bye', expiresAt } : { ...phase, index: index + 1, revealed: false })
            }
          >
            {last ? 'Fine' : 'Avanti'}
          </Button>
        ) : (
          <Button
            variant="contained"
            color="secondary"
            size="large"
            startIcon={<CasinoIcon />}
            onClick={() => setPhase({ ...phase, revealed: true })}
            sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
          >
            Scopri
          </Button>
        )}
      </>
    );
  } else {
    body = (
      <>
        <Stack spacing={1}>
          <Typography fontSize={48} lineHeight={1} aria-hidden>
            🎄
          </Typography>
          <Typography variant="h4" component="h1" color="primary">
            Buone feste a tutti!
          </Typography>
          <Typography color="text.secondary">
            Il sorteggio è finito: grazie e buon Natale! L'ordine resta salvato fino alle {hhmm(phase.expiresAt)}, così
            puoi rivederlo rilanciando il sorteggio. Vuoi cancellarlo subito?
          </Typography>
        </Stack>
        <Button
          variant="contained"
          color="secondary"
          startIcon={<DeleteIcon />}
          onClick={discard}
          disabled={busy}
        >
          Cancella l'ordine
        </Button>
        <Button variant="outlined" onClick={() => setPhase({ name: 'start' })} disabled={busy}>
          Tieni l'ordine fino a scadenza
        </Button>
      </>
    );
  }

  return (
    <Card elevation={8}>
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3} alignItems="center" textAlign="center">
          {error && (
            <Alert severity="error" sx={{ width: '100%' }}>
              {error}
            </Alert>
          )}
          {body}
          <Button variant="text" startIcon={<LogoutIcon />} onClick={onLogout}>
            Esci
          </Button>
        </Stack>
      </CardContent>
    </Card>
  );
}
