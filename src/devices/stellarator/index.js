import {presentationModes} from './structural.js';
import {content} from './content.js';
import {figure} from './presentation.js';
import {panel} from './panel.js';
import {buildModel} from './model.js';
export default {...content,presentationModes,figure,panel,build:buildModel};
