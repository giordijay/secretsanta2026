import { useEffect, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RedeemIcon from '@mui/icons-material/Redeem';
import { addWish, getWishes, removeWish, type Person, type Wish } from '../api';
import { photos } from '../data/participants';

const MAX_LENGTH = 200;

interface Props {
  open: boolean;
  owner: Person;
  /** true = è la propria lista: si possono aggiungere e cancellare desideri */
  editable: boolean;
  onClose: () => void;
}

export function WishlistDialog({ open, owner, editable, onClose }: Props) {
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  // Ricarica la lista a ogni apertura, così si vedono anche le modifiche fatte da altri dispositivi
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setWishes(null);
    setError(null);
    getWishes(owner.id)
      .then((list) => !cancelled && setWishes(list))
      .catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [open, owner.id]);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || saving) return;
    setSaving(true);
    setError(null);
    try {
      const wish = await addWish(text);
      setWishes((prev) => [...(prev ?? []), wish]);
      setDraft('');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(wish: Wish) {
    setError(null);
    const previous = wishes;
    setWishes((prev) => prev?.filter((w) => w.id !== wish.id) ?? null); // aggiornamento ottimistico
    try {
      await removeWish(wish.id);
    } catch (err) {
      setWishes(previous);
      setError((err as Error).message);
    }
  }

  const title = editable ? 'La mia lista dei desideri' : `La lista di ${owner.name}`;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="wishlist-title">
      <DialogTitle id="wishlist-title" component="div">
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar src={photos[owner.id]} alt="" />
          <Typography variant="h6" component="h2">
            {title}
          </Typography>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        {wishes === null && !error && (
          <Box display="flex" justifyContent="center" py={2}>
            <CircularProgress size={28} aria-label="Caricamento desideri" />
          </Box>
        )}

        {wishes?.length === 0 && (
          <Typography color="text.secondary" textAlign="center" py={2}>
            {editable ? 'Non hai ancora aggiunto desideri.' : `${owner.name} non ha ancora espresso desideri.`}
          </Typography>
        )}

        {wishes && wishes.length > 0 && (
          <List dense aria-label={title}>
            {wishes.map((w) => (
              <ListItem
                key={w.id}
                disableGutters
                secondaryAction={
                  editable && (
                    <IconButton edge="end" aria-label={`Cancella ${w.text}`} onClick={() => handleRemove(w)}>
                      <DeleteOutlineIcon />
                    </IconButton>
                  )
                }
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <RedeemIcon color="primary" fontSize="small" />
                </ListItemIcon>
                <ListItemText primary={w.text} sx={{ overflowWrap: 'anywhere' }} />
              </ListItem>
            ))}
          </List>
        )}

        {editable && wishes !== null && (
          <Box component="form" onSubmit={handleAdd} mt={2}>
            <Stack direction="row" spacing={1}>
              <TextField
                label="Nuovo desiderio"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                size="small"
                fullWidth
                autoFocus
                slotProps={{ htmlInput: { maxLength: MAX_LENGTH } }}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={!draft.trim() || saving}
                startIcon={<AddIcon />}
              >
                Aggiungi
              </Button>
            </Stack>
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Chiudi</Button>
      </DialogActions>
    </Dialog>
  );
}
