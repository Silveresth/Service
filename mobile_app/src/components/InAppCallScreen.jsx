import React, { useState, useEffect, useRef } from 'react';

export default function InAppCallScreen() {
  const [active, setActive] = useState(false);
  const [callState, setCallState] = useState('calling'); // calling | connected | ended
  const [targetName, setTargetName] = useState('');
  const [targetPhone, setTargetPhone] = useState('');
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [duration, setDuration] = useState(0);
  const durationTimerRef = useRef(null);

  useEffect(() => {
    const handleStartCall = (e) => {
      const { name, phone } = e.detail;
      setTargetName(name);
      // Mask phone number to protect privacy
      const masked = phone && phone.length > 4 
        ? `${phone.slice(0, 4)} •• •• ${phone.slice(-2)}` 
        : '•• •• •• ••';
      setTargetPhone(masked);
      setCallState('calling');
      setMuted(false);
      setSpeaker(false);
      setDuration(0);
      setActive(true);

      // Simulate connection after 2.5 seconds
      setTimeout(() => {
        setCallState('connected');
      }, 2500);
    };

    window.addEventListener('trigger_internal_call', handleStartCall);
    return () => window.removeEventListener('trigger_internal_call', handleStartCall);
  }, []);

  // Duration ticking timer
  useEffect(() => {
    if (callState === 'connected') {
      durationTimerRef.current = setInterval(() => {
        setDuration(d => d + 1);
      }, 1000);
    } else {
      if (durationTimerRef.current) {
        clearInterval(durationTimerRef.current);
      }
    }
    return () => {
      if (durationTimerRef.current) clearInterval(durationTimerRef.current);
    };
  }, [callState]);

  const handleHangUp = () => {
    setCallState('ended');
    setTimeout(() => {
      setActive(false);
    }, 1500);
  };

  const formatDuration = (sec) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!active) return null;

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 999999,
      background: 'radial-gradient(circle at center, #0f172a 0%, #020617 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between',
      padding: '60px 24px', fontFamily: 'Outfit, sans-serif', color: '#fff'
    }}>
      {/* Top Header */}
      <div style={{ textAlign: 'center', marginTop: 40 }}>
        <span style={{
          background: 'rgba(255,255,255,0.06)', borderRadius: 20, padding: '6px 14px',
          fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: 1.5, color: '#38bdf8'
        }}>
          <i className="bi bi-shield-lock-fill" style={{ marginRight: 6 }} /> Appel Interne Sécurisé
        </span>
        <h2 style={{ fontSize: '1.8rem', fontWeight: 800, margin: '20px 0 6px', color: '#fff' }}>
          {targetName}
        </h2>
        <p style={{ color: 'rgba(255,255,255,0.4)', fontSize: '0.9rem', margin: 0 }}>
          {targetPhone}
        </p>
      </div>

      {/* Center Avatar Animation */}
      <div style={{ position: 'relative', width: 180, height: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {callState === 'calling' && (
          <>
            <div className="call-ring ring-1" />
            <div className="call-ring ring-2" />
          </>
        )}
        <div style={{
          width: 110, height: 110, borderRadius: '50%',
          background: 'linear-gradient(135deg, #1e293b, #0f172a)',
          border: '3px solid #38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 10px 30px rgba(56, 189, 248, 0.25)', zIndex: 5
        }}>
          <i className="bi bi-person-fill" style={{ fontSize: '3rem', color: '#64748b' }} />
        </div>
      </div>

      {/* Call State and Duration */}
      <div style={{ textAlign: 'center' }}>
        {callState === 'calling' && (
          <p style={{ color: '#38bdf8', fontWeight: 700, fontSize: '1.05rem', margin: 0, animation: 'pulseText 1.5s infinite' }}>
            Connexion en cours...
          </p>
        )}
        {callState === 'connected' && (
          <div>
            <p style={{ color: '#10b981', fontWeight: 800, fontSize: '1.1rem', margin: '0 0 4px' }}>
              En ligne
            </p>
            <p style={{ color: '#fff', fontFamily: 'Courier, monospace', fontSize: '1.3rem', margin: 0, fontWeight: 700 }}>
              {formatDuration(duration)}
            </p>
          </div>
        )}
        {callState === 'ended' && (
          <p style={{ color: '#ef4444', fontWeight: 800, fontSize: '1.1rem', margin: 0 }}>
            Appel terminé
          </p>
        )}
      </div>

      {/* Control Buttons */}
      <div style={{ width: '100%', maxWidth: 280, display: 'flex', flexDirection: 'column', gap: 30, alignItems: 'center' }}>
        {callState !== 'ended' && (
          <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', padding: '0 20px' }}>
            {/* Mute Button */}
            <button
              onClick={() => setMuted(!muted)}
              style={{
                width: 56, height: 56, borderRadius: '50%', border: 'none',
                background: muted ? '#fff' : 'rgba(255,255,255,0.08)',
                color: muted ? '#0f172a' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.3rem', cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              <i className={muted ? "bi bi-mic-mute-fill" : "bi bi-mic-fill"} />
            </button>

            {/* Speaker Button */}
            <button
              onClick={() => setSpeaker(!speaker)}
              style={{
                width: 56, height: 56, borderRadius: '50%', border: 'none',
                background: speaker ? '#fff' : 'rgba(255,255,255,0.08)',
                color: speaker ? '#0f172a' : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.3rem', cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              <i className="bi bi-volume-up-fill" style={{ opacity: speaker ? 1 : 0.6 }} />
            </button>
          </div>
        )}

        {/* Hang Up Button */}
        <button
          onClick={handleHangUp}
          style={{
            width: 68, height: 68, borderRadius: '50%', border: 'none',
            background: 'linear-gradient(135deg, #ef4444, #dc2626)',
            color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.8rem', cursor: 'pointer', boxShadow: '0 8px 24px rgba(239, 68, 68, 0.45)'
          }}
        >
          <i className="bi bi-telephone-x-fill" style={{ transform: 'rotate(135deg)' }} />
        </button>
      </div>

      <style>{`
        .call-ring {
          position: absolute;
          width: 100%;
          height: 100%;
          border: 1px solid rgba(56, 189, 248, 0.3);
          border-radius: 50%;
          opacity: 0;
          animation: callPulseAnim 2s infinite;
        }
        .call-ring.ring-1 {
          animation-delay: 0s;
        }
        .call-ring.ring-2 {
          animation-delay: 1s;
        }
        @keyframes callPulseAnim {
          0% { transform: scale(0.6); opacity: 0; }
          50% { opacity: 0.5; }
          100% { transform: scale(1.1); opacity: 0; }
        }
        @keyframes pulseText {
          0%, 100% { opacity: 0.6; }
          50% { opacity: 1; }
        }
      `}</style>
    </div>
  );
}
