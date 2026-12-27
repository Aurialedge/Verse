"use client";

import * as React from "react";
import {
  Stage,
  Layer,
  Rect,
  Ellipse,
  Group,
  Text,
  Image as KonvaImage,
  Transformer,
  Line,
  Circle,
} from "react-konva";
import type Konva from "konva";
import type { MangaPanelDto, SpeechBubbleDto } from "@verse/shared-types";
import { resolveApiUrl } from "@/lib/api/http-client";

export interface SelectedCanvasItem {
  kind: "panel" | "bubble";
  id: string;
}

export interface MangaCanvasHandle {
  exportPng: () => string | null;
}

interface MangaCanvasProps {
  width: number;
  height: number;
  backgroundColor: string;
  zoom: number;
  previewMode: boolean;
  panels: MangaPanelDto[];
  bubbles: SpeechBubbleDto[];
  selected: SelectedCanvasItem | null;
  onSelect: (item: SelectedCanvasItem | null) => void;
  onUpdatePanel: (id: string, patch: Partial<MangaPanelDto>) => void;
  onUpdateBubble: (id: string, patch: Partial<SpeechBubbleDto>) => void;
  onCommitHistory: () => void;
}

function useAuthenticatedImage(url: string | null): HTMLImageElement | null {
  const [img, setImg] = React.useState<HTMLImageElement | null>(null);

  React.useEffect(() => {
    if (!url) {
      setImg(null);
      return;
    }
    let cancelled = false;
    const fullUrl = resolveApiUrl(url);
    const el = new window.Image();
    el.crossOrigin = "use-credentials";
    el.onload = () => {
      if (!cancelled) setImg(el);
    };
    el.onerror = () => {
      if (!cancelled) setImg(null);
    };
    el.src = fullUrl;
    return () => {
      cancelled = true;
    };
  }, [url]);

  return img;
}

function PanelNode({
  panel,
  isSelected,
  previewMode,
  onSelect,
  onChange,
  onCommit,
}: {
  panel: MangaPanelDto;
  isSelected: boolean;
  previewMode: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<MangaPanelDto>) => void;
  onCommit: () => void;
}) {
  const groupRef = React.useRef<Konva.Group>(null);
  const trRef = React.useRef<Konva.Transformer>(null);
  const img = useAuthenticatedImage(panel.imageUrl);

  React.useEffect(() => {
    if (isSelected && !previewMode && trRef.current && groupRef.current) {
      trRef.current.nodes([groupRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, previewMode, panel.width, panel.height]);

  // Calculate cover-scaled dimensions inside panel frame for lossless cropping
  const imgDraw = React.useMemo(() => {
    if (!img) return null;
    const baseScale = Math.max(panel.width / img.width, panel.height / img.height);
    const finalScale = baseScale * (panel.cropScale || 1);
    const dw = img.width * finalScale;
    const dh = img.height * finalScale;
    const dx = (panel.width - dw) / 2 + (panel.cropX || 0);
    const dy = (panel.height - dh) / 2 + (panel.cropY || 0);
    return { dx, dy, dw, dh };
  }, [img, panel.width, panel.height, panel.cropX, panel.cropY, panel.cropScale]);

  return (
    <>
      <Group
        ref={groupRef}
        x={panel.x}
        y={panel.y}
        width={panel.width}
        height={panel.height}
        rotation={panel.rotation}
        draggable={!previewMode}
        onClick={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onTap={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onDragEnd={(e) => {
          onChange({ x: Math.round(e.target.x()), y: Math.round(e.target.y()) });
          onCommit();
        }}
        onTransformEnd={() => {
          const node = groupRef.current;
          if (!node) return;
          const sx = node.scaleX();
          const sy = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            x: Math.round(node.x()),
            y: Math.round(node.y()),
            width: Math.max(60, Math.round(panel.width * sx)),
            height: Math.max(60, Math.round(panel.height * sy)),
            rotation: Math.round(node.rotation()),
          });
          onCommit();
        }}
      >
        <Rect
          width={panel.width}
          height={panel.height}
          fill={panel.bgColor || "#EAE2D3"}
        />

        {img && imgDraw ? (
          <Group
            clipX={0}
            clipY={0}
            clipWidth={panel.width}
            clipHeight={panel.height}
          >
            <KonvaImage
              image={img}
              x={imgDraw.dx}
              y={imgDraw.dy}
              width={imgDraw.dw}
              height={imgDraw.dh}
            />
          </Group>
        ) : (
          !previewMode && (
            <Text
              width={panel.width}
              height={panel.height}
              text={panel.label ? `${panel.label}\n(Attach asset)` : "Empty Panel"}
              align="center"
              verticalAlign="middle"
              fontFamily="JetBrains Mono, monospace"
              fontSize={12}
              fill="#6C665E"
              listening={false}
            />
          )
        )}

        {/* Crisp manga ink frame border */}
        <Rect
          width={panel.width}
          height={panel.height}
          stroke={isSelected && !previewMode ? "#C63A2A" : panel.borderColor || "#0E0D0C"}
          strokeWidth={isSelected && !previewMode ? Math.max(3, panel.borderWidth) : panel.borderWidth}
          listening={false}
        />
      </Group>

      {isSelected && !previewMode && (
        <Transformer
          ref={trRef}
          rotateEnabled={false}
          borderStroke="#C63A2A"
          anchorStroke="#C63A2A"
          anchorFill="#FAF6EE"
          anchorSize={8}
          boundBoxFunc={(oldBox, newBox) =>
            newBox.width < 60 || newBox.height < 60 ? oldBox : newBox
          }
        />
      )}
    </>
  );
}

function BubbleNode({
  bubble,
  isSelected,
  previewMode,
  onSelect,
  onChange,
  onCommit,
}: {
  bubble: SpeechBubbleDto;
  isSelected: boolean;
  previewMode: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<SpeechBubbleDto>) => void;
  onCommit: () => void;
}) {
  const groupRef = React.useRef<Konva.Group>(null);
  const trRef = React.useRef<Konva.Transformer>(null);

  React.useEffect(() => {
    if (isSelected && !previewMode && trRef.current && groupRef.current) {
      trRef.current.nodes([groupRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected, previewMode, bubble.width, bubble.height]);

  const rx = bubble.width / 2;
  const ry = bubble.height / 2;
  const strokeColor = isSelected && !previewMode ? "#C63A2A" : "#0E0D0C";
  const isNarration = bubble.style === "NARRATION";
  const isThought = bubble.style === "THOUGHT";
  const isWhisper = bubble.style === "WHISPER";
  const isShout = bubble.style === "SHOUT";

  const tailPoints = React.useMemo(() => {
    if (bubble.tailDirection === "NONE" || isNarration || isThought) return null;
    if (bubble.tailDirection === "LEFT") {
      return [14, ry + 6, -14, ry + 20, 26, ry + 20];
    }
    if (bubble.tailDirection === "RIGHT") {
      return [bubble.width - 14, ry + 6, bubble.width + 14, ry + 20, bubble.width - 26, ry + 20];
    }
    return [rx - 10, bubble.height - 6, rx - 4, bubble.height + 22, rx + 12, bubble.height - 6];
  }, [bubble.tailDirection, bubble.width, bubble.height, rx, ry, isNarration, isThought]);

  return (
    <>
      <Group
        ref={groupRef}
        x={bubble.x}
        y={bubble.y}
        width={bubble.width}
        height={bubble.height}
        draggable={!previewMode}
        onClick={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onTap={(e) => {
          e.cancelBubble = true;
          onSelect();
        }}
        onDragEnd={(e) => {
          onChange({ x: Math.round(e.target.x()), y: Math.round(e.target.y()) });
          onCommit();
        }}
        onTransformEnd={() => {
          const node = groupRef.current;
          if (!node) return;
          const sx = node.scaleX();
          const sy = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            x: Math.round(node.x()),
            y: Math.round(node.y()),
            width: Math.max(80, Math.round(bubble.width * sx)),
            height: Math.max(48, Math.round(bubble.height * sy)),
          });
          onCommit();
        }}
      >
        {tailPoints && (
          <Line
            points={tailPoints}
            closed
            fill="#FFFFFF"
            stroke={strokeColor}
            strokeWidth={isShout ? 3 : 2}
          />
        )}

        {isNarration ? (
          <Rect
            width={bubble.width}
            height={bubble.height}
            fill="#F6F1E6"
            stroke={strokeColor}
            strokeWidth={2}
            cornerRadius={2}
          />
        ) : (
          <Ellipse
            x={rx}
            y={ry}
            radiusX={rx}
            radiusY={ry}
            fill="#FFFFFF"
            stroke={strokeColor}
            strokeWidth={isShout ? 3.5 : isWhisper ? 1.5 : 2.2}
            dash={isThought ? [6, 5] : isWhisper ? [4, 4] : undefined}
          />
        )}

        {isThought && (
          <>
            <Circle x={rx - 6} y={bubble.height + 10} radius={5} fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.5} />
            <Circle x={rx - 14} y={bubble.height + 20} radius={3} fill="#FFFFFF" stroke={strokeColor} strokeWidth={1.5} />
          </>
        )}

        <Text
          x={14}
          y={10}
          width={Math.max(40, bubble.width - 28)}
          height={Math.max(24, bubble.height - 20)}
          text={bubble.text || "Double-click inspector to edit"}
          align="center"
          verticalAlign="middle"
          fontFamily={isNarration ? "Georgia, serif" : "Inter, sans-serif"}
          fontStyle={isShout ? "bold" : isWhisper ? "italic" : "normal"}
          fontSize={bubble.fontSize || 15}
          lineHeight={1.25}
          fill="#0E0D0C"
          listening={false}
        />
      </Group>

      {isSelected && !previewMode && (
        <Transformer
          ref={trRef}
          rotateEnabled={false}
          borderStroke="#C63A2A"
          anchorStroke="#C63A2A"
          anchorFill="#FAF6EE"
          anchorSize={7}
          boundBoxFunc={(oldBox, newBox) =>
            newBox.width < 80 || newBox.height < 48 ? oldBox : newBox
          }
        />
      )}
    </>
  );
}

export const MangaCanvas = React.forwardRef<MangaCanvasHandle, MangaCanvasProps>(
  function MangaCanvas(
    {
      width,
      height,
      backgroundColor,
      zoom,
      previewMode,
      panels,
      bubbles,
      selected,
      onSelect,
      onUpdatePanel,
      onUpdateBubble,
      onCommitHistory,
    },
    ref
  ) {
    const stageRef = React.useRef<Konva.Stage>(null);

    React.useImperativeHandle(ref, () => ({
      exportPng: () => {
        if (!stageRef.current) return null;
        return stageRef.current.toDataURL({ pixelRatio: 2, mimeType: "image/png" });
      },
    }));

    return (
      <div
        className="inline-block shadow-[0_18px_50px_rgba(0,0,0,0.45)] border border-line-strong"
        style={{
          width: width * zoom,
          height: height * zoom,
        }}
      >
        <Stage
          ref={stageRef}
          width={width * zoom}
          height={height * zoom}
          scaleX={zoom}
          scaleY={zoom}
          onMouseDown={(e) => {
            if (e.target === e.target.getStage()) {
              onSelect(null);
            }
          }}
        >
          <Layer>
            {/* Warm B4 Manga Paper Base */}
            <Rect
              width={width}
              height={height}
              fill={backgroundColor || "#FAF6EE"}
              onClick={() => onSelect(null)}
            />

            {/* Print Bleed / Safe Margin Guide (hidden in preview) */}
            {!previewMode && (
              <Rect
                x={28}
                y={28}
                width={width - 56}
                height={height - 56}
                stroke="#466385"
                strokeWidth={0.75}
                dash={[6, 6]}
                opacity={0.45}
                listening={false}
              />
            )}

            {/* Panels Layer */}
            {panels.map((panel) => (
              <PanelNode
                key={panel.id}
                panel={panel}
                isSelected={selected?.kind === "panel" && selected.id === panel.id}
                previewMode={previewMode}
                onSelect={() => onSelect({ kind: "panel", id: panel.id })}
                onChange={(patch) => onUpdatePanel(panel.id, patch)}
                onCommit={onCommitHistory}
              />
            ))}

            {/* Vector Speech Bubbles Layer (always crisp above artwork!) */}
            {bubbles.map((bubble) => (
              <BubbleNode
                key={bubble.id}
                bubble={bubble}
                isSelected={selected?.kind === "bubble" && selected.id === bubble.id}
                previewMode={previewMode}
                onSelect={() => onSelect({ kind: "bubble", id: bubble.id })}
                onChange={(patch) => onUpdateBubble(bubble.id, patch)}
                onCommit={onCommitHistory}
              />
            ))}
          </Layer>
        </Stage>
      </div>
    );
  }
);
