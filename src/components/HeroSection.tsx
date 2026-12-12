import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import {
  ArrowLeft,
  Eye,
  Minus,
  Moon,
  Move3D,
  Plus,
  RotateCcw,
  ShoppingBag,
  Sparkles,
  Sun,
  Sunset,
} from 'lucide-react';
import { MahoraScene, type MahoraSceneHandle, type SceneMood } from './three/MahoraScene';
import { EDITORIAL_IMAGES, PRODUCTS, type Product, type SceneFocusId } from '../data/products';
import { formatToman } from '../utils/format';
import { SmartImage } from './SmartImage';

interface HeroSectionProps {
  ready: boolean;
  onInspectProduct: (product: Product) => void;
  onAddToCart: (product: Product, sourceEl?: HTMLElement | null) => void;
}

const FOCUS_OPTIONS: Array<{ id: SceneFocusId; label: string }> = [
  { id: 'overview', label: 'مجموعه کامل' },
  { id: 'perfume', label: 'عطر لور' },
  { id: 'serum', label: 'سرم طلا' },
  { id: 'lipstick', label: 'رژ یاقوت' },
];

const MOOD_OPTIONS: Array<{ id: SceneMood; label: string; icon: React.ReactNode }> = [
  { id: 'champagne', label: 'نور شامپاینی', icon: <Sunset className="w-3.5 h-3.5" /> },
  { id: 'daylight', label: 'نور روز', icon: <Sun className="w-3.5 h-3.5" /> },
  { id: 'night', label: 'شب مخملی', icon: <Moon className="w-3.5 h-3.5" /> },
];

export const HeroSection: React.FC<HeroSectionProps> = ({
  ready,
  onInspectProduct,
  onAddToCart,
}) => {
  const sceneRef = useRef<MahoraSceneHandle | null>(null);
  const [focus, setFocus] = useState<SceneFocusId>('overview');
  const [mood, setMood] = useState<SceneMood>('champagne');
  const [hoveredKey, setHoveredKey] = useState<Exclude<SceneFocusId, 'overview'> | null>(null);

  // 3D mouse tilt & parallax for the floating real-photography preview card
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 180, damping: 22 });
  const sy = useSpring(my, { stiffness: 180, damping: 22 });
  const rotateY = useTransform(sx, [-0.5, 0.5], [-10, 10]);
  const rotateX = useTransform(sy, [-0.5, 0.5], [10, -10]);
  const imgX = useTransform(sx, [-0.5, 0.5], [-8, 8]);
  const imgY = useTransform(sy, [-0.5, 0.5], [-6, 6]);

  const focusedProduct = useMemo(() => {
    const key = focus !== 'overview' ? focus : hoveredKey;
    if (!key) return null;
    return PRODUCTS.find((p) => p.sceneKey === key) ?? null;
  }, [focus, hoveredKey]);

  const handleCardMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mx.set((e.clientX - rect.left) / rect.width - 0.5);
    my.set((e.clientY - rect.top) / rect.height - 0.5);
  };

  const handleCardLeave = () => {
    mx.set(0);
    my.set(0);
  };

  return (
    <section
      id="hero"
      className="relative min-h-[100svh] w-full overflow-hidden flex flex-col justify-between"
    >
      {/* Full-bleed Interactive Three.js 3D Atelier Stage */}
      <MahoraScene
        ref={sceneRef}
        focus={focus}
        mood={mood}
        onSelectProduct={setFocus}
        onHoverProduct={setHoveredKey}
      />

      {/* Soft readability scrim behind RTL headline column only (keeps 3D trio bright & unobstructed) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#0B090A]/88 via-[#0B090A]/36 to-transparent lg:from-[#0B090A]/82 lg:via-[#0B090A]/18 lg:to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#0B090A] via-[#0B090A]/45 to-transparent"
      />

      {/* Top spacer for sticky header */}
      <div className="h-20 sm:h-24 shrink-0" />

      {/* Main RTL Editorial Content (pointer-events-none wrapper so dragging 3D works everywhere!) */}
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 lg:px-8 flex items-start lg:items-center">
        <motion.div
          className="pointer-events-auto w-full max-w-md lg:max-w-[440px] pt-2 lg:pt-0 text-right"
          initial={{ opacity: 0, y: 28 }}
          animate={ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 28 }}
          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Eyebrow */}
          <div className="inline-flex items-center gap-2 rounded-full border border-[#E5B887]/30 bg-[#140F11]/55 backdrop-blur-md px-3.5 py-1.5 text-[11px] sm:text-xs text-[#F6DFC1]">
            <Sparkles className="w-3.5 h-3.5 text-[#E5B887]" />
            <span>کلکسیون آتلیه ۲۰۲۵</span>
            <span className="h-1 w-1 rounded-full bg-[#E5B887]/60" />
            <span className="font-latin tracking-[0.22em] text-[#E5B887] uppercase">
              Haute Beauté
            </span>
          </div>

          {/* Display Headline */}
          <h1 className="mt-4 sm:mt-5 text-3xl sm:text-5xl lg:text-[3.15rem] font-extrabold leading-[1.24] tracking-tight text-[#F5EFE8]">
            هنر <span className="gold-text">درخشش جاودانه</span>
            <br />
            در خانه زیبایی ماهورا
          </h1>

          <p className="mt-4 max-w-md text-sm sm:text-base leading-8 text-[#E4D7C9]/82">
            ترکیبی شاعرانه از عطرهای نیش گراس، سرم‌های طلای ۲۴ عیار و آرایش مخملی؛
            آفرینش‌های ما را همین‌جا در آتلیه سه‌بعدی بچرخانید و از نزدیک لمس کنید.
          </p>

          {/* Shimmer CTAs */}
          <div className="mt-7 flex flex-wrap items-center gap-3.5">
            <a
              href="#catalog"
              data-magnetic
              className="shimmer-btn inline-flex items-center gap-2.5 rounded-full px-7 py-3.5 text-sm font-bold"
            >
              <span className="relative z-10">کشف کلکسیون</span>
              <ArrowLeft className="relative z-10 w-4 h-4" />
            </a>

            <button
              type="button"
              data-magnetic
              onClick={() => {
                const heroPerfume = PRODUCTS.find((p) => p.id === 'mahora-lor-edp');
                if (heroPerfume) onInspectProduct(heroPerfume);
              }}
              className="shimmer-outline inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm font-medium"
            >
              <Eye className="w-4 h-4 text-[#E5B887]" />
              <span>استودیوی نمای نزدیک</span>
            </button>
          </div>

          {/* Compact 3D-Tilt Real Photography Editorial Card (desktop & tablet) */}
          <div
            className="mt-8 hidden sm:block max-w-xs"
            style={{ perspective: 900 }}
            onMouseMove={handleCardMove}
            onMouseLeave={handleCardLeave}
          >
            <motion.a
              href="#campaign"
              style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
              className="group glass-panel flex items-center gap-3.5 rounded-2xl p-2.5 pr-2.5 pl-4 hover:border-[#E5B887]/45 transition-colors"
            >
              <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl">
                <motion.div style={{ x: imgX, y: imgY, scale: 1.12 }} className="w-full h-full">
                  <SmartImage
                    src={EDITORIAL_IMAGES.heroCard}
                    fallbackSrcs={[EDITORIAL_IMAGES.heroCardFallback]}
                    fallbackTitle="MAHORA"
                    fallbackSubtitle="CAMPAIGN"
                    alt="عکاسی استودیویی کلکسیون ماهورا"
                    wrapperClassName="w-full h-full"
                    className="w-full h-full object-cover"
                    loading="eager"
                  />
                </motion.div>
              </div>
              <div className="min-w-0">
                <p className="font-latin text-[10px] tracking-[0.28em] text-[#E5B887] uppercase">
                  Editorial · 01
                </p>
                <p className="text-xs font-semibold text-[#F5EFE8] mt-0.5 leading-5">
                  روایت نور، ابریشم و کهربا
                </p>
                <p className="text-[11px] text-[#B3A498] group-hover:text-[#F6DFC1] transition-colors">
                  مشاهده کمپین فصل ←
                </p>
              </div>
            </motion.a>
          </div>
        </motion.div>
      </div>

      {/* Bottom Interactive 3D Dock & Small Orbit Hint */}
      <div className="pointer-events-none relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pb-5 sm:pb-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          {/* Focused / hovered 3D product quick-action chip (bottom-right in RTL) */}
          <div className="min-h-[58px] flex items-end order-1 lg:order-1">
            <AnimatePresence mode="wait">
              {focusedProduct && (
                <motion.div
                  key={focusedProduct.id}
                  initial={{ opacity: 0, y: 12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.25 }}
                  className="pointer-events-auto glass-panel flex items-center gap-3 rounded-2xl p-2.5 pl-3"
                >
                  <SmartImage
                    src={focusedProduct.image}
                    fallbackSrcs={focusedProduct.fallbackImages}
                    alt={focusedProduct.nameFa}
                    wrapperClassName="w-11 h-12 rounded-xl shrink-0"
                    className="w-full h-full object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#F5EFE8] truncate">
                      {focusedProduct.nameFa}
                    </p>
                    <p className="text-[11px] text-[#E5B887] font-medium">
                      {formatToman(focusedProduct.price)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 mr-1">
                    <button
                      type="button"
                      onClick={() => onInspectProduct(focusedProduct)}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5B887]/35 text-[#F6DFC1] hover:bg-[#E5B887]/15 transition-colors"
                      title="نمای نزدیک و بررسی"
                      aria-label="نمای نزدیک و بررسی"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => onAddToCart(focusedProduct, e.currentTarget)}
                      className="flex h-8 items-center gap-1 rounded-full bg-gradient-to-l from-[#E5B887] to-[#C9937A] px-3 text-[11px] font-bold text-[#140E0C] hover:brightness-110 transition"
                    >
                      <ShoppingBag className="w-3 h-3" />
                      <span>افزودن</span>
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* 3D Controls Bar (bottom-left in RTL, directly beneath the 3D trio) */}
          <div className="pointer-events-auto flex flex-col items-start lg:items-end gap-2 order-2 lg:order-2">
            <div className="flex flex-wrap items-center gap-2">
              {/* Camera focus pills */}
              <div className="glass-pill flex items-center gap-0.5 rounded-full p-1">
                {FOCUS_OPTIONS.map((opt) => {
                  const active = focus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFocus(opt.id)}
                      className={`relative rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors ${
                        active ? 'text-[#140E0C]' : 'text-[#F5EFE8]/75 hover:text-[#F6DFC1]'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="hero-focus-pill"
                          transition={{ type: 'spring', stiffness: 380, damping: 28 }}
                          className="absolute inset-0 rounded-full bg-gradient-to-l from-[#F1D3AC] to-[#D6A26E]"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Lighting mood toggles */}
              <div className="glass-pill flex items-center gap-0.5 rounded-full p-1">
                {MOOD_OPTIONS.map((m) => {
                  const active = mood === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMood(m.id)}
                      title={m.label}
                      aria-label={m.label}
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                        active
                          ? 'bg-[#E5B887]/25 text-[#F6DFC1] border border-[#E5B887]/50'
                          : 'text-[#B3A498] hover:text-[#F6DFC1]'
                      }`}
                    >
                      {m.icon}
                    </button>
                  );
                })}
              </div>

              {/* Zoom & reset */}
              <div className="glass-pill flex items-center gap-0.5 rounded-full p-1">
                <button
                  type="button"
                  onClick={() => sceneRef.current?.zoomBy(0.84)}
                  aria-label="بزرگ‌نمایی صحنه"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#F5EFE8]/80 hover:bg-[#E5B887]/15 hover:text-[#F6DFC1] transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => sceneRef.current?.zoomBy(1.18)}
                  aria-label="کوچک‌نمایی صحنه"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#F5EFE8]/80 hover:bg-[#E5B887]/15 hover:text-[#F6DFC1] transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => sceneRef.current?.resetView()}
                  aria-label="بازنشانی زاویه دوربین"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#F5EFE8]/80 hover:bg-[#E5B887]/15 hover:text-[#F6DFC1] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Compact on-screen controls hint */}
            <p className="inline-flex items-center gap-1.5 text-[11px] text-[#E4D7C9]/65 px-1">
              <Move3D className="w-3.5 h-3.5 text-[#E5B887]/80" />
              <span>بکشید برای چرخش · کلیک روی محصول برای تمرکز · Shift+اسکرول برای زوم</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
