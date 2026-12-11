import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Config } from 'tailwindcss';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = __dirname.replace(/\\/g, '/');

const config: Config = {
  darkMode: ['class'],
  content: [`${rootDir}/index.html`, `${rootDir}/src/**/*.{ts,tsx}`],
  theme: {
    extend: {
      colors: {
        cream: 'rgb(var(--cream-rgb) / <alpha-value>)',
        latte: 'rgb(var(--latte-rgb) / <alpha-value>)',
        oat: 'rgb(var(--oat-rgb) / <alpha-value>)',
        caramel: 'rgb(var(--caramel-rgb) / <alpha-value>)',
        mocha: 'rgb(var(--mocha-rgb) / <alpha-value>)',
        coffee: 'rgb(var(--coffee-rgb) / <alpha-value>)',
        espresso: 'rgb(var(--espresso-rgb) / <alpha-value>)',
        'sage-accent': 'rgb(var(--sage-accent-rgb) / <alpha-value>)',
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        room: {
          bg: 'hsl(var(--room-bg))',
          surface: 'hsl(var(--room-surface))',
          fg: 'hsl(var(--room-fg))',
          muted: 'hsl(var(--room-muted))',
          accent: 'hsl(var(--room-accent))',
          border: 'hsl(var(--room-border))',
        },
        reader: {
          bg: 'hsl(var(--reader-bg))',
          fg: 'hsl(var(--reader-fg))',
          muted: 'hsl(var(--reader-muted))',
        },
      },
      boxShadow: {
        espresso: 'var(--shadow-soft)',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        serif: ['var(--font-serif)'],
        cursive: ['var(--font-cursive)'],
        mono: ['var(--font-mono)'],
      },
    },
  },
  plugins: [],
};

export default config;
