import { CardBody, Input, Slider } from "@nextui-org/react";
import chroma from "chroma-js";
import React, { useEffect, useMemo, useState } from "react";
import { useModelStore } from "../../model/Model";
import { runJob, startJobForSelection } from "../../model/PendingEdits";
import { TextToneChanger } from "../../model/tools/promptTools/TextToneChanger";
import { useStudyStore } from "../../study/StudyModel";
import { useT } from "../../i18n";
import { FloatingPanel } from "./FloatingPanel";

export function TonePicker() {
  const t = useT();
  const tone = useModelStore(state => state.tone);
  const setTone = useModelStore(state => state.setTone);

  const wheelRef = React.useRef<HTMLDivElement>(null);
  // 色轮随窗口宽度缩放（PS 颜色面板的做法），坐标计算用实测宽度，避免窄窗口出现横向滚动条
  const [wheelSize, setWheelSize] = useState(180);
  useEffect(() => {
    const el = wheelRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      const w = Math.round(entries[0].contentRect.width);
      if (w > 0) setWheelSize(w);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const nToneValues = 10;

  const selectedTexts = useModelStore(state => state.selectedTexts);
  const [isSelectionDifferent, setIsSelectionDifferent] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const toneChanger = useMemo(() => {
    if (selectedTexts.length === 1) {
      // TODO: The intiial values should be obtained automaitcally with a prompt so that it makes sense
      const initialTone = JSON.parse(JSON.stringify(useModelStore.getState().tone));
      // Reset to all 5s
      for (let i = 0; i < initialTone.length; i++) {
        initialTone[i].value = 5;
      }
      return new TextToneChanger(selectedTexts[0].text, initialTone);
    }
    return null;
  }, [isSelectionDifferent]);

  useEffect(() => {
    if (selectedTexts.length === 1 && (!toneChanger || !toneChanger.isValueCached(selectedTexts[0].text))) {
      setIsSelectionDifferent(!isSelectionDifferent);
    }
  }, [selectedTexts]);


  function getColorFromWheelPosition(x: number, y: number, width: number, height: number) {
    const dx = x / width - 0.5;
    const dy = y / height - 0.5;
    const hue = Math.atan2(-dy, -dx) * (360 / (Math.PI * 2))
    const dist = Math.sqrt(dx * dx + dy * dy);

    const radius = Math.min(dist, 0.5) / 0.5;
    if (radius < 0.001) return [127.5, 127.5, 127.5];
    const hueColor = chroma.hsv(hue, 1, 1);
    const rgb = chroma.mix(chroma(127.5, 127.5, 127.5), hueColor, radius, 'rgb').rgb();

    return [Math.round(rgb[0] / 255 * nToneValues) / nToneValues * 255, Math.round(rgb[1] / 255 * nToneValues) / nToneValues * 255, Math.round(rgb[2] / 255 * nToneValues) / nToneValues * 255];
  }

  function getWheelPositionFromColor(r: number, g: number, b: number, width: number, height: number) {
    const hsv = chroma(r, g, b).hsv();
    const hue = Number.isFinite(hsv[0]) ? hsv[0] : 0;
    const angle = hue / 360 * 2 * Math.PI;
    const distanceFromNeutral = Math.max(Math.abs(r - 127.5), Math.abs(g - 127.5), Math.abs(b - 127.5));
    const radius = hsv[1] < 0.001 ? 0 : Math.max(0, Math.min(1, distanceFromNeutral / 127.5));

    const x = -Math.cos(angle) * radius * 0.5 + 0.5;
    const y = -Math.sin(angle) * radius * 0.5 + 0.5;


    return [x * width, y * height];
  }

  function changeSelectedTextTone() {
    if (selectedTexts.length === 1 && toneChanger) {
      // 结果写回发请求时标记的原文，选区保留，等待期间也可以点别处
      const job = startJobForSelection(selectedTexts[0].selectionId);
      if (!job) return;
      runJob(job, toneChanger.cachedExecute(tone), 'Change tone');
    }
  }



  const currentWheelPosition = getWheelPositionFromColor(tone[0].value / nToneValues * 255, tone[1].value / nToneValues * 255, tone[2].value / nToneValues * 255, wheelSize, wheelSize);
  const currentWheelColor = `rgb(${tone[0].value / nToneValues * 255}, ${tone[1].value / nToneValues * 255}, ${tone[2].value / nToneValues * 255})`;

  // Calculate guides to help user decide in which direction to move the cursor
  const guides : any[] = [];
  tone.forEach((toneSpace, i) => {
    const direction = toneSpace.value > 5 ? -1 : 1; // Go in the direction that has the most space available
    // Calculate the position of the cursor if we were to go in that direction
    const guideValue = Math.min(toneSpace.value + direction * 3, nToneValues);
    const guidePosition = getWheelPositionFromColor(
      (i === 0 ? guideValue : tone[0].value) / nToneValues * 255,
      (i === 1 ? guideValue : tone[1].value) / nToneValues * 255, 
      (i === 2 ? guideValue : tone[2].value) / nToneValues * 255,
       wheelSize, wheelSize);
    
    // Make sure the guide does not go out of bounds
    const distance = Math.sqrt((guidePosition[0] - currentWheelPosition[0]) ** 2 + (guidePosition[1] - currentWheelPosition[1]) ** 2);
    if (distance < wheelSize / 2) {
      const isLeftSide = guidePosition[0] < currentWheelPosition[0];
      const isBottomSide = guidePosition[1] > currentWheelPosition[1];

      guides.push({name: direction === -1 ? toneSpace.lowAdjective : toneSpace.highAdjective, position: guidePosition, textAnchor: isLeftSide ? "end" : "start", dominantBaseline: isBottomSide ? "hanging" : "auto"});
    }
  });

  useEffect(() => {
    const onMouseUp = (e : MouseEvent) => {
      if (e.button === 0 && isDragging) {
        setIsDragging(false);
        changeSelectedTextTone();
        useStudyStore.getState().logEvent("TONE_CHANGED", {source: 'wheel', tone: useModelStore.getState().tone});
      }
    }
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mouseup', onMouseUp);
    }
  });


  const updateToneFromMousePosition = (e: React.MouseEvent) => {
    if (wheelRef.current) {
      const width = wheelRef.current?.clientWidth;
      const height = wheelRef.current?.clientHeight;
      const rgb = getColorFromWheelPosition(e.clientX - wheelRef.current?.getBoundingClientRect().left, e.clientY - wheelRef.current?.getBoundingClientRect().top, width, height)
      tone[0].value = rgb[0] / 255 * nToneValues;
      tone[1].value = rgb[1] / 255 * nToneValues;
      tone[2].value = rgb[2] / 255 * nToneValues;

      setTone([...tone]);
    }
  }


  return (
    <FloatingPanel id="tonePicker" divider>
      {/* 滑块拉到两端时圆点会超出边缘，内容区不裁剪也不滚动 */}
      <CardBody style={{ overflow: 'visible' }}>
        <div style={{ display: 'flex', alignItems: 'center', flexDirection: 'column', gap: 10 }}>
          <div className={"group"} ref={wheelRef} style={{ position: 'relative', width: '100%', maxWidth: 180, aspectRatio: '1' }}
          
          onMouseDown={(e) => {
              if (wheelRef.current && e.button === 0) {
                setIsDragging(true);
                updateToneFromMousePosition(e);
                e.preventDefault();
                e.stopPropagation();
              }
            }
          }

          onMouseMove={(e) => {
              if (isDragging) {
                updateToneFromMousePosition(e);
              }
            }
          }
          >
            <div style={{ position: 'absolute', borderRadius: '50%', transform: 'rotateZ(270deg)', inset: 0, background: 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' }}></div>
            <div style={{ position: 'absolute', borderRadius: '50%', transform: 'rotateZ(270deg)', inset: 0, background: 'radial-gradient(circle closest-side, rgb(128, 128, 128), transparent)' }}></div>
            <div className={"group-[:not(:hover)]:invisible"} style={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', pointerEvents: 'none', userSelect: 'none' }}>
              <svg width={wheelSize} height={wheelSize} xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <marker id="arrow" markerWidth="10" markerHeight="10" refX="3.5" refY="1.5" orient="auto" markerUnits="strokeWidth">
                    <path d="M0,0 L0,3 L4.5,1.5 z" />
                  </marker>
                </defs>
                {
                  guides.map((guide, i) => {
                    return <g  key={i}>
                      <line markerEnd="url(#arrow)"x1={currentWheelPosition[0]} y1={currentWheelPosition[1]} x2={guide.position[0]} y2={guide.position[1]} stroke="black" strokeWidth="2" />
                      <text  x={guide.position[0]} y={guide.position[1]} textAnchor={guide.textAnchor} dominantBaseline={guide.dominantBaseline} fontSize="10" fill="black">{t(guide.name)}</text>
                    </g> 
                  })
                }
              </svg>
            </div>
            {(!Number.isNaN(currentWheelPosition[0]) && !Number.isNaN(currentWheelPosition[1])) &&
              <div className="drop-shadow-md" style={{ position: 'absolute', left: currentWheelPosition[0] - 8, top: currentWheelPosition[1] - 8, width: 16, height: 16, border: '3px solid white', borderRadius: '50%', background: currentWheelColor }}></div>
            }
          </div>
          {tone.map((toneSpace, i) => <div key={i} style={{ width: '100%' }} >
            <div style={{ display: 'flex', flexDirection: 'row', textAlign: 'right', justifyContent: 'space-between', gap: 12 }}>
              {/* 语气形容词只在显示时翻译，存储值保持英文，用户改写后按输入原样保存并用于提示词 */}
              <Input size="sm" value={t(toneSpace.lowAdjective)} onValueChange={(e) => {
                tone[i].lowAdjective = e;
                useStudyStore.getState().logEvent("TONE_NAMES_CHANGED", {tone: tone});
                setTone([...tone]);
              }}></Input>
              <Input style={{ textAlign: 'right' }} size="sm" value={t(toneSpace.highAdjective)} onValueChange={(e) => {
                tone[i].highAdjective = e;
                useStudyStore.getState().logEvent("TONE_NAMES_CHANGED", {tone: tone});
                setTone([...tone]);
              }}></Input>

            </div>
            <Slider aria-label={t(toneSpace.highAdjective)} showSteps color={['danger', 'success', 'primary'][i] as any} size='md' minValue={0} maxValue={10} step={1} value={toneSpace.value} /*label={toneSpace.lowAdjective} */
              onChange={(e) => { tone[i].value = e as number; setTone([...tone]) }}
              onChangeEnd={(e) => {
                useStudyStore.getState().logEvent("TONE_CHANGED", {source: 'slider', tone: tone});
                changeSelectedTextTone();
              }
              }
              classNames={{
                track: `border-none ${['bg-gradient-to-r from-red-50 to-red-600', 'bg-gradient-to-r from-green-50 to-green-600', 'bg-gradient-to-r from-blue-50 to-blue-600'][i]}`,
                filler: "opacity-0",
                thumb: ""
              }}
            ></Slider>
          </div>
          )}
        </div>
      </CardBody>
    </FloatingPanel>
  )
}
