// If the game page and the game server are on different addresses, put the server's address here,
// for example: window.GAME_SERVER = 'wss://play.cosq.in';
// Leave it empty when the server itself serves this page.
window.GAME_SERVER = '';
// Vercel only serves the page; it cannot run the always-on game server. Without a GAME_SERVER, play there is solo with bots.
window.SOLO_ONLY = !window.GAME_SERVER && /\.vercel\.app$/.test(location.hostname);
