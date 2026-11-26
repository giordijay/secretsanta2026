import { useState, type FormEvent } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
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
import type { Participant } from '../data/participants';
import type { Wish } from '../data/wishlists';

interface Props {
  open: boolean;
  owner: Participant;
  wishes: Wish[];
  /** true = è la propria lista: si possono aggiungere e cancellare desideri */
  editable: boolean;
  onAdd?: (text: string) => void;
  onRemove?: (wishId: string) => void;
  onClose: () => void;
}

export function WishlistDialog({ open, owner, wishes, editable, onAdd, onRemove, onClose }: Props) {
  const [draft, setDraft] = useState('');

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onAdd?.(text);
    setDraft('');
  }

  const title = editable ? 'La mia lista dei desideri' : `La lista di ${owner.name}`;

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" aria-labelledby="wishlist-title">
      <DialogTitle id="wishlist-title" component="div">
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Avatar src={owner.photo} alt="" />
          <Typography variant="h6" component="h2">
            {title}
          </Typography>
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        {wishes.length === 0 ? (
          <Typography color="text.secondary" textAlign="center" py={2}>
            {editable ? 'Non hai ancora aggiunto desideri.' : `${owner.name} non ha ancora espresso desideri.`}
          </Typography>
        ) : (
          <List dense aria-label={title}>
            {wishes.map((w) => (
              <ListItem
                key={w.id}
                disableGutters
                secondaryAction={
                  editable && (
                    <IconButton edge="end" aria-label={`Cancella ${w.text}`} onClick={() => onRemove?.(w.id)}>
                      <DeleteOutlineIcon />
                    </IconButton>
                  )
                }
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <RedeemIcon color="primary" fontSize="small" />
                </ListItemIcon>
                <ListItemText primary={w.text} />
              </ListItem>
            ))}
          </List>
        )}

        {editable && (
          <Box component="form" onSubmit={handleAdd} mt={2}>
            <Stack direction="row" spacing={1}>
              <TextField
                label="Nuovo desiderio"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                size="small"
                fullWidth
                autoFocus
              />
              <Button type="submit" variant="contained" disabled={!draft.trim()} startIcon={<AddIcon />}>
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
