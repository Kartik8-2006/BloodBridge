'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, ChevronLeft, ChevronRight, Droplets, HeartPulse, ShieldCheck, Siren, Activity, Users, Zap } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { clsx } from 'clsx';
import { PillLink } from '../components/site/parts';
import { api } from '../lib/api';
import { number } from '../lib/format';
import { useLanguage } from '../lib/language';
import type { FacilityType, PublicStats } from '../lib/types';

/* ─── 3D Blood Drop Canvas ─────────────────────────────────────────── */

interface Particle { x: number; y: number; vx: number; vy: number; r: number; o: number; life: number; maxLife: number; }

function BloodCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const particlesRef = useRef<Particle[]>([]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf: number;
    let w = 0, h = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      w = rect.width; h = rect.height;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const handleMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    canvas.addEventListener('mousemove', handleMove);

    // Create blood drop path for drawing
    const drawDrop = (cx: number, cy: number, size: number, rotation: number, alpha: number) => {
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
    const drops: { x: number; y: number; size: number; speed: number; phase: number; rot: number; rotSpeed: number }[] = [];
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

    const spawnParticle = (x: number, y: number) => {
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
        if (d.y > 105) { d.y = -8; d.x = Math.random() * 100; }

        // Mouse repulsion
        const mx = mouseRef.current.x, my = mouseRef.current.y;
        const dist = Math.hypot(dx - mx, dy - my);
        if (dist < 120) {
          const angle = Math.atan2(dy - my, dx - mx);
          d.x += Math.cos(angle) * (120 - dist) * 0.003;
          d.y += Math.sin(angle) * (120 - dist) * 0.003;
          if (t % 8 === 0) spawnParticle(dx, dy);
        }

        const depth = (d.size - 12) / 28;
        const alpha = 0.07 + depth * 0.14;
        drawDrop(dx, dy, d.size, d.rot, alpha);
      }

      // Particles
      const ps = particlesRef.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]!;
        p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.life++;
        const progress = p.life / p.maxLife;
        if (progress >= 1) { ps.splice(i, 1); continue; }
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
        if (x === 0) ctx.moveTo(x, lineY + wave + pulse);
        else ctx.lineTo(x, lineY + wave + pulse);
      }
      ctx.stroke();
      ctx.restore();

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); canvas.removeEventListener('mousemove', handleMove); };
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />;
}

/* ─── 3D Hero Drop (CSS 3D) ────────────────────────────────────────── */

function BloodDropMark({ gradientId, className }: { gradientId: string; className: string }) {
  return (
    <svg viewBox="0 0 120 160" className={className} aria-hidden="true" style={{ filter: 'drop-shadow(0 0 22px rgba(200,0,0,0.3))' }}>
      <defs>
        <radialGradient id={`${gradientId}-fill`} cx="40%" cy="35%" r="60%">
          <stop offset="0%" stopColor="#ff4444" />
          <stop offset="50%" stopColor="#cc0000" />
          <stop offset="100%" stopColor="#660000" />
        </radialGradient>
        <radialGradient id={`${gradientId}-shine`} cx="35%" cy="30%" r="40%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </radialGradient>
      </defs>
      <path d="M60 8 C40 50, 10 85, 10 110 C10 140, 32 158, 60 158 C88 158, 110 140, 110 110 C110 85, 80 50, 60 8Z" fill={`url(#${gradientId}-fill)`} />
      <ellipse cx="45" cy="80" rx="18" ry="25" fill={`url(#${gradientId}-shine)`} />
      <path d="M25 115 L42 115 L48 100 L55 130 L62 95 L68 120 L72 115 L95 115" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LandingIntro({ onSkip }: { onSkip: () => void }) {
  const { t } = useLanguage();

  return (
    <div className="landing-intro" role="dialog" aria-modal="true" aria-label={t('BloodBridge introduction')}>
      <div className="landing-intro__glow" aria-hidden="true" />
      <BloodDropMark gradientId="intro-drop" className="landing-intro__drop" />
      <p className="landing-intro__caption font-script">{t('Every drop counts')}</p>
      <button type="button" autoFocus onClick={onSkip} className="landing-intro__skip">
        {t('Skip intro')}
      </button>
    </div>
  );
}

function Hero3D({ introPlaying }: { introPlaying: boolean }) {
  const { t } = useLanguage();
  const [mouseX, setMouseX] = useState(0);
  const [mouseY, setMouseY] = useState(0);
  const heroRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setMouseX(x); setMouseY(y);
  }, []);

  return (
    <section
      ref={heroRef}
      onMouseMove={handleMouseMove}
      className="hero-3d-section relative overflow-hidden bg-gradient-to-br from-[#260d12] via-[#40131d] to-[#642331]"
    >
      {/* Animated canvas background */}
      <BloodCanvas />

      {/* Radial glow behind the center */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[600px] rounded-full bg-red-900/15 blur-[120px] animate-pulse" />
      <div className="absolute left-1/2 top-[40%] -translate-x-1/2 -translate-y-1/2 size-[350px] rounded-full bg-plasma-400/5 blur-[80px]" />

      {/* 3D content */}
      <div className="relative z-10 flex min-h-[calc(100svh-64px)] flex-col items-center justify-center px-6 py-12 lg:min-h-[calc(100svh-118px)] xl:min-h-[calc(100svh-136px)]" style={{ perspective: '1200px' }}>
        {/* 3D Blood drop icon */}
        <div
          className={clsx('blood-drop-3d mb-4 transition-opacity duration-300', introPlaying && 'opacity-0')}
          aria-hidden={introPlaying}
          style={{
            transform: `rotateY(${mouseX * 15}deg) rotateX(${-mouseY * 15}deg)`,
            transformStyle: 'preserve-3d',
            transition: 'transform 0.15s ease-out',
          }}
        >
          <div className="relative">
            {/* Drop shadow / glow */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-28 rounded-full bg-red-600/20 blur-[40px]" />
            <BloodDropMark gradientId="hero-drop" className="relative size-28 sm:size-32 drop-shadow-[0_0_28px_rgba(200,0,0,0.35)]" />
          </div>
        </div>

        {/* Text content with 3D parallax */}
        <div
          className="text-center"
          style={{
            transform: `translateZ(60px) rotateY(${mouseX * 3}deg) rotateX(${-mouseY * 3}deg)`,
            transformStyle: 'preserve-3d',
            transition: 'transform 0.2s ease-out',
          }}
        >
          <p className="font-script text-2xl text-plasma-300 sm:text-3xl hero-fade-in" style={{ animationDelay: '0.2s' }}>{t('Every drop counts')}</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-[1.02] tracking-tight text-white sm:text-5xl xl:text-6xl hero-fade-in" style={{ animationDelay: '0.4s' }}>
            {t('Blood help, ')}<span className="text-plasma-300">{t('without delay.')}</span>
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base font-medium leading-relaxed text-white/80 sm:text-lg hero-fade-in" style={{ animationDelay: '0.6s' }}>
            {t('BloodBridge connects patients\u2019 families, willing donors and verified hospitals, so the right help is reached in minutes instead of hours of phone calls.')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-4 hero-fade-in" style={{ animationDelay: '0.8s' }}>
            <Link href="/hospitals" className="group relative inline-flex items-center gap-2 rounded-full bg-brand-600 px-7 py-3.5 text-sm font-bold text-white shadow-lg shadow-black/15 transition-all duration-300 hover:bg-brand-700 hover:scale-[1.02]">
              <Droplets className="size-5" />
              {t('Find blood')}
              <span className="absolute inset-0 rounded-full bg-white/10 opacity-0 transition group-hover:opacity-100" />
            </Link>
            <Link href="/sign-up" className="group relative inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/5 px-7 py-3.5 text-sm font-bold text-white backdrop-blur-sm transition-all duration-300 hover:border-white/70 hover:bg-white/10 hover:scale-[1.02]">
              <HeartPulse className="size-5" />
              {t('Donate blood')}
            </Link>
          </div>
        </div>

        {/* Quick nav tabs */}
        <nav className="mt-8 hero-fade-in" style={{ animationDelay: '1s' }}>
          <ul className="flex flex-wrap justify-center gap-2">
            {[
              { to: '/get-blood', label: t('Request blood') },
              { to: '/donate', label: t('Donate blood') },
              { to: '/how-it-works', label: t('How it works') },
              { to: '/for-hospitals', label: t('For hospitals') },
            ].map((tab) => (
              <li key={tab.to}>
                <Link href={tab.to} className="block rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white/80 backdrop-blur-sm transition hover:border-white/35 hover:bg-white/10 hover:text-white">
                  {tab.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        {/* Scroll indicator */}
        <div className="mt-8 hero-fade-in" style={{ animationDelay: '1.2s' }}>
          <div className="flex flex-col items-center gap-1.5 text-white/40">
            <span className="text-xs font-bold uppercase tracking-widest">{t('Scroll')}</span>
            <div className="h-8 w-[1.5px] bg-gradient-to-b from-red-500/50 to-transparent animate-pulse" />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ─── 3D Feature Cards ─────────────────────────────────────────────── */

function Feature3DCard({ icon: Icon, title, text, to, delay }: { icon: typeof Droplets; title: string; text: string; to: string; delay: number }) {
  const { t } = useLanguage();
  const [hovered, setHovered] = useState(false);
  const [mouse, setMouse] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMouse({
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
    });
  }, []);

  return (
    <div className="hero-fade-in" style={{ animationDelay: `${delay}s`, perspective: '800px' }}>
      <Link href={to}>
        <div
          ref={cardRef}
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => { setHovered(false); setMouse({ x: 0, y: 0 }); }}
          onMouseMove={handleMove}
          className="group relative overflow-hidden rounded-2xl border border-[#eee5dc] bg-white p-8 shadow-[0_12px_36px_-24px_rgba(57,30,27,0.35)] transition-all duration-300 hover:border-brand-200 hover:shadow-[0_20px_44px_-24px_rgba(57,30,27,0.3)]"
          style={{
            transform: hovered ? `rotateY(${mouse.x * 3}deg) rotateX(${-mouse.y * 3}deg) translateY(-2px)` : 'none',
            transformStyle: 'preserve-3d',
            transition: 'transform 0.2s ease-out, box-shadow 0.3s',
          }}
        >
          {/* Glow */}
          <div
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            style={{
              background: hovered ? `radial-gradient(circle at ${(mouse.x + 1) * 50}% ${(mouse.y + 1) * 50}%, rgba(200,0,0,0.06), transparent 60%)` : 'none',
            }}
          />

          <div className="relative z-10" style={{ transform: 'translateZ(30px)' }}>
            <div className="mb-5 inline-flex rounded-xl bg-brand-50 p-3 ring-1 ring-brand-100">
              <Icon className="size-7 text-brand-700" />
            </div>
            <h3 className="text-xl font-bold text-ink-800">{t(title)}</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">{t(text)}</p>
            <span className="mt-5 inline-block text-sm font-bold text-brand-700 transition group-hover:text-brand-900">{t('Learn more')} →</span>
          </div>
        </div>
      </Link>
    </div>
  );
}

/* ─── How It Works Slides ──────────────────────────────────────────── */

const SLIDES = [
  { script: 'Step one', title: 'Someone needs blood', text: 'A family member posts a request for a patient at a verified hospital: blood group, units and how urgent it is.', icon: Siren },
  { script: 'Step two', title: 'Matching donors are alerted', text: 'We find compatible, eligible, available donors near the hospital and alert them instantly. Their details stay private.', icon: HeartPulse },
  { script: 'Step three', title: 'A code confirms the donation', text: 'The donor shows a 6 digit code at the hospital desk. Staff confirm it, and the donor gets a certificate anyone can verify.', icon: ShieldCheck },
] as const;

function Slides3D() {
  const { t } = useLanguage();
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % SLIDES.length), 6500);
    return () => clearInterval(id);
  }, [paused]);

  const s = SLIDES[i]!;
  const go = (d: number) => setI((x) => (x + d + SLIDES.length) % SLIDES.length);
  const Icon = s.icon;

  return (
    <section
      className="relative overflow-hidden bg-[#faf7f2] py-20"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label={t('How a request works')}
    >
      {/* Background glow */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 size-[500px] rounded-full bg-brand-100/35 blur-[100px]" />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 sm:px-16 md:grid-cols-2">
        <button type="button" onClick={() => go(-1)} aria-label="Previous" className="absolute left-2 top-1/2 hidden size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-ink-200 bg-white text-ink-700 shadow-sm hover:bg-brand-50 sm:grid">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Next" className="absolute right-2 top-1/2 hidden size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-ink-200 bg-white text-ink-700 shadow-sm hover:bg-brand-50 sm:grid">
          <ChevronRight className="size-5" />
        </button>

        <div key={i} className="rise-in">
          <p className="font-script text-3xl text-brand-700 sm:text-4xl">{t(s.script)}</p>
          <h2 className="mt-2 text-3xl font-extrabold leading-tight text-ink-900 sm:text-4xl">{t(s.title)}</h2>
          <p className="mt-4 max-w-lg text-lg leading-relaxed text-ink-600">{t(s.text)}</p>
          <PillLink to="/how-it-works" tone="red" className="mt-6">{t('See the full flow')}</PillLink>
        </div>

        {/* 3D icon card */}
        <div className="mx-auto" style={{ perspective: '600px' }}>
          <div
            key={i}
            className="rise-in grid size-52 place-items-center rounded-3xl border border-[#eadbd2] bg-white shadow-[0_18px_48px_-30px_rgba(57,30,27,0.4)] sm:size-64"
            style={{ transformStyle: 'preserve-3d', animation: 'float-3d 4s ease-in-out infinite' }}
          >
            <Icon className="size-20 text-brand-600" strokeWidth={1.2} />
          </div>
        </div>
      </div>

      <div className="mt-8 flex justify-center gap-2.5">
        {SLIDES.map((_, n) => (
          <button key={n} type="button" onClick={() => setI(n)} aria-label={`${t('Show step')} ${n + 1}`} aria-current={n === i}
            className={clsx('size-3 cursor-pointer rounded-full transition', n === i ? 'bg-brand-600' : 'bg-ink-300')} />
        ))}
      </div>
    </section>
  );
}

/* ─── Stats Section ────────────────────────────────────────────────── */

function BloodStats({ stats }: { stats: PublicStats | undefined }) {
  const { t } = useLanguage();
  const s = stats;

  const items = useMemo(() => [
    { icon: Users, value: s ? number(s.donors) : '…', label: `${t('donors registered')}${s && s.cities > 0 ? ` ${number(s.cities)} ${t(s.cities === 1 ? 'city' : 'cities')}` : ''}`, note: t('Live on BloodBridge') },
    { icon: Building2, value: s ? number(s.verifiedHospitals) : '…', label: `${t('facilities verified by our review team, out of')} ${s ? number(s.listedFacilities) : '…'} ${t('mapped')}`, note: t('Verified network') },
    { icon: Activity, value: s ? number(s.donations) : '…', label: t('donations confirmed at hospital desks'), note: t('One donation can help up to 3 patients') },
  ], [s, t]);

  return (
    <section className="relative overflow-hidden bg-[#4a1216] py-16">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.06),transparent_70%)]" />
      <div className="relative mx-auto grid max-w-6xl gap-6 px-5 sm:px-8 md:grid-cols-3">
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div key={idx} className="group rounded-2xl border border-white/10 bg-white/[0.06] p-8 text-center transition hover:border-white/25 hover:bg-white/[0.09]">
              <div className="mx-auto mb-4 inline-flex rounded-full border border-white/15 bg-white/[0.06] p-3">
                <Icon className="size-6 text-plasma-300" />
              </div>
              <p className="text-4xl font-black tracking-tight text-white sm:text-5xl">{item.value}</p>
              <p className="mt-2 text-sm font-medium leading-snug text-white/80">{item.label}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-plasma-300/80">{item.note}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ─── Hospital Directory ───────────────────────────────────────────── */

const TYPE_LABEL: Record<FacilityType, string> = { HOSPITAL: 'Hospital', BLOOD_BANK: 'Blood bank' };
interface NetworkItem { id: string; name: string; city: string | null; state: string | null; type: FacilityType; hasEmergency: boolean }

/* ─── Landing Page ─────────────────────────────────────────────────── */

export default function Landing() {
  const { t } = useLanguage();
  const [introPlaying, setIntroPlaying] = useState(true);
  const stats = useQuery({ queryKey: ['public-stats'], queryFn: () => api.get<PublicStats>('/public/stats'), staleTime: 60_000 });
  const net = useQuery({ queryKey: ['public-network'], queryFn: () => api.get<{ items: NetworkItem[] }>('/public/network'), staleTime: 60_000 });

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIntroPlaying(false);
      return;
    }

    const timeout = window.setTimeout(() => setIntroPlaying(false), 3000);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <>
      {/* 3D Hero */}
      <Hero3D introPlaying={introPlaying} />
      {introPlaying && <LandingIntro onSkip={() => setIntroPlaying(false)} />}

      {/* Feature cards */}
      <section className="relative overflow-hidden bg-[#faf7f2] py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-12 text-center">
            <p className="font-script text-3xl text-brand-700">{t('What we do')}</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">{t('Three paths, one mission')}</h2>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            <Feature3DCard icon={HeartPulse} title="Become a Donor" text="Check your eligibility, set your location and get alerted when a patient near you needs your group." to="/donate" delay={0.2} />
            <Feature3DCard icon={Droplets} title="Find Blood" text="Search real hospitals and blood banks near you, then send a request to a verified one." to="/get-blood" delay={0.4} />
            <Feature3DCard icon={Building2} title="For Hospitals" text="Claim your facility, get verified and receive requests with donors on the way." to="/for-hospitals" delay={0.6} />
          </div>
        </div>
      </section>

      {/* How it works */}
      <Slides3D />

      {/* Stats */}
      <BloodStats stats={stats.data} />

      {/* Hospitals / network section */}
      <section className="relative overflow-hidden bg-white py-20">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="mb-10 text-center">
            <p className="font-script text-3xl text-brand-700">{t('Latest from the network')}</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-ink-900 sm:text-4xl">{t('Newly verified hospitals')}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-lg leading-relaxed text-ink-600">{t('Facilities that completed our document review and can now receive blood requests.')}</p>
          </div>

          {net.data && net.data.items.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2">
              {net.data.items.map((h) => (
                <article key={h.id} className="group flex overflow-hidden rounded-2xl border border-[#eee5dc] bg-white shadow-[0_12px_36px_-24px_rgba(57,30,27,0.35)] transition hover:border-brand-200 hover:shadow-[0_20px_44px_-24px_rgba(57,30,27,0.3)]">
                  <div className="grid w-28 shrink-0 place-items-center bg-brand-50 text-brand-700 sm:w-44">
                    <Building2 className="size-12" strokeWidth={1.4} />
                  </div>
                  <div className="min-w-0 p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-brand-700">{t(TYPE_LABEL[h.type])}{h.hasEmergency ? ` · ${t('Emergency care')}` : ''}</p>
                    <h3 className="mt-1 truncate text-xl font-bold text-ink-900">{h.name}</h3>
                    <p className="mt-1 text-sm text-ink-600">{[h.city, h.state].filter(Boolean).join(', ') || t('Location on file')}</p>
                    <Link href={`/hospitals/${h.id}`} className="mt-4 inline-block rounded-full bg-brand-600 px-5 py-2 text-xs font-bold text-white hover:bg-brand-700">{t('View hospital')}</Link>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="mx-auto max-w-2xl rounded-2xl border border-dashed border-brand-200 bg-[#faf7f2] p-10 text-center">
              <p className="text-lg font-bold text-ink-900">{t('No hospital is verified yet.')}</p>
              <p className="mt-2 text-ink-600">{t('Be the first in your city. Claim your listing, submit your licence and start receiving requests.')}</p>
              <Link href="/for-hospitals" className="mt-6 inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 text-sm font-bold text-white hover:bg-brand-700">
                {t('Register your hospital')}
              </Link>
            </div>
          )}

          <div className="mt-10 flex justify-center">
            <Link href="/hospitals" className="inline-flex w-full max-w-xl items-center justify-center gap-2 rounded-full border border-brand-200 bg-brand-50 px-6 py-4 text-sm font-bold text-brand-800 transition hover:border-brand-400 hover:bg-brand-100">
              <Zap className="size-5" />
              {t('Search all hospitals and blood banks')}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
