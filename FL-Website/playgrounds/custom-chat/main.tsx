import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import '../../app/styles/tokens.css';
import '../../app/styles/global.css';
import '../../app/styles/hero-foundation.css';
import { CustomChat } from '../../app/components/custom-chat/CustomChat';
import './style.css';

createRoot(document.querySelector('#root')!).render(
  <BrowserRouter>
    <main>
      <h1 className="sr-only">From a chat to a gift</h1>
      <CustomChat />
    </main>
  </BrowserRouter>,
);
