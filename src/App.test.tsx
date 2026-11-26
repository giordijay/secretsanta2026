import { render, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from './App';

async function doLogin(username: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText(/username/i), username);
  await user.type(screen.getByLabelText(/^password/i), password);
  await user.click(screen.getByRole('button', { name: /entra/i }));
  return user;
}

describe('App', () => {
  it('login → scopri → nome giusto → esci', async () => {
    render(<App />);
    const user = await doLogin('Tony', 'padre');

    expect(screen.getByRole('heading', { name: /ciao antonio/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /scopri/i }));
    expect(screen.getByTestId('receiver-name')).toHaveTextContent('Luca');

    await user.click(screen.getByRole('button', { name: /esci/i }));
    expect(screen.getByRole('button', { name: /entra/i })).toBeInTheDocument();
    expect(sessionStorage.getItem('santaUser')).toBeNull();
  });

  it('mostra errore con credenziali sbagliate', async () => {
    render(<App />);
    await doLogin('admin', 'sbagliata');
    expect(screen.getByRole('alert')).toHaveTextContent(/non corretti/i);
  });

  it('cliccando sul sorteggiato mostra la sua lista, in sola lettura', async () => {
    render(<App />);
    const user = await doLogin('Tony', 'padre');
    expect(screen.queryByRole('button', { name: /lista dei desideri di luca/i })).toBeNull();

    await user.click(screen.getByRole('button', { name: /scopri/i }));
    await user.click(screen.getByRole('button', { name: /lista dei desideri di luca/i }));

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Tastiera meccanica')).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/nuovo desiderio/i)).toBeNull();
    expect(within(dialog).queryByRole('button', { name: /cancella/i })).toBeNull();
  });

  it('nella propria lista si aggiunge e si cancella un desiderio, visibile a chi regala', async () => {
    render(<App />);
    const user = await doLogin('admin', 'admin');

    await user.click(screen.getByRole('button', { name: /apri la mia lista/i }));
    let dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/nuovo desiderio/i), 'Sciarpa rossa{Enter}');
    expect(within(dialog).getByText('Sciarpa rossa')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Cancella Tastiera meccanica' }));
    expect(within(dialog).queryByText('Tastiera meccanica')).toBeNull();

    await user.click(within(dialog).getByRole('button', { name: /chiudi/i }));
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    await user.click(screen.getByRole('button', { name: /esci/i }));

    // Antonio regala a Luca e vede la lista aggiornata (finché la pagina resta aperta)
    await doLogin('Tony', 'padre');
    await user.click(screen.getByRole('button', { name: /scopri/i }));
    await user.click(screen.getByRole('button', { name: /lista dei desideri di luca/i }));
    dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Sciarpa rossa')).toBeInTheDocument();
    expect(within(dialog).queryByText('Tastiera meccanica')).toBeNull();
  });

  it('ripristina la sessione dopo il ricaricamento', () => {
    sessionStorage.setItem('santaUser', 'rosa');
    render(<App />);
    expect(screen.getByRole('heading', { name: /ciao rosa/i })).toBeInTheDocument();
  });
});
