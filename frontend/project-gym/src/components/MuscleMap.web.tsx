import React, { useMemo } from "react";
import { BODY_COLORS, FIGURES, type BodySex, type BodySide } from "./muscleMap.data";
import { GROUP_LABELS, renderParts, type MuscleValue } from "./muscleMap.shared";

export interface MuscleMapWebProps {
  muscleData?: Record<string, MuscleValue>;
  onMusclePress?: (group: string) => void;
  selectedMuscleId?: string;
  sex?: BodySex;
  style?: React.CSSProperties;
}

const SIDES: { side: BodySide; label: string }[] = [
  { side: "front", label: "FRENTE" },
  { side: "back", label: "COSTAS" },
];

export default function MuscleMapWeb({
  muscleData = {},
  onMusclePress,
  selectedMuscleId,
  sex = "M",
  style,
}: MuscleMapWebProps) {
  const figures = useMemo(
    () =>
      SIDES.map(({ side, label }) => {
        const figure = FIGURES[sex][side];
        return { side, label, figure, parts: renderParts(figure, muscleData, selectedMuscleId) };
      }),
    [sex, muscleData, selectedMuscleId],
  );

  return (
    <div
      role="group"
      aria-label="Mapa muscular, vistas de frente e de costas"
      style={{ display: "flex", width: "100%", justifyContent: "center", ...style }}
    >
      {figures.map(({ side, label, figure, parts }) => (
        <div
          key={side}
          style={{
            flex: 1,
            maxWidth: 230,
            padding: "0 4px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          <svg
            width="100%"
            viewBox={figure.viewBox}
            preserveAspectRatio="xMidYMid meet"
            style={{
              display: "block",
              overflow: "visible",
              height: "auto",
              aspectRatio: figure.viewBox.split(" ").slice(2).join(" / "),
            }}
          >
            <path
              d={figure.outline}
              fill={BODY_COLORS.skin}
              stroke={BODY_COLORS.outline}
              strokeWidth={9}
              strokeLinejoin="round"
            />
            {parts.map((part) => {
              const group = part.group;
              const common = {
                d: part.d,
                fill: part.fill,
                stroke: part.stroke,
                strokeWidth: part.strokeWidth,
                strokeLinejoin: "round" as const,
              };
              if (!group) return <path key={part.key} {...common} />;

              const activate = () => onMusclePress?.(group);
              return (
                <path
                  key={part.key}
                  {...common}
                  role="button"
                  tabIndex={0}
                  aria-label={GROUP_LABELS[group]}
                  aria-pressed={group === selectedMuscleId}
                  data-group={group}
                  style={{ cursor: "pointer", outline: "none" }}
                  onClick={activate}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      activate();
                    }
                  }}
                >
                  <title>{GROUP_LABELS[group]}</title>
                </path>
              );
            })}
          </svg>
          <span
            style={{
              color: "#555",
              fontSize: 10,
              fontWeight: 800,
              letterSpacing: 2,
              marginTop: 6,
              fontFamily: "system-ui, sans-serif",
            }}
          >
            {label}
          </span>
        </div>
      ))}
    </div>
  );
}
