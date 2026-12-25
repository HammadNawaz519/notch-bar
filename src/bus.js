/* Drives the REAL Dalu island running inside the fixed iframe
   (public/dalu/island.html + site_bridge.js). One iframe, one live notch. */
let frame = null;
export const setIframe = (f) => { frame = f; };
export const getIframe = () => frame;
export const isReady = () => !!(frame && frame.contentWindow);

const post = (msg) => {
  if (frame && frame.contentWindow) frame.contentWindow.postMessage(Object.assign({ src: 'notchsite' }, msg), '*');
};

export const open = (page) => post({ cmd: 'open', page });
export const flash = (page) => post({ cmd: 'flash', page });
export const story = (stage) => post({ cmd: 'story', stage });
export const unpin = () => post({ cmd: 'unpin' });
export const play = () => post({ cmd: 'play' });
export const seek = (pos) => post({ cmd: 'seek', pos });
export const nextTrack = () => post({ cmd: 'track' });
export const glass = (on) => post({ cmd: 'glass', on });
export const slim = (on) => post({ cmd: 'slim', on });
export const move = (x) => post({ cmd: 'move', x });
export const home = () => post({ cmd: 'home' });
export const call = (phase) => post({ cmd: 'call', phase });
export const peek = (title) => post({ cmd: 'peek', title });

/* wait for the island app inside the iframe to finish booting */
export function whenReady(delay = 2500) {
  return new Promise((res) => {
    const t0 = Date.now();
    const iv = setInterval(() => {
      if (frame && frame.contentWindow) {
        frame.contentWindow.postMessage({ src: 'notchsite', cmd: 'ping', ready: true }, '*');
      }
      if (Date.now() - t0 > delay) { clearInterval(iv); res(); }
    }, 300);
  });
}
