import {presentationModes} from './structural.js';
import { content } from './content.js';
import { figure } from './presentation.js';
import { buildModel } from './model.js';
import { panel } from './panel.js';
export default { ...content,presentationModes, figure, panel, build:buildModel };
