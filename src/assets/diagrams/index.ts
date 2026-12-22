import sampleAQ23 from './sample-a-q23.svg';
import sampleBQ23 from './sample-b-q23.svg';
import sampleCQ23 from './sample-c-q23.svg';
import sampleCQ24 from './sample-c-q24.svg';
import sampleCQ31 from './sample-c-q31.svg';
import sampleCQ32 from './sample-c-q32.svg';

/**
 * All official question diagrams bundled locally as static SVGs (zero CDN).
 */
export const BUNDLED_DIAGRAMS: Record<string, string> = {
  'sample-a-q23': sampleAQ23,
  'sample-b-q23': sampleBQ23,
  'sample-c-q23': sampleCQ23,
  'sample-c-q24': sampleCQ24,
  'sample-c-q31': sampleCQ31,
  'sample-c-q32': sampleCQ32,
};
