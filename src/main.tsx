//
//                   /\_____/\
//                  /  o   o  \
//                 ( ==  ^  == )
//                  )         (
//                 (           )
//                ( (  )   (  ) )
//               (__(__)___(__)__)
//
//   Falinn glaðningur: Jólakötturinn.
//   Hann dregur líka bara eitt spil á dag. Annars verður hann fúll.
//

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/fonts.css';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Falinn glaðningur: kveðja í console fyrir þá sem kíkja undir húddið
console.log(
  '%c' + String.raw`
     (
    ) )
   ( ( )
    \ /
    .|.
   |   |
   |   |
   |   |
   |   |
 __|___|__
'~~~~~~~~~'
` + '\n\n%cGleðileg jól! Spilin spáðu því að þú myndir kíkja hingað. Fleiri glaðningar leynast í Jólahorninu.',
  'color:#e2b865;font-family:ui-monospace,monospace;line-height:1.25',
  'font-size:13px',
);
