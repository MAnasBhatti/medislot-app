/** Design tokens mirror the Figma "MediSlot Tokens" collection (60-30-10 system):
 *  60% canvas/surface (warm ivory), 30% pine (primary), 10% terracotta accent. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#F6F2EB',
        surface: '#FFFFFF',
        line: '#E6DFD3',
        pine: { DEFAULT: '#0E3B34', 700: '#145247', 900: '#0A2B26' },
        ink: '#12211F',
        muted: '#5C6B67',
        mint: '#DCEBE4',
        accent: { DEFAULT: '#B94E34', hover: '#A2432C', soft: '#F4DDD3' },
        ok: '#2F9E6E',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Manrope', 'system-ui', 'sans-serif'],
      },
      borderRadius: { '4xl': '2rem', '5xl': '2.5rem' },
      boxShadow: {
        soft: '0 18px 40px -8px rgba(14,59,52,0.10)',
        lift: '0 24px 60px -12px rgba(14,59,52,0.18)',
      },
      letterSpacing: { eyebrow: '0.14em' },
      keyframes: {
        rise: { '0%': { opacity: 0, transform: 'translateY(14px)' }, '100%': { opacity: 1, transform: 'none' } },
        float: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-8px)' } },
      },
      animation: { rise: 'rise .7s cubic-bezier(.2,.7,.2,1) both', float: 'float 6s ease-in-out infinite' },
    },
  },
  plugins: [],
};
