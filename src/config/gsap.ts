import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, SplitText, MotionPathPlugin, useGSAP);

// Things glide in like the paper plane landing: a fast start and a long settle.
export const GLIDE = 'expo.out';

export { gsap, ScrollTrigger, SplitText, useGSAP };
