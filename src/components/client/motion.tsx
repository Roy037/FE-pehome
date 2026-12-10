import { CSSProperties, memo, RefObject, useRef } from 'react';
import { GLIDE, gsap, ScrollTrigger, SplitText, useGSAP } from '@/config/gsap';
import { reducedMotion } from '@/config/motion';

const finePointer = () => window.matchMedia('(pointer: fine)').matches;

/** Height of the sticky site header, so pinned scenes start right under it. */
export const headerHeight = () => document.querySelector('header')?.offsetHeight ?? 0;

/**
 * Words of every `[data-words]` heading rise out of a mask when it scrolls in (the "vertical cut
 * reveal" from 21st.dev, built on GSAP SplitText like React Bits' SplitText). Headings already on
 * screen play right away. Pass the data a heading waits for as `deps`.
 */
export const useWordReveal = (deps: unknown[] = []) => {
    useGSAP(
        () => {
            if (reducedMotion()) return;
            gsap.utils.toArray<HTMLElement>('[data-words]').forEach(el => {
                SplitText.create(el, {
                    type: 'words',
                    mask: 'words',
                    wordsClass: 'split-word',
                    autoSplit: true,
                    onSplit: self =>
                        gsap.from(self.words, {
                            yPercent: 120,
                            duration: 1.1,
                            ease: GLIDE,
                            stagger: 0.055,
                            scrollTrigger: { trigger: el, start: 'top 88%', once: true },
                        }),
                });
            });
        },
        { dependencies: deps, revertOnUpdate: true },
    );
};

/**
 * Items land in small waves as they scroll in: up from below with a slight tilt that settles,
 * like the paper plane touching down. Pass the data the items come from as `deps`.
 */
export const useBatchReveal = (scope: RefObject<HTMLElement>, selector: string, deps: unknown[] = []) => {
    useGSAP(
        () => {
            if (!scope.current || reducedMotion()) return;
            const items = gsap.utils.toArray<HTMLElement>(selector, scope.current);
            if (!items.length) return;
            gsap.set(items, { autoAlpha: 0, y: 44, rotate: -1.4, transformOrigin: '0% 100%' });
            ScrollTrigger.batch(items, {
                start: 'top 92%',
                once: true,
                onEnter: batch =>
                    gsap.to(batch, {
                        autoAlpha: 1,
                        y: 0,
                        rotate: 0,
                        duration: 0.95,
                        ease: GLIDE,
                        stagger: 0.08,
                        overwrite: true,
                        clearProps: 'transform,visibility,opacity',
                    }),
            });
        },
        { scope, dependencies: deps, revertOnUpdate: true },
    );
};

/**
 * The element leans toward a nearby pointer and springs back when it leaves (React Bits' Magnet,
 * on gsap.quickTo). Call inside a GSAP context; returns the listener cleanup.
 */
export const magnet = (el: HTMLElement, { reach = 60, strength = 0.3 } = {}) => {
    if (reducedMotion() || !finePointer()) return undefined;
    const xTo = gsap.quickTo(el, 'x', { duration: 0.5, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.5, ease: 'power3.out' });
    let pulled = false;
    let release: gsap.core.Tween | null = null;
    const move = (event: PointerEvent) => {
        const rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width / 2 - Number(gsap.getProperty(el, 'x'));
        const cy = rect.top + rect.height / 2 - Number(gsap.getProperty(el, 'y'));
        const dx = event.clientX - cx;
        const dy = event.clientY - cy;
        const near = Math.abs(dx) < rect.width / 2 + reach && Math.abs(dy) < rect.height / 2 + reach;
        if (near) {
            release?.kill();
            release = null;
            pulled = true;
            xTo(dx * strength);
            yTo(dy * strength);
        } else if (pulled) {
            pulled = false;
            release = gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' });
        }
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
};

export const useMagnet = (
    ref: RefObject<HTMLElement>,
    options?: { reach?: number; strength?: number },
    deps: unknown[] = [],
) => {
    useGSAP(() => (ref.current ? magnet(ref.current, options) : undefined), {
        scope: ref,
        dependencies: deps,
        revertOnUpdate: true,
    });
};

/** The `[data-banner]` background drifts down slower than the page while the banner scrolls away. */
export const useBannerParallax = (scope: RefObject<HTMLElement>, deps: unknown[] = []) => {
    useGSAP(
        () => {
            const banner = scope.current?.querySelector<HTMLElement>('[data-banner]');
            if (!banner || reducedMotion()) return;
            gsap.fromTo(
                banner,
                { backgroundPositionY: '38%' },
                {
                    backgroundPositionY: '16%',
                    ease: 'none',
                    scrollTrigger: {
                        trigger: banner,
                        start: () => `top ${headerHeight()}px`,
                        end: 'bottom top',
                        scrub: true,
                    },
                },
            );
        },
        { scope, dependencies: deps, revertOnUpdate: true },
    );
};

/**
 * Endless band that runs faster while the page scrolls and turns around with the scroll direction
 * (React Bits' ScrollVelocity, driven by the GSAP ticker). The track must hold its items twice.
 * `loopSeconds` is how long one lap takes at rest; a negative value runs the band the other way.
 */
export const useVelocityTrack = (trackRef: RefObject<HTMLElement>, loopSeconds: number, deps: unknown[] = []) => {
    useGSAP(
        () => {
            const track = trackRef.current;
            if (!track || reducedMotion()) return;
            let half = track.scrollWidth / 2;
            const resize = new ResizeObserver(() => {
                half = track.scrollWidth / 2;
            });
            resize.observe(track);
            const watch = ScrollTrigger.create({ trigger: track, start: 'top bottom', end: 'bottom top' });
            const skewTo = gsap.quickTo(track, 'skewX', { duration: 0.5, ease: 'power3.out' });
            let x = 0;
            let direction = 1;
            const tick = (_time: number, delta: number) => {
                if (!watch.isActive || !half) return;
                const velocity = watch.getVelocity();
                if (velocity > 30) direction = 1;
                else if (velocity < -30) direction = -1;
                const boost = 1 + Math.min(Math.abs(velocity) / 350, 6);
                x = gsap.utils.wrap(-half, 0, x - (direction * half * boost * delta) / (loopSeconds * 1000));
                gsap.set(track, { x });
                skewTo(gsap.utils.clamp(-7, 7, -velocity / 260));
            };
            gsap.ticker.add(tick);
            return () => {
                gsap.ticker.remove(tick);
                resize.disconnect();
            };
        },
        { scope: trackRef, dependencies: deps, revertOnUpdate: true },
    );
};

const graphemes = (text: string) =>
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
        ? [...new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(text)].map(part => part.segment)
        : Array.from(text);

// room above and below the letters so Vietnamese diacritics are not clipped; only the vertical axis
// clips (letters slide up and down), so the slant of the last italic letter is never cut off
const rotateBox: CSSProperties = {
    display: 'inline-block',
    position: 'relative',
    overflowX: 'visible',
    overflowY: 'clip',
    paddingBlock: '0.14em',
    marginBlock: '-0.14em',
    whiteSpace: 'nowrap',
};

/**
 * Cycles through words letter by letter (21st.dev "Text Rotate", rebuilt on GSAP). The words are
 * decoration: keep the full sentence in screen-reader text next to it.
 */
export const TextRotate = memo(function TextRotate({
    words,
    className,
    interval = 2.6,
}: {
    words: string[];
    className?: string;
    interval?: number;
}) {
    const ref = useRef<HTMLSpanElement>(null);
    useGSAP(
        () => {
            const box = ref.current;
            if (!box) return;
            const build = (word: string) => {
                const el = document.createElement('span');
                el.style.display = 'inline-block';
                el.style.whiteSpace = 'pre';
                graphemes(word).forEach(letter => {
                    const char = document.createElement('span');
                    char.textContent = letter;
                    char.style.display = 'inline-block';
                    el.appendChild(char);
                });
                return el;
            };
            let current = build(words[0]);
            box.replaceChildren(current);
            if (words.length < 2 || reducedMotion()) return;

            let index = 0;
            const swap = () => {
                index = (index + 1) % words.length;
                const next = build(words[index]);
                next.style.position = 'absolute';
                next.style.left = '0';
                next.style.top = getComputedStyle(box).paddingTop;
                box.appendChild(next);
                const old = current;
                current = next;
                gsap.timeline({
                    onComplete: () => {
                        old.remove();
                        next.style.position = '';
                        gsap.set(box, { clearProps: 'width' });
                    },
                })
                    .set(box, { width: box.offsetWidth })
                    .set(next.children, { yPercent: 130 })
                    .to(old.children, { yPercent: -130, duration: 0.45, ease: 'power3.in', stagger: 0.018 })
                    .to(box, { width: next.offsetWidth, duration: 0.6, ease: 'power3.inOut' }, 0.2)
                    .to(next.children, { yPercent: 0, duration: 0.8, ease: GLIDE, stagger: 0.024 }, 0.3);
            };
            const loop = gsap.delayedCall(interval, function repeat() {
                if (!document.hidden) swap();
                loop.restart(true);
            });
            // stop cycling while the words are off screen
            ScrollTrigger.create({
                trigger: box,
                start: 'top bottom',
                end: 'bottom top',
                onToggle: self => loop.paused(!self.isActive),
            });
        },
        { scope: ref },
    );
    return <span ref={ref} className={className} style={rotateBox} />;
});
