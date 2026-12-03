import CMS from '@sveltia/cms';
import {registerXiumi} from './xiumi-field.js';
import {registerLayoutPreview} from './layout-preview.js';
export async function init(options){registerXiumi();registerLayoutPreview();return CMS.init(options);}
