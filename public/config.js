// If the game page and the game server are on different addresses, put the server's address here,
// for example: window.GAME_SERVER = 'wss://play.cosq.in';
// Leave it empty when the server itself serves this page.
window.GAME_SERVER = location.hostname === 'rides-mumbai.vercel.app' ? 'wss://rides-mumbai.onrender.com' : '';
// Vercel only serves the page. Its preview addresses are not allowed on the game server, so play there is solo with bots.
window.SOLO_ONLY = !window.GAME_SERVER && /\.vercel\.app$/.test(location.hostname);
