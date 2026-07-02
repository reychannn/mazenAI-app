/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // north-star.html palette, exact values.
        ink: {
          DEFAULT: '#0B2540',   // deep navy
          2: '#14324F',
          soft: '#5B6B7B',      // muted body
          faint: '#8593A1',
        },
        teal: {
          DEFAULT: '#12B3A6',
          600: '#0E9488',
          50: '#E6F6F4',
        },
        paper: '#FBFAF7',
        surface: '#FFFFFF',
        line: '#EAE7DF',
        floodwarn: '#C77D2E',
        floodamberbg: '#FBEFDF',
        floodambertext: '#8A5216',
        floodok: '#2F9E6E',
        floodgreenbg: '#E7F3EC',
        floodgreentext: '#1E6E49',
        danger: '#C0564B',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        lg: '12px',
        xl: '14px',
        '2xl': '18px',
        '3xl': '22px',
      },
      boxShadow: {
        card: '0 18px 40px -22px rgba(11,37,64,0.35)',
        nav: '0 1px 0 rgba(11,37,64,0.06)',
        lift: '0 18px 40px -22px rgba(11,37,64,0.35)',
        search: '0 24px 60px -24px rgba(7,26,46,0.45)',
      },
      maxWidth: {
        app: '1180px',
      },
    },
  },
  plugins: [],
}
