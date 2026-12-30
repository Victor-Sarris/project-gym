import React from "react";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";

import { colors } from "../theme";

// Ícones dos exercícios de cardio (desenhos próprios do app, traço de 24×24).
// No banco o exercício guarda "icon:<nome>" no lugar do link do GIF.
const ICONS: Record<string, (color: string) => React.ReactNode> = {
  run: (color) => (
    <>
      <Circle cx="15.5" cy="4" r="2" fill={color} stroke="none" />
      <Path d="M8 8.5l3.5-1.5 3 1.5-2.5 5 3.5 3-1.5 4.5" />
      <Path d="M12.5 13.5L10 17.5H5.5" />
      <Path d="M14.5 8.5l2 3 3-1" />
    </>
  ),
  walk: (color) => (
    <>
      <Circle cx="13" cy="3.8" r="2" fill={color} stroke="none" />
      <Path d="M12.5 7.5L11 14l-2 6.5" />
      <Path d="M11 14l3 2.5 .5 4" />
      <Path d="M12.5 7.5L9.5 10.5 9 13" />
      <Path d="M12.5 7.5l2.5 3 2.5 1" />
    </>
  ),
  bike: (color) => (
    <>
      <Circle cx="5.5" cy="16.5" r="3.5" />
      <Circle cx="18.5" cy="16.5" r="3.5" />
      <Path d="M5.5 16.5L9 9h6.5l3 7.5" />
      <Path d="M9 9l3.5 7.5L15.5 9" />
      <Path d="M8 6.5h3" />
      <Path d="M9.3 9L9.5 6.5" />
      <Path d="M15.5 9l-1-3.5h2.5" />
    </>
  ),
  swim: (color) => (
    <>
      <Circle cx="17" cy="6.5" r="2" fill={color} stroke="none" />
      <Path d="M4 11.5l5-3 3.5 2.5 3.5-1.5" />
      <Path d="M9 8.5l3 4.5" />
      <Path d="M2 16c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0" />
      <Path d="M2 20c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 4.5 0 3-1.2 4.5 0" />
    </>
  ),
  row: (color) => (
    <>
      <Circle cx="9" cy="5" r="2" fill={color} stroke="none" />
      <Path d="M8.5 8.5l-1 5.5 4.5 1 2 4" />
      <Path d="M8.3 10l5.2 1.5h4" />
      <Path d="M3 20.5h18" />
      <Path d="M17.5 9.5v4" />
    </>
  ),
  rope: (color) => (
    <>
      <Circle cx="12" cy="3.8" r="2" fill={color} stroke="none" />
      <Path d="M12 7.5v6M12 13.5l-2 4.5M12 13.5l2 4.5" />
      <Path d="M12 9l-3.5 3M12 9l3.5 3" />
      <Path d="M8.5 12C3.5 15 4.5 21.5 12 21.5S20.5 15 15.5 12" />
    </>
  ),
  stairs: (color) => (
    <>
      <Path d="M3 20.5h4.5v-4.5H12v-4.5h4.5V7H21" />
      <Circle cx="15" cy="3" r="1.6" fill={color} stroke="none" />
    </>
  ),
  elliptical: (color) => (
    <>
      <Circle cx="11.5" cy="3.5" r="1.9" fill={color} stroke="none" />
      <Path d="M11 7l-1 5.5-2 4.5M10 12.5l3 2 .5 2.5" />
      <Path d="M11 7.5l3 2.5h3.5V5" />
      <Ellipse cx="11" cy="19.5" rx="7" ry="2" />
    </>
  ),
  hiit: (color) => (
    <>
      <Path d="M13.5 2.5L5 13.5h6l-1 8 8.5-11h-6z" fill="none" />
    </>
  ),
  heart: (color) => (
    <>
      <Path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />
      <Path d="M6.5 12.5h3l1.5-2.5 2 4.5 1.5-2h3" />
    </>
  ),
};

export const isIconUrl = (url?: string | null) => !!url && url.startsWith("icon:");

export default function CardioIcon({
  url,
  size = 40,
  color = colors.accent,
}: {
  url: string;
  size?: number;
  color?: string;
}) {
  const draw = ICONS[url.slice(5)] ?? ICONS.heart;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <G fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        {draw(color)}
      </G>
    </Svg>
  );
}
