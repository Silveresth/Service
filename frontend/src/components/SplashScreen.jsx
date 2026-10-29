import { useEffect, useState } from 'react';

export default function SplashScreen({ onFinish }) {
  const [phase, setPhase] = useState('enter');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('loading'), 300);
    const t2 = setTimeout(() => setPhase('exit'), 1500);
    const t3 = setTimeout(() => onFinish(), 1850);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onFinish]);

  return (
    <div className={`splash splash-${phase}`} role="status" aria-label="Chargement">
      <img src="/SM.jpg" alt="" className="splash-mark" />
      <p className="splash-word">Service<em>Market</em></p>
      <p className="splash-tag">Les bons artisans, à Lomé.</p>
      <div className="splash-track"><div className="splash-fill" /></div>
    </div>
  );
}
