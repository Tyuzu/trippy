import '../css/styles.css';
import { bootstrap } from './app';

const root = document.getElementById('app');

if (!root) {
  throw new Error('App root not found');
}

void bootstrap(root);
