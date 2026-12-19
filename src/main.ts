import './ui/ui.css';
import { registerSW } from 'virtual:pwa-register';
import { Game } from './core/Game';

registerSW({ immediate: true });

const root = document.getElementById('app')!;
const game = new Game(root);
game.start();
// Debug: Spiel in der Konsole erreichbar
if (new URLSearchParams(location.search).get('debug') === '1') (window as unknown as { game: Game }).game = game;
