import { createRoot } from 'react-dom/client';
import { SceneLab } from './SceneLab';
import { installSceneMeter } from './scene-meter';
import '../fonts.css';
const container = document.getElementById('app');
if (!container) throw new Error('Scene lab root is missing');
installSceneMeter();
createRoot(container).render(<SceneLab />);
