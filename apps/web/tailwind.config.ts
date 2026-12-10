import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: 'var(--ivory)',
        'pale-sage': 'var(--pale-sage)',
        'forest-sage': 'var(--forest-sage)',
        'forest-deep': 'var(--forest-deep)',
        coffee: 'var(--coffee)',
        'coffee-dark': 'var(--coffee-dark)',
        'warm-ink': 'var(--warm-ink)',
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
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
        serif: ['var(--font-serif)'],
        mono: ['var(--font-mono)'],
      },
    },
  },
  plugins: [],
};

export default config;
