import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap, ScrollTrigger } from '@/config/gsap';
import { reducedMotion } from '@/config/motion';

let lenis: Lenis | null = null;

/** The page scroller while a public page is open, null when smooth scrolling is off. */
export const getLenis = () => lenis;

export const scrollToTop = () => {
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
    else window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
};

export const scrollToElement = (element: HTMLElement) => {
    if (lenis) lenis.scrollTo(element, { offset: -88 });
    else element.scrollIntoView();
};

/** Lenis on the public pages, driven by the GSAP ticker so ScrollTrigger scenes stay in step. */
const SmoothScroll = () => {
    useEffect(() => {
        let instance: Lenis | null = null;
        let tick: ((time: number) => void) | null = null;
        if (!reducedMotion()) {
            instance = new Lenis({
                // config/motion decides for the whole site (main.tsx turns motion on)
                respectReducedMotion: false,
                // select lists, modals, drawers and other inner scroll areas keep their native scroll
                allowNestedScroll: true,
                stopInertiaOnNavigate: true,
            });
            lenis = instance;
            instance.on('scroll', ScrollTrigger.update);
            tick = time => instance?.raf(time * 1000);
            gsap.ticker.add(tick);
            gsap.ticker.lagSmoothing(0);
        }

        // data arrives after the scenes are measured, so re-measure when the page grows or shrinks
        let timer = 0;
        const main = document.getElementById('main-content');
        const observer = new ResizeObserver(() => {
            window.clearTimeout(timer);
            timer = window.setTimeout(() => ScrollTrigger.refresh(), 150);
        });
        if (main) observer.observe(main);

        return () => {
            window.clearTimeout(timer);
            observer.disconnect();
            if (tick) {
                gsap.ticker.remove(tick);
                gsap.ticker.lagSmoothing(500, 33);
            }
            instance?.destroy();
            lenis = null;
        };
    }, []);
    return null;
};

export default SmoothScroll;
