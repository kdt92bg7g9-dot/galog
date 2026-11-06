// 디자인 토큰: 딥 네이비 + 헤어라인 + 숫자 정렬(tabular) 기반의 자산관리 톤
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        slate: {
          50: '#F6F7F9',
          100: '#EFF1F4',
          200: '#E3E6EB',
          300: '#CDD2DA',
          400: '#98A1B0',
          500: '#69737F',
          600: '#4A5462',
          700: '#333C48',
          800: '#1E2733',
          900: '#101822',
        },
        blue: {
          50: '#EDF1F7',
          100: '#DCE4EF',
          200: '#C2CFE2',
          500: '#2B4C7E',
          600: '#17324F',
          700: '#0C1E36',
          800: '#081526',
        },
        green: {
          50: '#EFF7F2',
          100: '#DCEEE4',
          700: '#0E7A4B',
          800: '#0A5C39',
        },
        red: {
          50: '#FBF2F1',
          100: '#F6E1DE',
          200: '#EFCBC6',
          600: '#B5342A',
          700: '#93281F',
        },
        amber: {
          50: '#FAF5E9',
          100: '#F3E9CE',
          200: '#E9D8AC',
          700: '#8A6413',
          800: '#6B4E10',
          900: '#513B0C',
        },
      },
      borderRadius: {
        '2xl': '12px',
        xl: '10px',
        lg: '8px',
        md: '6px',
      },
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          'Apple SD Gothic Neo',
          'Pretendard',
          'Malgun Gothic',
          'Segoe UI',
          'sans-serif',
        ],
      },
    },
  },
  plugins: [],
};
