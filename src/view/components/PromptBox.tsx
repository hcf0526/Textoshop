import { Button, Textarea } from "@nextui-org/react";
import React, { useCallback, useEffect, useState } from "react";
import { IoSend } from "react-icons/io5";
import { useModelStore } from "../../model/Model";
import { useViewModelStore } from "../../model/ViewModel";
import { useT } from "../../i18n";

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);

export function PromptBox() {
  const t = useT();
  const selectedTexts = useModelStore(state => state.selectedTexts);
  const isPromptBoxOpen = useViewModelStore(state => state.isPromptBoxOpen);
  const closePromptBox = useViewModelStore(state => state.closePromptBox);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [prompt, setPrompt] = useState("");
  const inputRef = React.createRef<HTMLTextAreaElement>();


  useEffect(() => {
    const selectedTextSpans = document.getElementsByClassName('selectedText') as any as HTMLDivElement[];
    if (selectedTextSpans.length > 0) {
      // Find the rectangle that is the lowest (i.e. highest y value)
      const firstRect = selectedTextSpans[0].getBoundingClientRect();
      let newPosition = { x: firstRect.x + firstRect.width/2, y: firstRect.y + firstRect.height };
      for (let i = 1; i < selectedTextSpans.length; i++) {
        const rect = selectedTextSpans[i].getBoundingClientRect();
        if (rect.y + rect.height > position.y) {
          newPosition = { x: rect.x + rect.width/2, y: rect.y + rect.height };
        }
      }
      if (position.x !== newPosition.x && position.y !== newPosition.y) {
        setPrompt("");
        setPosition(newPosition);
        inputRef.current?.focus();
      }
    } else {
      setPosition({ x: 0, y: 0 });
    }
  }, [selectedTexts]);

  const onSendPrompt = useCallback(() => {
    if (prompt.trim().length === 0) return;
    const callback = useViewModelStore.getState().onPromptBoxValidated;
    if (callback) {
      callback(prompt);
    }
    setPrompt("");
    closePromptBox();
  }, [prompt]);

  const isVisible = (position.x !== 0 && position.y !== 0) && isPromptBoxOpen;

  if (!isVisible) return <></>; 

  return (
    <div className="drop-shadow-xl" style={{ position: 'absolute', left: position.x, top: position.y, transform: 'translate(-50%, 0%)' }}>
      <Textarea autoFocus ref={inputRef} variant="faded" value={prompt} minRows={1} maxRows={6} style={{ width: 300 }} onClick={(e) => {
        e.stopPropagation();
      }}
      onMouseDown={(e) => {
        e.stopPropagation();
      }}
      onMouseUp={(e) => {
        e.stopPropagation();
      }}

      onValueChange={(value) => setPrompt(value)}

      // 回车换行，Ctrl+Enter 或 ⌘+Enter 发送，输入法选字期间的按键一律交给输入法
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
          e.preventDefault();
          onSendPrompt();
        }
      }}

      placeholder={t('Type your prompt here...')} endContent={
        <Button size="sm" isIconOnly aria-label={t('Send')} title={isMac ? '⌘+Enter' : 'Ctrl+Enter'} onClick={onSendPrompt} style={{ alignSelf: 'flex-end' }}>
          <IoSend />
        </Button>
      } />
    </div>
  )
}
