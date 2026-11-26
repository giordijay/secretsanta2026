import { useState } from 'react';
import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import { AssignmentCard } from './components/AssignmentCard';
import { LoginForm } from './components/LoginForm';
import { Snow } from './components/Snow';
import { clearSession, loadSession, saveSession } from './auth';
import { byId, type Participant, type ParticipantId } from './data/participants';
import { createMockWishlists, newWishId, type Wishlists } from './data/wishlists';

export default function App() {
  const [user, setUser] = useState<Participant | null>(loadSession);
  // Nessun database: le liste vivono solo in memoria e si azzerano ricaricando la pagina.
  const [wishlists, setWishlists] = useState<Wishlists>(createMockWishlists);

  function addWish(owner: ParticipantId, text: string) {
    setWishlists((prev) => ({ ...prev, [owner]: [...prev[owner], { id: newWishId(), text }] }));
  }

  function removeWish(owner: ParticipantId, wishId: string) {
    setWishlists((prev) => ({ ...prev, [owner]: prev[owner].filter((w) => w.id !== wishId) }));
  }

  function handleLogin(u: Participant) {
    saveSession(u);
    setUser(u);
  }

  function handleLogout() {
    clearSession();
    setUser(null);
  }

  return (
    <Box
      sx={{
        minHeight: '100dvh',
        display: 'flex',
        alignItems: 'center',
        py: 4,
        background: 'radial-gradient(ellipse at top, #1f5c3f 0%, #0f2f22 60%, #08190f 100%)',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <Snow />
      <Container maxWidth="xs" sx={{ position: 'relative', zIndex: 1 }}>
        {user ? (
          <AssignmentCard
            key={user.id}
            giver={user}
            receiver={byId[user.giftTo]}
            giverWishes={wishlists[user.id]}
            receiverWishes={wishlists[user.giftTo]}
            onAddWish={(text) => addWish(user.id, text)}
            onRemoveWish={(wishId) => removeWish(user.id, wishId)}
            onLogout={handleLogout}
          />
        ) : (
          <LoginForm onLogin={handleLogin} />
        )}
      </Container>
    </Box>
  );
}
