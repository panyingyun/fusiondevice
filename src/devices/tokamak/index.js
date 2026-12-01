import { presentationModes } from './structural.js';
import { content } from './content.js';
import { figure } from './presentation.js';
import { buildModel } from './model.js';
export default { ...content, figure, presentationModes, build: buildModel };
