import Svg, { Circle, Ellipse, G, Line, Path } from 'react-native-svg';

/**
 * Logo de TIMER: un oso perezoso de trazo lineal abrazando un reloj.
 * Dibujado en SVG para que se vea nítido en cualquier tamaño de pantalla.
 */
export function Logo({ size = 160, stroke = '#FFFFFF', accent = '#FF6D00', face = '#FFD600' }: {
  size?: number;
  stroke?: string;
  accent?: string;
  face?: string;
}) {
  const sw = 5;
  return (
    <Svg width={size} height={size} viewBox="0 0 200 200" accessibilityLabel="Logo de TIMER: oso perezoso con reloj">
      <G fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        {/* Rama */}
        <Path d="M10 40 C 60 30, 140 30, 190 42" />
        {/* Brazos colgando de la rama */}
        <Path d="M62 36 C 58 56, 56 70, 60 84" />
        <Path d="M138 36 C 142 56, 144 70, 140 84" />
        {/* Garras */}
        <Path d="M56 34 l4 6 M62 32 l2 7 M68 33 l0 7" />
        <Path d="M132 33 l0 7 M138 32 l-2 7 M144 34 l-4 6" />
        {/* Cabeza */}
        <Circle cx="100" cy="80" r="34" />
        {/* Máscara facial */}
        <Ellipse cx="100" cy="84" rx="25" ry="18" stroke={face} />
        {/* Manchas de los ojos */}
        <Path d="M80 80 C 84 72, 92 74, 94 82" />
        <Path d="M106 82 C 108 74, 116 72, 120 80" />
        {/* Ojos cerrados (tranquilo) y sonrisa */}
        <Path d="M84 80 q4 3 8 0" strokeWidth={4} />
        <Path d="M108 80 q4 3 8 0" strokeWidth={4} />
        <Ellipse cx="100" cy="88" rx="4" ry="3" fill={stroke} />
        <Path d="M93 95 q7 6 14 0" strokeWidth={4} />
        {/* Cuerpo */}
        <Path d="M70 108 C 56 130, 58 170, 100 182 C 142 170, 144 130, 130 108" />
        {/* Reloj abrazado */}
        <Circle cx="100" cy="145" r="28" stroke={accent} />
        <Circle cx="100" cy="145" r="3" fill={accent} stroke={accent} />
        <Line x1="100" y1="145" x2="100" y2="127" stroke={accent} />
        <Line x1="100" y1="145" x2="113" y2="152" stroke={accent} />
        <Path d="M100 117 v4 M128 145 h-4 M100 173 v-4 M72 145 h4" stroke={accent} strokeWidth={4} />
        {/* Botón del cronómetro */}
        <Path d="M94 112 h12" stroke={accent} />
        {/* Brazos abrazando el reloj */}
        <Path d="M66 124 C 70 140, 76 150, 84 156" />
        <Path d="M134 124 C 130 140, 124 150, 116 156" />
      </G>
    </Svg>
  );
}
