'use client';

import React from 'react';
import Link from 'next/link';
import {
  Facebook,
  Youtube,
  Instagram,
  Mail,
  Phone,
  MapPin,
  Globe,
  ChevronRight,
  Newspaper,
  PlayCircle,
  Film,
  Users,
  Megaphone,
} from 'lucide-react';
import { NAV_CATEGORIES } from './Navbar';

export const Footer: React.FC = () => {
  const displayCategories = NAV_CATEGORIES.slice(0, 10);

  return (
    <footer className="relative overflow-hidden bg-gradient-to-b from-[#132259] via-[#0F1B4C] to-[#0C1640] text-white mt-12 font-gujarati">
      {/* Panoramic Heritage Skyline Layer — centered vertically so buildings (not blank water) show clearly */}
      <img
        src="/assets/bnnews-footer-bg.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-0 w-full h-full object-cover object-center opacity-[0.22] mix-blend-screen"
      />
      {/* Subtle Top Navy Vignette so headings stay razor sharp */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#111F54]/90 to-transparent"
      />

      {/* Compact 5-Column Content Area */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 pt-9 pb-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-7 items-start">
          {/* Col 1: BN_logo (no box) + 2-line Tagline + Red Tapered Line + Centered Social Icons */}
          <div className="lg:col-span-3 flex flex-col items-center text-center">
            <Link href="/" className="inline-block select-none group">
              <img
                src="/assets/BN_logo.png"
                alt="BN NEWS ગુજરાતી"
                className="h-20 w-auto object-contain drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)] transition-transform duration-200 group-hover:scale-[1.03]"
              />
            </Link>

            <p className="text-white font-bold text-[15px] mt-3 leading-snug">
              ગુજરાતની દરેક ખબર
              <br />
              તમારા મોબાઈલમાં
            </p>
            <div className="h-[2px] w-32 bg-gradient-to-r from-transparent via-[#ED1C2E] to-transparent mt-2.5 mb-4" />

            <div className="flex items-center justify-center gap-2.5">
              <a
                href="https://youtube.com/@bnnewsgujarati2323?si=9nlsu3gkoakzvzIG"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-[#FF0000] flex items-center justify-center hover:scale-110 transition-transform shadow-sm"
                title="YouTube"
              >
                <Youtube className="w-4 h-4 text-white" />
              </a>
              <a
                href="https://www.facebook.com/share/1DvY4dAr2u/"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-[#1877F2] flex items-center justify-center hover:scale-110 transition-transform shadow-sm"
                title="Facebook"
              >
                <Facebook className="w-4 h-4 text-white" />
              </a>
              <a
                href="https://www.instagram.com/bnnewsgujarati?rpxt=bWIycTZlb3lkbmYw"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-full bg-gradient-to-tr from-yellow-500 via-pink-500 to-purple-600 flex items-center justify-center hover:scale-110 transition-transform shadow-sm"
                title="Instagram"
              >
                <Instagram className="w-4 h-4 text-white" />
              </a>
            </div>
          </div>

          {/* Col 2: ઝડપી લિંક્સ */}
          <div className="lg:col-span-2">
            <h4 className="text-white text-[15px] font-extrabold tracking-wide">ઝડપી લિંક્સ</h4>
            <div className="w-12 h-[2px] bg-[#ED1C2E] mt-1.5 mb-3.5" />
            <ul className="space-y-2.5 text-[13px] font-medium text-gray-200">
              <li>
                <Link href="/" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  <span>હોમ</span>
                </Link>
              </li>
              <li>
                <Link href="/about" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  <span>અમારા વિશે</span>
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  <span>સંપર્ક કરો</span>
                </Link>
              </li>
              <li>
                <Link href="/e-paper" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  <span>ઈ-પેપર</span>
                </Link>
              </li>
              <li>
                <Link href="/admin/login" className="inline-flex items-center gap-1.5 hover:text-white transition-colors">
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                  <span>CMS લૉગિન</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: સમાચાર વર્ગો */}
          <div className="lg:col-span-2">
            <h4 className="text-white text-[15px] font-extrabold tracking-wide">સમાચાર વર્ગો</h4>
            <div className="w-12 h-[2px] bg-[#ED1C2E] mt-1.5 mb-3.5" />
            <div className="grid grid-cols-2 gap-x-2 gap-y-2.5 text-[13px] font-medium text-gray-200">
              {displayCategories.map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/${cat.slug}`}
                  className="inline-flex items-center gap-1 hover:text-white transition-colors truncate"
                >
                  <ChevronRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">{cat.name}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Col 4: અમારી સેવાઓ (No Live 24x7 button) */}
          <div className="lg:col-span-2">
            <h4 className="text-white text-[15px] font-extrabold tracking-wide">અમારી સેવાઓ</h4>
            <div className="w-12 h-[2px] bg-[#ED1C2E] mt-1.5 mb-3.5" />
            <ul className="space-y-2.5 text-[13px] font-medium text-gray-200">
              <li>
                <Link href="/e-paper" className="inline-flex items-center gap-2 hover:text-white transition-colors">
                  <Newspaper className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>ઈ-પેપર</span>
                </Link>
              </li>
              <li>
                <Link href="/videos" className="inline-flex items-center gap-2 hover:text-white transition-colors">
                  <PlayCircle className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>વિડિયો સમાચાર</span>
                </Link>
              </li>
              <li>
                <Link href="/reels" className="inline-flex items-center gap-2 hover:text-white transition-colors">
                  <Film className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>રીલ્સ</span>
                </Link>
              </li>
              <li>
                <Link href="/reporters" className="inline-flex items-center gap-2 hover:text-white transition-colors">
                  <Users className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>રિપોર્ટર્સ</span>
                </Link>
              </li>
              <li>
                <Link href="/advertise-with-us" className="inline-flex items-center gap-2 hover:text-white transition-colors">
                  <Megaphone className="w-4 h-4 text-gray-300 shrink-0" />
                  <span>જાહેરાત આપો</span>
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 5: સંપર્ક માહિતી */}
          <div className="lg:col-span-3">
            <h4 className="text-white text-[15px] font-extrabold tracking-wide">સંપર્ક માહિતી</h4>
            <div className="w-12 h-[2px] bg-[#ED1C2E] mt-1.5 mb-3.5" />
            <ul className="space-y-3 text-[13px] font-medium text-gray-200">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#ED1C2E] shrink-0 mt-0.5" />
                <span className="leading-relaxed">પાદરા, વડોદરા, ગુજરાત 391440</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#ED1C2E] shrink-0" />
                <a href="tel:+919099676267" className="hover:text-white transition-colors whitespace-nowrap">
                  +91 90996 76267
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#ED1C2E] shrink-0" />
                <a
                  href="mailto:editor@bnnewsgujarati.com"
                  className="hover:text-white transition-colors whitespace-nowrap"
                >
                  editor@bnnewsgujarati.com
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Globe className="w-4 h-4 text-[#ED1C2E] shrink-0" />
                <Link href="/" className="hover:text-white transition-colors whitespace-nowrap">
                  www.bnnewsgujarati.com
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Copyright Strip with Red Divider */}
      <div className="relative z-10 bg-[#0B143B] border-t-2 border-[#ED1C2E]">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-200 gap-2">
          <p className="font-semibold">
            © {new Date().getFullYear()} BN News Gujarati. સર્વાધિકાર સુરક્ષિત.
          </p>
          <div className="flex items-center gap-3 font-medium">
            <Link href="/privacy" className="hover:text-white transition-colors">
              ગોપનીયતા નીતિ
            </Link>
            <span className="text-gray-500">|</span>
            <Link href="/terms" className="hover:text-white transition-colors">
              ઉપયોગના નિયમો
            </Link>
            <span className="text-gray-500">|</span>
            <Link href="/contact" className="hover:text-white transition-colors">
              સંપર્ક કરો
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
