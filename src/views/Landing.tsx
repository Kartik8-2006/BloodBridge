'use client';

import { useQuery } from '@tanstack/react-query';
import { Building2, Check, ChevronRight, Clock3, Droplets, Heart, HeartHandshake, MapPin, Search, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '../lib/api';
import { number } from '../lib/format';
import { useLanguage } from '../lib/language';
import type { PublicStats } from '../lib/types';
import { LandingEffects } from '../components/site/LandingEffects';

interface NetworkItem { id: string; name: string; city: string | null; state: string | null }

export default function Landing() {
  const { t } = useLanguage();
  const router = useRouter();
  const [city, setCity] = useState('');
  const stats = useQuery({ queryKey: ['public-stats'], queryFn: () => api.get<PublicStats>('/public/stats'), staleTime: 60_000 });
  const net = useQuery({ queryKey: ['public-network'], queryFn: () => api.get<{ items: NetworkItem[] }>('/public/network'), staleTime: 60_000 });
  const search = (event: FormEvent) => {
    event.preventDefault();
    router.push(`/hospitals${city.trim() ? `?q=${encodeURIComponent(city.trim())}` : ''}`);
  };
  return (
    <div className="bb-home">
      <section className="bb-hero" onMouseMove={event => {
        if (!window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--hero-x', `${((event.clientX - bounds.left) / bounds.width - 0.5) * 7}deg`);
        event.currentTarget.style.setProperty('--hero-y', `${-((event.clientY - bounds.top) / bounds.height - 0.5) * 7}deg`);
      }} onMouseLeave={event => {
        event.currentTarget.style.setProperty('--hero-x', '0deg');
        event.currentTarget.style.setProperty('--hero-y', '0deg');
      }}><LandingEffects /><div className="bb-container bb-hero-grid">
        <div className="bb-hero-copy">
          <p className="bb-eyebrow"><span className="bb-mini-heart"><Heart size={14} fill="currentColor" /></span>{t('A little of you. A lifetime for someone.')}</p>
          <h1>{t('Someone’s tomorrow')}<br /><span>{t('starts with you.')}</span></h1>
          <p className="bb-hero-description">{t('Connect with blood donors and verified hospitals near you. Because when someone needs blood, every moment matters.')}</p>
          <div className="bb-hero-actions"><Link href="/donate" className="bb-button bb-button-primary"><Heart size={18} />{t('Become a donor')}</Link><Link href="/hospitals" className="bb-button bb-button-outline"><Droplets size={18} />{t('I need blood')}</Link></div>
          <div className="bb-hero-assurance"><ShieldCheck size={18} /><span>{t('Verified hospitals')}</span><span className="bb-divider" /><span>{t('Your privacy comes first')}</span></div>
        </div>
        <div className="bb-hero-visual"><div className="bb-photo-wrap"><img src="/images/donor-hero.png" alt={t('A smiling blood donor with a healthcare professional at a donation centre')} fetchPriority="high" className="bb-hero-photo" /><div className="bb-photo-caption"><span className="bb-caption-heart"><Heart size={22} fill="currentColor" /></span><div><strong>{t('Ordinary people. Extraordinary impact.')}</strong><span>{t('Be someone’s reason to believe.')}</span></div></div></div><div className="bb-floating-note"><span><ShieldCheck size={24} /></span><div><strong>{t('A safer way to give')}</strong><small>{t('Hospital-confirmed donations')}</small></div><Check size={16} className="text-emerald-700" /></div><span className="bb-visual-cross" aria-hidden="true">+</span></div>
      </div></section>
      <section className="bb-container" aria-label={t('Find blood nearby')}><div className="bb-search-panel"><div className="bb-search-heading"><span className="bb-icon-box"><Search size={23} /></span><div><h2>{t('The right help. Closer than you think.')}</h2><p>{t('Find hospitals and blood banks in your city.')}</p></div></div><form onSubmit={search} className="bb-city-search"><label className="bb-city-field"><MapPin size={19} /><span className="sr-only">{t('Your city or hospital name')}</span><input value={city} onChange={e => setCity(e.target.value)} placeholder={t('Enter city or hospital name')} /></label><button type="submit" className="bb-button bb-button-primary">{t('Find blood')}</button></form></div></section>
      <section className="bb-container bb-trust-row" aria-label={t('Our commitments')}>{[{ icon: ShieldCheck, text: 'Verified hospital network' }, { icon: MapPin, text: 'Local donor matching' }, { icon: HeartHandshake, text: 'Free to connect' }, { icon: Clock3, text: 'Help when it matters' }].map(({ icon: Icon, text }) => <div key={text}><Icon size={20} strokeWidth={1.7} /><span>{t(text)}</span></div>)}</section>
      <section className="bb-section bb-container"><div className="bb-section-heading"><div><p className="bb-eyebrow">{t('ONE COMMUNITY. MANY WAYS TO HELP.')}</p><h2>{t('Where care finds a connection.')}</h2></div><p>{t('Whether you’re giving, searching, or caring for patients, there’s a place for you here.')}</p></div><div className="bb-path-grid">{[
        { icon: Heart, label: 'FOR DONORS', title: 'Your next donation matters.', text: 'Register as a donor and hear when someone near you needs your blood group.', link: '/donate', cta: 'Start your donor journey', style: 'donor' },
        { icon: Droplets, label: 'FOR PATIENTS & FAMILIES', title: 'Less searching. More support.', text: 'Find a nearby hospital and connect your blood request with compatible donors.', link: '/get-blood', cta: 'Find the help you need', style: 'patient' },
        { icon: Building2, label: 'FOR HOSPITALS', title: 'Better connected care.', text: 'Join the verified network to coordinate requests, donors, and blood inventory.', link: '/for-hospitals', cta: 'Join the hospital network', style: 'hospital' },
      ].map(({ icon: Icon, label, title, text, link, cta, style }) => <Link key={link} href={link} className={`bb-path-card bb-path-${style}`}><span className="bb-path-icon"><Icon size={26} strokeWidth={1.7} /></span><p className="bb-card-label">{t(label)}</p><h3>{t(title)}</h3><p className="bb-card-description">{t(text)}</p><span className="bb-card-link">{t(cta)}<ChevronRight size={18} /></span></Link>)}</div></section>
      <section className="bb-how-section"><div className="bb-container bb-how-grid"><div className="bb-how-intro"><p className="bb-eyebrow">{t('HUMAN CONNECTION. SIMPLE STEPS.')}</p><h2>{t('From a request')}<br />{t('to a real connection.')}</h2><p>{t('We bring people together, while hospitals take care of screening and donation.')}</p><Link href="/how-it-works" className="bb-button bb-button-outline">{t('See how it works')}</Link></div><ol className="bb-steps">{[
        { icon: MapPin, title: 'Start with a nearby hospital', text: 'Find a verified facility and share the blood group, units, and urgency of the request.' },
        { icon: Users, title: 'Connect with matching donors', text: 'Compatible, available donors nearby receive an invitation to help.' },
        { icon: ShieldCheck, title: 'Make it count, safely', text: 'Hospital staff confirm the donation with a secure code. Donors receive a verifiable certificate.' },
      ].map(({ icon: Icon, title, text }) => <li key={title}><span className="bb-step-icon"><Icon size={23} /></span><div><h3>{t(title)}</h3><p>{t(text)}</p></div></li>)}</ol></div></section>
      <section className="bb-container bb-section"><div className="bb-section-heading"><div><p className="bb-eyebrow">{t('GROWING TOGETHER')}</p><h2>{t('Small acts. Shared impact.')}</h2></div><span className="bb-data-label">{t('From the BloodBridge network')}</span></div><div className="bb-stats" aria-live="polite">{[
        { icon: Users, value: stats.data?.donors, label: 'Registered donors' }, { icon: Building2, value: stats.data?.verifiedHospitals, label: 'Verified hospitals' }, { icon: HeartHandshake, value: stats.data?.donations, label: 'Confirmed donations' }, { icon: MapPin, value: stats.data?.cities, label: 'Cities connected' },
      ].map(({ icon: Icon, value, label }) => <div key={label}><Icon size={23} /><strong>{value === undefined ? '—' : number(value)}</strong><span>{t(label)}</span></div>)}</div>{stats.isError && <p className="bb-data-label mt-4">{t('Network numbers are temporarily unavailable.')}</p>}</section>
      <section className="bb-container bb-network-section"><div className="bb-section-heading"><div><p className="bb-eyebrow">{t('CARE YOU CAN CONNECT WITH')}</p><h2>{t('Meet the hospital network.')}</h2></div><Link href="/hospitals" className="bb-text-link">{t('Explore the directory')}<ChevronRight size={18} /></Link></div>
        {net.isPending ? <div className="bb-network-empty" role="status"><Building2 size={30} /><div><h3>{t('Loading the hospital network…')}</h3><p>{t('Finding facilities that have completed verification.')}</p></div></div> : net.data?.items.length ? <div className="bb-hospital-grid">{net.data.items.map(h => <Link href={`/hospitals/${h.id}`} className="bb-hospital-card" key={h.id}><span className="bb-icon-box"><Building2 size={25} /></span><div><span className="bb-verified"><ShieldCheck size={14} />{t('Verified')}</span><h3>{h.name}</h3><p><MapPin size={14} />{[h.city, h.state].filter(Boolean).join(', ') || t('Location on file')}</p></div><ChevronRight size={20} /></Link>)}</div> : <div className="bb-network-empty"><Building2 size={32} /><div><h3>{t(net.isError ? 'Explore care near you.' : 'Help grow a more connected network.')}</h3><p>{t(net.isError ? 'Browse the directory to search hospitals and blood banks in your city.' : 'Represent a hospital? Complete verification and bring your community closer to care.')}</p></div><Link href={net.isError ? '/hospitals' : '/for-hospitals'} className="bb-button bb-button-outline">{t(net.isError ? 'Search hospitals' : 'Register your hospital')}</Link></div>}
      </section>
      <section className="bb-container bb-donor-banner"><div><span className="bb-eyebrow">{t('YOU DON’T NEED A CAPE.')}</span><h2>{t('Just a little heart.')}</h2><p>{t('Take the first step. Someone out there could be waiting for you.')}</p><Link href="/donate" className="bb-button bb-button-primary"><Heart size={18} />{t('Become a donor')}</Link></div><HeartHandshake className="bb-banner-art" strokeWidth={1} aria-hidden="true" /></section>
    </div>
  );
}
