import './styles/showcase.css';
import { SceneManager } from './engine/sceneManager.js';
import { slideRegistry } from './slides/registry.js';

const canvas = document.getElementById('webgl-canvas');
const manager = new SceneManager({
  canvas,
  slides: slideRegistry,
});

manager.start().catch((error) => {
  document.getElementById('nav-hint-text').textContent = error.message;
  console.error(error);
});
