import { useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Zoom from '@mui/material/Zoom';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CardGiftcardIcon from '@mui/icons-material/CardGiftcard';
import LogoutIcon from '@mui/icons-material/Logout';
import QuestionMarkIcon from '@mui/icons-material/QuestionMark';
import type { Participant } from '../data/participants';
import type { Wish } from '../data/wishlists';
import { WishlistDialog } from './WishlistDialog';

interface Props {
  giver: Participant;
  receiver: Participant;
  giverWishes: Wish[];
  receiverWishes: Wish[];
  onAddWish: (text: string) => void;
  onRemoveWish: (wishId: string) => void;
  onLogout: () => void;
}

const PHOTO = { xs: 112, sm: 128 };

function PhotoButton({
  person,
  label,
  hint,
  color,
  onClick,
}: {
  person: Participant;
  label: string;
  hint: string;
  color: 'primary' | 'secondary';
  onClick: () => void;
}) {
  return (
    <Stack alignItems="center" spacing={1} sx={{ width: PHOTO }}>
      <ButtonBase
        onClick={onClick}
        aria-label={label}
        sx={{
          borderRadius: '50%',
          transition: 'transform .15s',
          '&:hover, &.Mui-focusVisible': { transform: 'scale(1.05)' },
        }}
      >
        <Avatar
          src={person.photo}
          alt=""
          sx={{ width: PHOTO, height: PHOTO, border: 5, borderColor: `${color}.main`, boxShadow: 4 }}
        />
      </ButtonBase>
      <Typography variant="caption" color="text.secondary" lineHeight={1.2}>
        {hint}
      </Typography>
    </Stack>
  );
}

export function AssignmentCard({
  giver,
  receiver,
  giverWishes,
  receiverWishes,
  onAddWish,
  onRemoveWish,
  onLogout,
}: Props) {
  const [revealed, setRevealed] = useState(false);
  const [openList, setOpenList] = useState<'mine' | 'theirs' | null>(null);

  return (
    <Card elevation={8}>
      <CardContent sx={{ p: { xs: 3, sm: 4 } }}>
        <Stack spacing={3} alignItems="center" textAlign="center">
          <Stack spacing={0.5}>
            <Typography variant="h4" component="h1" color="primary">
              Ciao {giver.name}!
            </Typography>
            <Typography color="text.secondary">Quest'anno farai il regalo a…</Typography>
          </Stack>

          <Stack direction="row" alignItems="flex-start" justifyContent="center" spacing={{ xs: 1, sm: 2 }}>
            <PhotoButton
              person={giver}
              label="Apri la mia lista dei desideri"
              hint="Tocca per la tua lista"
              color="primary"
              onClick={() => setOpenList('mine')}
            />
            <ArrowForwardIcon color="action" sx={{ alignSelf: 'center', mb: 3 }} />
            {revealed ? (
              <Zoom in>
                <div>
                  <PhotoButton
                    person={receiver}
                    label={`Apri la lista dei desideri di ${receiver.name}`}
                    hint="Tocca per i suoi desideri"
                    color="secondary"
                    onClick={() => setOpenList('theirs')}
                  />
                </div>
              </Zoom>
            ) : (
              <Stack alignItems="center" spacing={1} sx={{ width: PHOTO }}>
                <Avatar sx={{ width: PHOTO, height: PHOTO, bgcolor: 'grey.300', boxShadow: 4 }}>
                  <QuestionMarkIcon sx={{ fontSize: 56, color: 'grey.600' }} />
                </Avatar>
              </Stack>
            )}
          </Stack>

          {revealed ? (
            <Stack spacing={1}>
              <Typography variant="h3" component="p" color="secondary" data-testid="receiver-name">
                {receiver.name}
              </Typography>
              <Typography color="text.secondary">Mi raccomando: acqua in bocca! 🤫</Typography>
            </Stack>
          ) : (
            <Button
              variant="contained"
              color="secondary"
              size="large"
              startIcon={<CardGiftcardIcon />}
              onClick={() => setRevealed(true)}
              sx={{ px: 4, py: 1.5, fontSize: '1.1rem' }}
            >
              Scopri
            </Button>
          )}

          <Button variant="text" startIcon={<LogoutIcon />} onClick={onLogout}>
            Esci
          </Button>
        </Stack>
      </CardContent>

      <WishlistDialog
        open={openList === 'mine'}
        owner={giver}
        wishes={giverWishes}
        editable
        onAdd={onAddWish}
        onRemove={onRemoveWish}
        onClose={() => setOpenList(null)}
      />
      <WishlistDialog
        open={openList === 'theirs'}
        owner={receiver}
        wishes={receiverWishes}
        editable={false}
        onClose={() => setOpenList(null)}
      />
    </Card>
  );
}
