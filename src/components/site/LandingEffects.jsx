'use client';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../lib/language.jsx';
function BloodCanvas() {
    const canvasRef = useRef(null);
    const mouseRef = useRef({ x: 0, y: 0 });
    const particlesRef = useRef([]);
    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches)
            return;
        const canvas = canvasRef.current;
        if (!canvas)
            return;
        const ctx = canvas.getContext('2d');
        if (!ctx)
            return;
        let raf;
        let w = 0, h = 0;
        const resize = () => {
            const dpr = window.devicePixelRatio || 1;
            const rect = canvas.getBoundingClientRect();
            w = rect.width;
            h = rect.height;
            canvas.width = w * dpr;
            canvas.height = h * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resize();
        window.addEventListener('resize', resize);
        const handleMove = (e) => {
            const rect = canvas.getBoundingClientRect();
            mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
        };
        const surface = canvas.parentElement ?? canvas;
        surface.addEventListener('mousemove', handleMove);
        // Create blood drop path for drawing
        const drawDrop = (cx, cy, size, rotation, alpha) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rotation);
            ctx.globalAlpha = alpha;
            const grad = ctx.createRadialGradient(0, size * 0.1, 0, 0, 0, size);
            grad.addColorStop(0, '#ff4444');
            grad.addColorStop(0.5, '#cc0000');
            grad.addColorStop(1, '#660000');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(0, -size);
            ctx.bezierCurveTo(size * 0.6, -size * 0.3, size * 0.7, size * 0.4, 0, size * 0.9);
            ctx.bezierCurveTo(-size * 0.7, size * 0.4, -size * 0.6, -size * 0.3, 0, -size);
            ctx.fill();
            // Shine highlight
            ctx.globalAlpha = alpha * 0.45;
            const shine = ctx.createRadialGradient(-size * 0.18, -size * 0.25, 0, -size * 0.1, -size * 0.1, size * 0.4);
            shine.addColorStop(0, 'rgba(255,255,255,0.8)');
            shine.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = shine;
            ctx.beginPath();
            ctx.arc(-size * 0.15, -size * 0.2, size * 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        };
        // Floating blood drops
        const drops = [];
        for (let i = 0; i < 6; i++) {
            drops.push({
                x: Math.random() * 100,
                y: Math.random() * 100,
                size: 12 + Math.random() * 28,
                speed: 0.15 + Math.random() * 0.35,
                phase: Math.random() * Math.PI * 2,
                rot: Math.random() * 0.5 - 0.25,
                rotSpeed: (Math.random() - 0.5) * 0.008,
            });
        }
        const spawnParticle = (x, y) => {
            for (let i = 0; i < 3; i++) {
                particlesRef.current.push({
                    x, y,
                    vx: (Math.random() - 0.5) * 2,
                    vy: (Math.random() - 0.5) * 2 - 1,
                    r: 1.5 + Math.random() * 2.5,
                    o: 0.6 + Math.random() * 0.4,
                    life: 0,
                    maxLife: 40 + Math.random() * 40,
                });
            }
        };
        let t = 0;
        const loop = () => {
            t++;
            ctx.clearRect(0, 0, w, h);
            // Background veins / capillary network
            ctx.save();
            ctx.strokeStyle = 'rgba(120, 0, 0, 0.06)';
            ctx.lineWidth = 1.5;
            for (let i = 0; i < 6; i++) {
                const sx = w * (0.1 + i * 0.16);
                ctx.beginPath();
                ctx.moveTo(sx, 0);
                for (let y = 0; y < h; y += 20) {
                    ctx.lineTo(sx + Math.sin((y + t) * 0.015 + i) * 30, y);
                }
                ctx.stroke();
            }
            ctx.restore();
            // Draw floating drops
            for (const d of drops) {
                const dx = (d.x / 100) * w;
                const dy = ((d.y / 100) * h);
                d.y += d.speed;
                d.x += Math.sin(t * 0.02 + d.phase) * 0.08;
                d.rot += d.rotSpeed;
                if (d.y > 105) {
                    d.y = -8;
                    d.x = Math.random() * 100;
                }
                // Mouse repulsion
                const mx = mouseRef.current.x, my = mouseRef.current.y;
                const dist = Math.hypot(dx - mx, dy - my);
                if (dist < 120) {
                    const angle = Math.atan2(dy - my, dx - mx);
                    d.x += Math.cos(angle) * (120 - dist) * 0.003;
                    d.y += Math.sin(angle) * (120 - dist) * 0.003;
                    if (t % 8 === 0)
                        spawnParticle(dx, dy);
                }
                const depth = (d.size - 12) / 28;
                const alpha = 0.07 + depth * 0.14;
                drawDrop(dx, dy, d.size, d.rot, alpha);
            }
            // Particles
            const ps = particlesRef.current;
            for (let i = ps.length - 1; i >= 0; i--) {
                const p = ps[i];
                p.x += p.vx;
                p.y += p.vy;
                p.vy += 0.03;
                p.life++;
                const progress = p.life / p.maxLife;
                if (progress >= 1) {
                    ps.splice(i, 1);
                    continue;
                }
                ctx.globalAlpha = p.o * (1 - progress);
                ctx.fillStyle = '#cc0000';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * (1 - progress * 0.5), 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            // Heartbeat line at bottom
            ctx.save();
            ctx.strokeStyle = 'rgba(200, 0, 0, 0.07)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const lineY = h - 60;
            for (let x = 0; x < w; x += 2) {
                const wave = Math.sin((x - t * 2) * 0.02) * 8;
                const pulse = x % 180 < 40 ? Math.sin((x % 180) * 0.16) * 25 : 0;
                if (x === 0)
                    ctx.moveTo(x, lineY + wave + pulse);
                else
                    ctx.lineTo(x, lineY + wave + pulse);
            }
            ctx.stroke();
            ctx.restore();
            raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); surface.removeEventListener('mousemove', handleMove); };
    }, []);
    return <canvas ref={canvasRef} className="bb-blood-canvas absolute inset-0 size-full" aria-hidden/>;
}
/* ─── 3D Hero Drop (CSS 3D) ────────────────────────────────────────── */
function BloodDropMark({ gradientId, className }) {
    return (<svg viewBox="0 0 120 160" className={className} aria-hidden="true" style={{ filter: 'drop-shadow(0 0 22px rgba(200,0,0,0.3))' }}>
      <defs>
        <radialGradient id={`${gradientId}-fill`} cx="40%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#ff4444"/>
          <stop offset="50%" stopColor="#cc0000"/>
          <stop offset="100%" stopColor="#660000"/>
        </radialGradient>
        <radialGradient id={`${gradientId}-shine`} cx="35%" cy="30%" r="40%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.5)"/>
          <stop offset="100%" stopColor="rgba(255,255,255,0)"/>
        </radialGradient>
      </defs>
      <path d="M60 8 C40 50, 10 85, 10 110 C10 140, 32 158, 60 158 C88 158, 110 140, 110 110 C110 85, 80 50, 60 8Z" fill={`url(#${gradientId}-fill)`}/>
      <ellipse cx="45" cy="80" rx="18" ry="25" fill={`url(#${gradientId}-shine)`}/>
      <path d="M25 115 L42 115 L48 100 L55 130 L62 95 L68 120 L72 115 L95 115" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>);
}
export function LandingEffects() {
    const { t } = useLanguage();
    const [motion, setMotion] = useState(false);
    const [intro, setIntro] = useState(true);
    const dialogRef = useRef(null);
    useEffect(() => {
        const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
        const update = () => setMotion(!preference.matches);
        update();
        preference.addEventListener('change', update);
        return () => preference.removeEventListener('change', update);
    }, []);
    useEffect(() => {
        if (!motion || !intro)
            return;
        const dialog = dialogRef.current;
        dialog?.showModal();
        const timer = window.setTimeout(() => {
            dialog?.close();
            setIntro(false);
        }, 3000);
        return () => {
            window.clearTimeout(timer);
            dialog?.close();
        };
    }, [motion, intro]);
    if (!motion)
        return null;
    const dismiss = () => { dialogRef.current?.close(); setIntro(false); };
    return <>
    <BloodCanvas />
    <div className="bb-hero-drop blood-drop-3d"><BloodDropMark gradientId="landing-hero-drop" className="size-full"/></div>
    {intro && <dialog ref={dialogRef} className="landing-intro" aria-label={t('BloodBridge introduction')} onCancel={dismiss}>
      <div className="landing-intro__glow" aria-hidden="true"/>
      <BloodDropMark gradientId="landing-intro-drop" className="landing-intro__drop"/>
      <p className="landing-intro__caption font-script">{t('Every drop counts')}</p>
      <button type="button" onClick={dismiss} className="landing-intro__skip">{t('Skip intro')}</button>
    </dialog>}
  </>;
}
