import './styles.css';
import { GameApp } from './GameApp';

const app = new GameApp();

if (import.meta.hot) {
  import.meta.hot.dispose(() => app.destroy());
}
