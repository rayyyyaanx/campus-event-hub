import { useEffect, useRef } from 'react';

/**
 * Subtle pointer tilt: rotates a card by a few degrees toward the cursor and
 * lifts it slightly. Off on touch input and for reduced-motion preferences.
 */
export default function Tilt({ as: Tag = 'div', max = 3.5, lift = 5, className = '', children, ...rest }) {
  const ref = useRef(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (window.matchMedia('(pointer: coarse)').matches) return undefined;

    const onMove = (event) => {
      const box = node.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      node.style.setProperty('--tilt-y', `${(x * max).toFixed(2)}deg`);
      node.style.setProperty('--tilt-x', `${(-y * max).toFixed(2)}deg`);
      node.style.setProperty('--tilt-lift', `${lift}px`);
    };
    const onLeave = () => {
      node.style.setProperty('--tilt-x', '0deg');
      node.style.setProperty('--tilt-y', '0deg');
      node.style.setProperty('--tilt-lift', '0px');
    };
    node.addEventListener('pointermove', onMove);
    node.addEventListener('pointerleave', onLeave);
    return () => {
      node.removeEventListener('pointermove', onMove);
      node.removeEventListener('pointerleave', onLeave);
    };
  }, [max, lift]);

  return <Tag ref={ref} className={`tilt ${className}`} {...rest}>{children}</Tag>;
}
