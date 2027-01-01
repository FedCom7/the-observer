import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SpoilerProvider } from './components/common';
import { FilmSheet } from './components/FilmSheet';
import { PeekHost } from './components/Peek';
import { MatchSheet } from './components/MatchSheet';
import { applyLook } from './core/look';
import { DataProvider } from './core/store';
import './styles/app.css';
import './styles/hub.css';
import { ControlRoom } from './views/ControlRoom';

applyLook();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DataProvider>
      <SpoilerProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
          <Routes>
            <Route path="/" element={<ControlRoom />}>
              <Route path="p/:id" element={null} />
              <Route path="live" element={null} />
              <Route path="game/:sport/:league/:id" element={null} />
              <Route path="center" element={null} />
            </Route>
          </Routes>
          <FilmSheet />
          <MatchSheet />
          <PeekHost />
        </BrowserRouter>
      </SpoilerProvider>
    </DataProvider>
  </StrictMode>,
);
